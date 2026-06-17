import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import type { ChatMessage } from "@agentix/inference";

// ─── Core Types ──────────────────────────────────────────────────────────────

export type HITLPermissionAction = "allow" | "deny" | "interrupt";

export type InterruptAction = "approve" | "edit" | "reject" | "respond";

export interface PathPattern {
  pattern: string;
  type: "glob" | "prefix" | "regex";
}

export interface PermissionRule {
  tool: string;
  action: HITLPermissionAction;
  pathPattern?: PathPattern;
}

export interface InterruptOnConfig {
  [toolName: string]: boolean;
}

export interface HITLConfig {
  interruptOn?: InterruptOnConfig;
  permissionRules?: PermissionRule[];
  defaultAction?: HITLPermissionAction;
}

export interface InterruptRequest {
  id: string;
  toolName: string;
  toolArgs: Record<string, unknown>;
  matchedRule?: PermissionRule;
  timestamp: number;
  sessionId: string;
}

export interface InterruptResolution {
  action: InterruptAction;
  editedArgs?: Record<string, unknown>;
  reason?: string;
  message?: string;
}

export interface InterruptResult {
  approved: boolean;
  toolArgs: Record<string, unknown>;
  injectMessage?: string;
  error?: string;
}

// ─── Path Predicates ─────────────────────────────────────────────────────────

const EXACT_PATH_TOOLS = new Set([
  "read_file", "write_file", "edit_file", "create_file", "delete_file",
  "rename_file", "copy_file", "move_file", "append_file",
]);

const BULK_PATH_TOOLS = new Set([
  "glob", "grep", "search", "ls", "list_files", "find", "tree",
  "search_knowledge_base", "search_database",
]);

function extractPathFromArgs(toolName: string, args: Record<string, unknown>): string | null {
  const pathKeys = ["path", "filePath", "file_path", "filename", "dir", "directory", "directoryPath", "root", "basePath", "searchPath", "search_path", "cwd"];
  for (const key of pathKeys) {
    const val = args[key];
    if (typeof val === "string" && val.length > 0) return val;
  }
  return null;
}

function normalizePath(p: string): string {
  let normalized = p.replace(/\\/g, "/");
  if (!normalized.startsWith("/")) normalized = "/" + normalized;
  normalized = normalized.replace(/\/+/g, "/");
  return normalized;
}

function matchGlobPattern(filePath: string, pattern: string): boolean {
  const regexStr = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "{{GLOBSTAR}}")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/\{\{GLOBSTAR\}\}/g, ".*");
  try {
    return new RegExp(`^${regexStr}$`).test(filePath);
  } catch {
    return false;
  }
}

function matchPrefix(filePath: string, prefix: string): boolean {
  const normPrefix = normalizePath(prefix);
  const normFile = normalizePath(filePath);
  return normFile === normPrefix || normFile.startsWith(normPrefix.endsWith("/") ? normPrefix : normPrefix + "/");
}

function matchRegex(filePath: string, regex: string): boolean {
  try {
    return new RegExp(regex).test(filePath);
  } catch {
    return false;
  }
}

function matchPathPattern(filePath: string, pp: PathPattern): boolean {
  const normalized = normalizePath(filePath);
  switch (pp.type) {
    case "glob": return matchGlobPattern(normalized, pp.pattern);
    case "prefix": return matchPrefix(normalized, pp.pattern);
    case "regex": return matchRegex(normalized, pp.pattern);
    default: return false;
  }
}

function pathOverlapsProtected(searchPath: string, protectedPattern: PathPattern): boolean {
  const normSearch = normalizePath(searchPath);
  const normProtected = normalizePath(protectedPattern.pattern.replace(/\*+$/, "").replace(/\/+$/, ""));

  if (normSearch.startsWith(normProtected) || normProtected.startsWith(normSearch)) {
    return true;
  }

  return matchPathPattern(searchPath, protectedPattern);
}

function isExactPathTool(toolName: string): boolean {
  return EXACT_PATH_TOOLS.has(toolName) || toolName.includes("file") || toolName.includes("path");
}

function isBulkPathTool(toolName: string): boolean {
  return BULK_PATH_TOOLS.has(toolName) || toolName.includes("search") || toolName.includes("glob") || toolName.includes("grep") || toolName.includes("list");
}

// ─── Permission Evaluator ────────────────────────────────────────────────────

