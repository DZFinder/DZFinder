import Dockerode from "dockerode";
import * as fs from "fs/promises";
import * as path from "path";
import { SandboxProvider, type SandboxContext } from "./SandboxProvider.ts";
import type { SandboxResult, SandboxLanguage } from "../tools/sandbox.ts";
import {
  rejectPathTraversal,
  resolveVirtualToHost,
  maskLocalPathsInOutput,
  VIRTUAL_PREFIXES,
} from "./pathSecurity.ts";

const EXECUTION_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_BYTES = 100_000;
const DEFAULT_IMAGE = "agentix-sandbox:latest";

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

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

export interface DockerSandboxProviderOptions {
  agentixRoot?: string;
  image?: string;
  dockerOptions?: Dockerode.DockerOptions;
}

interface ContainerEntry {
  context: SandboxContext;
  container: Dockerode.Container;
}

export class DockerSandboxProvider extends SandboxProvider {
  private containers: Map<string, ContainerEntry> = new Map();
  private readonly agentixRoot: string;
  private readonly image: string;
  private docker: Dockerode;

  constructor(options?: DockerSandboxProviderOptions) {
    super();
    this.agentixRoot = options?.agentixRoot ?? path.resolve(process.cwd(), ".agentix");
    this.image = options?.image ?? DEFAULT_IMAGE;
    this.docker = new Dockerode(options?.dockerOptions ?? { socketPath: "/var/run/docker.sock" });
  }

  private threadBaseDir(threadId: string): string {
    return path.join(this.agentixRoot, "threads", threadId);
  }

