import { execFile } from "child_process";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import { SandboxProvider, type SandboxContext } from "./SandboxProvider.ts";
import type { SandboxResult, SandboxLanguage } from "../tools/sandbox.ts";
import {
  rejectPathTraversal,
  resolveVirtualToHost,
  resolveHostToVirtual,
  validateLocalBashCommandPaths,
  maskLocalPathsInOutput,
  VIRTUAL_PREFIXES,
} from "./pathSecurity.ts";

const EXECUTION_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_BYTES = 100_000;

function detectLanguage(code: string, requested?: string): SandboxLanguage {
  if (requested && ["python", "javascript", "typescript", "bash"].includes(requested)) {
    return requested as SandboxLanguage;
  }
  if (code.startsWith("#!") || code.startsWith("#!/bin/bash") || code.startsWith("#!/bin/sh")) {
    if (code.includes("python")) return "python";
    return "bash";
  }
  if (/\bdef\s+\w+\s*\(|import\s+\w+|from\s+\w+\s+import|print\s*\(/.test(code) && !code.includes("const ") && !code.includes("let ")) {
    return "python";
  }
  if (/\bconsole\.\w+|require\s*\(|module\.exports|const\s+\w+\s*=\s*require/.test(code)) {
    return "javascript";
  }
  if (/\binterface\s+\w+|:\s*(string|number|boolean|void)\b|import\s+.*from/.test(code)) {
    return "typescript";
  }
  return "python";
}

function truncateOutput(output: string): string {
  if (output.length <= MAX_OUTPUT_BYTES) return output;
  const half = Math.floor(MAX_OUTPUT_BYTES / 2);
  return output.slice(0, half) + "\n... [truncated] ...\n" + output.slice(-half);
}

function runCommand(
  command: string,
  args: string[],
  cwd: string,
  timeout: number,
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve) => {
    const child = execFile(command, args, {
      cwd,
      timeout,
      maxBuffer: MAX_OUTPUT_BYTES,
      env: {
        ...process.env,
        PYTHONIOENCODING: "utf-8",
        PYTHONUNBUFFERED: "1",
        NODE_OPTIONS: "--no-warnings",
      },
    }, (error, stdout, stderr) => {
      resolve({
        stdout: truncateOutput(stdout ?? ""),
        stderr: truncateOutput(stderr ?? ""),
        exitCode: error ? (error as any).code ?? 1 : 0,
      });
    });

    child.on("error", (err) => {
      resolve({
        stdout: "",
        stderr: `Failed to execute: ${err.message}`,
        exitCode: 127,
      });
    });
  });
}

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

export interface LocalSandboxProviderOptions {
  agentixRoot?: string;
  bashEnabled?: boolean;
}

export class LocalSandboxProvider extends SandboxProvider {
  private sandboxes: Map<string, SandboxContext> = new Map();
  private readonly agentixRoot: string;
  readonly bashEnabled: boolean;

  constructor(options?: LocalSandboxProviderOptions) {
    super();
    this.agentixRoot = options?.agentixRoot ?? path.resolve(process.cwd(), ".agentix");
    this.bashEnabled = options?.bashEnabled ?? false;
  }

  private threadBaseDir(threadId: string): string {
    return path.join(this.agentixRoot, "threads", threadId);
  }

  async acquire(threadId: string): Promise<SandboxContext> {
    const baseDir = this.threadBaseDir(threadId);
    const sandboxId = `local-${threadId}`;

    const existing = this.sandboxes.get(sandboxId);
    if (existing) return existing;

    await ensureDir(path.join(baseDir, "user-data", "workspace"));
    await ensureDir(path.join(baseDir, "user-data", "uploads"));
    await ensureDir(path.join(baseDir, "user-data", "outputs"));
    await ensureDir(path.join(baseDir, "skills"));

    const ctx: SandboxContext = {
      sandboxId,
      threadId,
      basePath: baseDir,
      virtualPrefixes: [...VIRTUAL_PREFIXES],
      bashEnabled: this.bashEnabled,
    };

    this.sandboxes.set(sandboxId, ctx);
    return ctx;
  }

  get(sandboxId: string): SandboxContext | undefined {
    return this.sandboxes.get(sandboxId);
  }

  async release(sandboxId: string): Promise<void> {
    const ctx = this.sandboxes.get(sandboxId);
    if (!ctx) return;
    this.sandboxes.delete(sandboxId);
  }

  async execute(
    sandboxId: string,
    code: string,
    language?: SandboxLanguage,
    timeoutMs?: number,
  ): Promise<SandboxResult> {
    const ctx = this.sandboxes.get(sandboxId);
    if (!ctx) {
      return {
        stdout: "",
        stderr: `Sandbox not found: ${sandboxId}`,
        exitCode: 127,
        success: false,
        language: language ?? "python",
        executionTimeMs: 0,
      };
    }

    const detectedLang = detectLanguage(code, language);

    if (detectedLang === "bash" && !ctx.bashEnabled) {
      return {
        stdout: "",
        stderr: "Bash execution is disabled in LocalSandboxProvider. Use DockerSandboxProvider for bash access.",
        exitCode: 126,
        success: false,
        language: "bash",
        executionTimeMs: 0,
      };
    }

    if (detectedLang === "bash") {
      const validation = validateLocalBashCommandPaths(code, ctx.basePath);
      if (!validation.valid) {
        return {
          stdout: "",
          stderr: `Path validation failed:\n${validation.violations.join("\n")}`,
          exitCode: 126,
          success: false,
          language: "bash",
          executionTimeMs: 0,
        };
      }
    }

    const timeout = timeoutMs ?? EXECUTION_TIMEOUT_MS;
    const start = performance.now();

    const workspaceDir = path.join(ctx.basePath, "user-data", "workspace");
    let tmpDir: string;
    let tmpFile: string;

    try {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "agentix-sandbox-"));
      const extensions: Record<SandboxLanguage, string> = {
        python: "py",
        javascript: "js",
        typescript: "ts",
        bash: "sh",
        node: "js",
      };
      tmpFile = path.join(tmpDir, `sandbox.${extensions[detectedLang]}`);
      await fs.writeFile(tmpFile, code, "utf-8");
    } catch (err) {
      return {
        stdout: "",
        stderr: `Failed to create temp file: ${err instanceof Error ? err.message : String(err)}`,
        exitCode: 127,
        success: false,
        language: detectedLang,
        executionTimeMs: performance.now() - start,
      };
    }

    let command: string;
    let args: string[];

    switch (detectedLang) {
      case "python":
        command = process.platform === "win32" ? "python" : "python3";
        args = ["-u", tmpFile];
        break;
      case "javascript":
        command = "node";
        args = [tmpFile];
        break;
      case "typescript":
        command = "npx";
        args = ["tsx", tmpFile];
        break;
      case "bash":
        command = process.platform === "win32" ? "cmd" : "bash";
        args = process.platform === "win32" ? ["/c", tmpFile] : [tmpFile];
        break;
      default:
        await fs.rm(tmpDir!, { recursive: true, force: true }).catch(() => {});
        return {
          stdout: "",
          stderr: `Unsupported language: ${detectedLang}`,
          exitCode: 1,
          success: false,
          language: detectedLang,
          executionTimeMs: performance.now() - start,
        };
    }

    try {
      const result = await runCommand(command, args, workspaceDir, timeout);
      const executionTimeMs = performance.now() - start;

      return {
        stdout: maskLocalPathsInOutput(result.stdout, ctx.basePath),
        stderr: maskLocalPathsInOutput(result.stderr, ctx.basePath),
        exitCode: result.exitCode,
        success: result.exitCode === 0,
        language: detectedLang,
        executionTimeMs,
      };
    } catch (err) {
      return {
        stdout: "",
        stderr: `Execution error: ${err instanceof Error ? err.message : String(err)}`,
        exitCode: 1,
        success: false,
        language: detectedLang,
        executionTimeMs: performance.now() - start,
      };
    } finally {
      await fs.rm(tmpDir!, { recursive: true, force: true }).catch(() => {});
    }
  }

  async readFile(sandboxId: string, virtualPath: string): Promise<string> {
    const ctx = this.sandboxes.get(sandboxId);
    if (!ctx) throw new Error(`Sandbox not found: ${sandboxId}`);

    const validation = rejectPathTraversal(virtualPath);
    if (!validation.valid) throw new Error(validation.reason);

    const hostPath = resolveVirtualToHost(virtualPath, ctx.basePath);
    return this.withFileLock(sandboxId, virtualPath, () => fs.readFile(hostPath, "utf-8"));
  }

  async writeFile(sandboxId: string, virtualPath: string, content: string): Promise<void> {
    const ctx = this.sandboxes.get(sandboxId);
    if (!ctx) throw new Error(`Sandbox not found: ${sandboxId}`);

    const validation = rejectPathTraversal(virtualPath);
    if (!validation.valid) throw new Error(validation.reason);

    const hostPath = resolveVirtualToHost(virtualPath, ctx.basePath);
    await ensureDir(path.dirname(hostPath));
    return this.withFileLock(sandboxId, virtualPath, () => fs.writeFile(hostPath, content, "utf-8"));
  }
}