function evaluatePermission(
  toolName: string,
  toolArgs: Record<string, unknown>,
  config: HITLConfig,
): { action: HITLPermissionAction; matchedRule?: PermissionRule } {
  const rules = config.permissionRules ?? [];

  for (const rule of rules) {
    if (rule.tool !== toolName && rule.tool !== "*") continue;

    if (rule.pathPattern) {
      const toolPath = extractPathFromArgs(toolName, toolArgs);
      if (!toolPath) continue;

      const isExact = isExactPathTool(toolName);
      const isBulk = isBulkPathTool(toolName);

      if (isExact) {
        if (matchPathPattern(toolPath, rule.pathPattern)) {
          return { action: rule.action, matchedRule: rule };
        }
      } else if (isBulk) {
        if (pathOverlapsProtected(toolPath, rule.pathPattern)) {
          return { action: rule.action, matchedRule: rule };
        }
      } else {
        if (matchPathPattern(toolPath, rule.pathPattern)) {
          return { action: rule.action, matchedRule: rule };
        }
      }

      continue;
    }

    return { action: rule.action, matchedRule: rule };
  }

  if (config.interruptOn && config.interruptOn[toolName] === true) {
    return { action: "interrupt" };
  }

  return { action: config.defaultAction ?? "allow" };
}

// ─── Interrupt Store ─────────────────────────────────────────────────────────

interface PendingInterrupt {
  request: InterruptRequest;
  resolve: (result: InterruptResult) => void;
}

// ─── HITLInterruptMiddleware ─────────────────────────────────────────────────

export class HITLInterruptMiddleware extends AgentMiddleware {
  readonly name = "hitl";

  private config: HITLConfig;
  private pendingInterrupts = new Map<string, PendingInterrupt>();
  private parentConfig: HITLConfig | null = null;

  constructor(config: HITLConfig = {}, parentConfig?: HITLConfig) {
    super();
    this.config = config;
    this.parentConfig = parentConfig ?? null;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const mergedConfig = this.getMergedConfig(ctx);

    if (
      (!mergedConfig.permissionRules || mergedConfig.permissionRules.length === 0) &&
      (!mergedConfig.interruptOn || Object.keys(mergedConfig.interruptOn).length === 0) &&
      (!mergedConfig.defaultAction || mergedConfig.defaultAction === "allow")
    ) {
      await next();
      return;
    }

    const originalCall = ctx.tools.call.bind(ctx.tools);
    const originalCallRaw = ctx.tools.callRaw.bind(ctx.tools);
    const middleware = this;
    const sessionId = ctx.sessionId;

    ctx.tools.call = async function (
      name: string,
      input: unknown,
      context?: import("../tools/imported/types.ts").ToolContext,
    ): Promise<string> {
      const args = (typeof input === "object" && input !== null) ? input as Record<string, unknown> : {};
      const perm = evaluatePermission(name, args, mergedConfig);

      const ctxWithHitl = { ...context, hitlConfig: mergedConfig };

      if (perm.action === "allow") {
        return originalCall(name, input, ctxWithHitl);
      }

      if (perm.action === "deny") {
        const reason = perm.matchedRule
          ? `Permission denied by rule for tool "${name}"${perm.matchedRule.pathPattern ? ` on path matching "${perm.matchedRule.pathPattern.pattern}"` : ""}`
          : `Permission denied for tool "${name}"`;
        ctx.metadata.hitlDenied = [
          ...((ctx.metadata.hitlDenied as string[]) ?? []),
          `${name}: ${reason}`,
        ];
        return JSON.stringify({ error: reason, hitl_denied: true });
      }

      if (perm.action === "interrupt") {
        const request: InterruptRequest = {
          id: `hitl-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
          toolName: name,
          toolArgs: args,
          matchedRule: perm.matchedRule,
          timestamp: Date.now(),
          sessionId,
        };

        const result = await middleware.createInterrupt(request);

        if (result.error) {
          return JSON.stringify({ error: result.error, hitl_denied: true });
        }

        if (result.injectMessage) {
          ctx.request.messages.push({
            id: crypto.randomUUID(),
            role: "user",
            content: result.injectMessage,
            timestamp: Date.now(),
          });
          ctx.metadata.hitlResponded = [
            ...((ctx.metadata.hitlResponded as string[]) ?? []),
            `${name}: human responded with message`,
          ];
          return JSON.stringify({
            hitl_responded: true,
            message: "Human provided alternative direction. See the new message above.",
          });
        }

        const effectiveInput = Object.keys(result.toolArgs).length > 0 ? result.toolArgs : input;
        return originalCall(name, effectiveInput, ctxWithHitl);
      }

      return originalCall(name, input, ctxWithHitl);
    };

    ctx.tools.callRaw = async function (
      name: string,
      input: unknown,
      context?: import("../tools/imported/types.ts").ToolContext,
    ): Promise<unknown> {
      const args = (typeof input === "object" && input !== null) ? input as Record<string, unknown> : {};
      const perm = evaluatePermission(name, args, mergedConfig);

      const ctxWithHitl = { ...context, hitlConfig: mergedConfig };

      if (perm.action === "allow") {
        return originalCallRaw(name, input, ctxWithHitl);
      }

      if (perm.action === "deny") {
        const reason = perm.matchedRule
          ? `Permission denied by rule for tool "${name}"${perm.matchedRule.pathPattern ? ` on path matching "${perm.matchedRule.pathPattern.pattern}"` : ""}`
          : `Permission denied for tool "${name}"`;
        throw new Error(reason);
      }

      if (perm.action === "interrupt") {
        const request: InterruptRequest = {
          id: `hitl-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
          toolName: name,
          toolArgs: args,
          matchedRule: perm.matchedRule,
          timestamp: Date.now(),
          sessionId,
        };

        const result = await middleware.createInterrupt(request);

        if (result.error) {
          throw new Error(result.error);
        }

        if (result.injectMessage) {
          ctx.request.messages.push({
            id: crypto.randomUUID(),
            role: "user",
            content: result.injectMessage,
            timestamp: Date.now(),
          });
          return { hitl_responded: true, message: "Human provided alternative direction." };
        }

        const effectiveInput = Object.keys(result.toolArgs).length > 0 ? result.toolArgs : input;
        return originalCallRaw(name, effectiveInput, ctxWithHitl);
      }

      return originalCallRaw(name, input, ctxWithHitl);
    };

    ctx.metadata.hitlConfig = mergedConfig;

    await next();
  }