  async acquire(threadId: string): Promise<SandboxContext> {
    const sandboxId = `docker-${threadId}`;

    const existing = this.containers.get(sandboxId);
    if (existing) return existing.context;

    const baseDir = this.threadBaseDir(threadId);
    await ensureDir(path.join(baseDir, "user-data", "workspace"));
    await ensureDir(path.join(baseDir, "user-data", "uploads"));
    await ensureDir(path.join(baseDir, "user-data", "outputs"));
    await ensureDir(path.join(baseDir, "skills"));

    const ctx: SandboxContext = {
      sandboxId,
      threadId,
      basePath: baseDir,
      virtualPrefixes: [...VIRTUAL_PREFIXES],
      bashEnabled: true,
    };

    const Binds = [
      `${path.join(baseDir, "user-data", "workspace")}:/mnt/user-data/workspace`,
      `${path.join(baseDir, "user-data", "uploads")}:/mnt/user-data/uploads`,
      `${path.join(baseDir, "user-data", "outputs")}:/mnt/user-data/outputs`,
      `${path.join(baseDir, "skills")}:/mnt/skills`,
    ];

    try {
      const container = await this.docker.createContainer({
        Image: this.image,
        Cmd: ["sleep", "infinity"],
        Tty: false,
        OpenStdin: false,
        HostConfig: {
          Binds,
          Memory: 512 * 1024 * 1024,
          MemorySwap: 512 * 1024 * 1024,
          CpuShares: 512,
          NetworkMode: "none",
          AutoRemove: false,
          ReadonlyRootfs: true,
        },
        Labels: {
          "agentix.sandbox": "true",
          "agentix.threadId": threadId,
        },
      });

      await container.start();

      this.containers.set(sandboxId, { context: ctx, container });
      return ctx;
    } catch (err) {
      throw new Error(`Failed to create Docker container for thread ${threadId}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  get(sandboxId: string): SandboxContext | undefined {
    return this.containers.get(sandboxId)?.context;
  }

  async release(sandboxId: string): Promise<void> {
    const entry = this.containers.get(sandboxId);
    if (!entry) return;

    try {
      await entry.container.stop({ t: 5 }).catch(() => {});
      await entry.container.remove({ force: true }).catch(() => {});
    } catch {
      // best effort cleanup
    }

    this.containers.delete(sandboxId);
  }

  async execute(
    sandboxId: string,
    code: string,
    language?: SandboxLanguage,
    timeoutMs?: number,
  ): Promise<SandboxResult> {
    const entry = this.containers.get(sandboxId);
    if (!entry) {
      return {
        stdout: "",
        stderr: `Sandbox not found: ${sandboxId}`,
        exitCode: 127,
        success: false,
        language: language ?? "python",
        executionTimeMs: 0,
      };
    }

    const { context: ctx, container } = entry;
    const detectedLang = detectLanguage(code, language);
    const timeout = timeoutMs ?? EXECUTION_TIMEOUT_MS;
    const start = performance.now();

    const extensions: Record<SandboxLanguage, string> = {
      python: "py",
      javascript: "js",
      typescript: "ts",
      bash: "sh",
      node: "js",
    };

    const scriptName = `sandbox.${extensions[detectedLang]}`;
    const containerScriptPath = `/tmp/${scriptName}`;

    let cmd: string[];
    switch (detectedLang) {
      case "python":
        cmd = ["python3", "-u", containerScriptPath];
        break;
      case "javascript":
        cmd = ["node", containerScriptPath];
        break;
      case "typescript":
        cmd = ["npx", "tsx", containerScriptPath];
        break;
      case "bash":
        cmd = ["bash", containerScriptPath];
        break;
      default:
        return {
          stdout: "",
          stderr: `Unsupported language: ${detectedLang}`,
          exitCode: 1,
          success: false,
          language: detectedLang,
          executionTimeMs: 0,
        };
    }

    try {
      await this.writeToContainer(container, containerScriptPath, code);

      const exec = await container.exec({
        Cmd: cmd,
        WorkingDir: "/mnt/user-data/workspace",
        Env: [
          "PYTHONIOENCODING=utf-8",
          "PYTHONUNBUFFERED=1",
          "NODE_OPTIONS=--no-warnings",
        ],
        AttachStdout: true,
        AttachStderr: true,
      });

      const execStream = await exec.start({ hijack: true, stdin: false });

      const { stdout, stderr } = await this.collectStream(execStream, timeout);

      const inspectResult = await exec.inspect();
      const exitCode = inspectResult.ExitCode ?? 1;
      const executionTimeMs = performance.now() - start;

      return {
        stdout: maskLocalPathsInOutput(truncateOutput(stdout), ctx.basePath),
        stderr: maskLocalPathsInOutput(truncateOutput(stderr), ctx.basePath),
        exitCode,
        success: exitCode === 0,
        language: detectedLang,
        executionTimeMs,
      };
    } catch (err) {
      return {
        stdout: "",
        stderr: `Docker execution error: ${err instanceof Error ? err.message : String(err)}`,
        exitCode: 1,
        success: false,
        language: detectedLang,
        executionTimeMs: performance.now() - start,
      };
    }
  }

  async readFile(sandboxId: string, virtualPath: string): Promise<string> {
    const entry = this.containers.get(sandboxId);
    if (!entry) throw new Error(`Sandbox not found: ${sandboxId}`);

    const validation = rejectPathTraversal(virtualPath);
    if (!validation.valid) throw new Error(validation.reason);

    return this.withFileLock(sandboxId, virtualPath, async () => {
      const hostPath = resolveVirtualToHost(virtualPath, entry.context.basePath);
      return fs.readFile(hostPath, "utf-8");
    });
  }

  async writeFile(sandboxId: string, virtualPath: string, content: string): Promise<void> {
    const entry = this.containers.get(sandboxId);
    if (!entry) throw new Error(`Sandbox not found: ${sandboxId}`);

    const validation = rejectPathTraversal(virtualPath);
    if (!validation.valid) throw new Error(validation.reason);

    return this.withFileLock(sandboxId, virtualPath, async () => {
      const hostPath = resolveVirtualToHost(virtualPath, entry.context.basePath);
      await ensureDir(path.dirname(hostPath));
      await fs.writeFile(hostPath, content, "utf-8");
    });
  }

  private async writeToContainer(container: Dockerode.Container, containerPath: string, content: string): Promise<void> {
    const exec = await container.exec({
      Cmd: ["sh", "-c", `cat > '${containerPath}' << 'AGENTIX_EOF'\n${content}\nAGENTIX_EOF`],
      AttachStdout: true,
      AttachStderr: true,
    });

    const stream = await exec.start({ hijack: true, stdin: false });
    await this.drainStream(stream);

    const result = await exec.inspect();
    if (result.ExitCode !== 0) {
      throw new Error(`Failed to write script to container (exit code ${result.ExitCode})`);
    }
  }

  private collectStream(
    stream: NodeJS.ReadableStream,
    timeoutMs: number,
  ): Promise<{ stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
      const stdoutChunks: Buffer[] = [];
      const stderrChunks: Buffer[] = [];

      const timer = setTimeout(() => {
        (stream as any).destroy?.();
        resolve({
          stdout: Buffer.concat(stdoutChunks).toString("utf-8"),
          stderr: "Execution timed out",
        });
      }, timeoutMs);

      stream.on("data", (chunk: Buffer) => {
        if (chunk.length < 8) return;
        const streamType = chunk[0];
        const payload = chunk.slice(8);
        if (streamType === 1) {
          stdoutChunks.push(payload);
        } else if (streamType === 2) {
          stderrChunks.push(payload);
        }
      });

      stream.on("end", () => {
        clearTimeout(timer);
        resolve({
          stdout: Buffer.concat(stdoutChunks).toString("utf-8"),
          stderr: Buffer.concat(stderrChunks).toString("utf-8"),
        });
      });

      stream.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  private drainStream(stream: NodeJS.ReadableStream): Promise<void> {
    return new Promise((resolve, reject) => {
      stream.on("data", () => {});
      stream.on("end", resolve);
      stream.on("error", reject);
    });
  }

  async dispose(): Promise<void> {
    const ids = Array.from(this.containers.keys());
    await Promise.all(ids.map((id) => this.release(id)));
  }
}
