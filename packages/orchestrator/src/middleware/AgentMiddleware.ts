import type { Token, ChatMessage, GenerateRequest } from "@agentix/inference";
import type { BaseAgent } from "../agents/BaseAgent.ts";
import type { AgentIntent, SkillDefinition, RuleFile, RouteDecision } from "../types.ts";
import type { ToolRegistry } from "../tools/ToolRegistry.ts";
import type { SessionState } from "../memory/MemoryStructure.ts";
import type { HookManager } from "../hooks/HookManager.ts";
import type { AgentDIDString, AgentIdentityRecord } from "../governance/identity/types.ts";
import type { AuditLog } from "../governance/audit/AuditLog.ts";

export interface MiddlewareContext {
  sessionId: string;
  request: GenerateRequest;
  decision: RouteDecision | null;
  agent: BaseAgent | null;
  intent: AgentIntent | null;
  skills: SkillDefinition[];
  rules: RuleFile[];
  tools: ToolRegistry;
  collectedOutput: string;
  hooks: HookManager;
  continuity: SessionState | null;
  metadata: Record<string, unknown>;
  abortController: AbortController;
  middlewares: AgentMiddleware[];
  agentDid: AgentDIDString | null;
  agentIdentity: AgentIdentityRecord | null;
  auditLog: AuditLog | null;
}

export type NextFn = () => Promise<void>;

export abstract class AgentMiddleware {
  abstract readonly name: string;
  abstract handle(ctx: MiddlewareContext, next: NextFn): Promise<void>;
}