  private async createInterrupt(request: InterruptRequest): Promise<InterruptResult> {
    return new Promise<InterruptResult>((resolve) => {
      this.pendingInterrupts.set(request.id, { request, resolve });
      ctx_metadata_emitInterrupt(request);
    });
  }

  resolveInterrupt(requestId: string, resolution: InterruptResolution): boolean {
    const pending = this.pendingInterrupts.get(requestId);
    if (!pending) return false;

    this.pendingInterrupts.delete(requestId);

    switch (resolution.action) {
      case "approve":
        pending.resolve({
          approved: true,
          toolArgs: pending.request.toolArgs,
        });
        return true;

      case "edit":
        if (!resolution.editedArgs || Object.keys(resolution.editedArgs).length === 0) {
          pending.resolve({
            approved: false,
            toolArgs: pending.request.toolArgs,
            error: `Human rejected edit for tool "${pending.request.toolName}": no edited args provided`,
          });
          return true;
        }
        pending.resolve({
          approved: true,
          toolArgs: resolution.editedArgs,
        });
        return true;

      case "reject":
        pending.resolve({
          approved: false,
          toolArgs: pending.request.toolArgs,
          error: resolution.reason ?? `Human rejected tool call "${pending.request.toolName}"`,
        });
        return true;

      case "respond":
        pending.resolve({
          approved: false,
          toolArgs: pending.request.toolArgs,
          injectMessage: resolution.message ?? "Human requested a different approach",
        });
        return true;

      default:
        pending.resolve({
          approved: false,
          toolArgs: pending.request.toolArgs,
          error: `Unknown interrupt action: ${resolution.action}`,
        });
        return true;
    }
  }

  getPendingInterrupts(): InterruptRequest[] {
    return Array.from(this.pendingInterrupts.values()).map((p) => p.request);
  }

  getPendingInterrupt(id: string): InterruptRequest | undefined {
    return this.pendingInterrupts.get(id)?.request;
  }

  getConfig(): HITLConfig {
    return this.config;
  }

  getMergedConfig(ctx?: MiddlewareContext): HITLConfig {
    const parentHitl = ctx?.metadata.hitlConfig as HITLConfig | undefined;

    if (!parentHitl && !this.parentConfig) {
      return this.config;
    }

    const base = this.parentConfig ?? parentHitl ?? {};
    return {
      permissionRules: [...(base.permissionRules ?? []), ...(this.config.permissionRules ?? [])],
      interruptOn: { ...(base.interruptOn ?? {}), ...(this.config.interruptOn ?? {}) },
      defaultAction: this.config.defaultAction ?? base.defaultAction,
    };
  }

  createChildMiddleware(overrides?: HITLConfig): HITLInterruptMiddleware {
    const merged = this.getMergedConfig();
    return new HITLInterruptMiddleware(overrides ?? {}, merged);
  }
}

function ctx_metadata_emitInterrupt(request: InterruptRequest): void {
  if (typeof process !== "undefined" && process.emit) {
    process.emit("hitl:interrupt" as any, request);
  }
}

// ─── Utility: Build Config from Simple Mapping ───────────────────────────────

export function buildHITLConfig(
  interruptOn: InterruptOnConfig,
  protectedPaths?: string[],
  defaultAction?: HITLPermissionAction,
): HITLConfig {
  const rules: PermissionRule[] = [];

  if (protectedPaths && protectedPaths.length > 0) {
    for (const toolName of Object.keys(interruptOn)) {
      if (interruptOn[toolName]) {
        for (const pPath of protectedPaths) {
          rules.push({
            tool: toolName,
            action: "interrupt",
            pathPattern: { pattern: pPath, type: "prefix" },
          });
        }
      }
    }
  }

  return {
    interruptOn,
    permissionRules: rules.length > 0 ? rules : undefined,
    defaultAction,
  };
}
