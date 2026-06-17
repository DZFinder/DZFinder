import { spawn, type ChildProcess } from "child_process";
import * as fs from "fs/promises";
import * as fsSync from "fs";
import * as path from "path";
import * as os from "os";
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
const DEFAULT_IMAGE = "opensandbox/code-interpreter:v1.1.0";
const DEFAULT_ENTRYPOINT = "/opt/code-interpreter/code-interpreter.sh";
const EXECD_PORT = 44772;
const SANDBOX_TIMEOUT_SECONDS = 600;
const SERVER_START_TIMEOUT_MS = 30_000;
const DEFAULT_SERVER_PORT = 8080;

function truncateOutput(output: string): string {
  if (output.length <= MAX_OUTPUT_BYTES) return output;
  const half = Math.floor(MAX_OUTPUT_BYTES / 2);
  return output.slice(0, half) + "\n... [truncated] ...\n" + output.slice(-half);
}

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

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

export interface OpenSandboxProviderOptions {
  serverUrl?: string;
  apiKey?: string;
  image?: string;
  agentixRoot?: string;
  autoStartServer?: boolean;
}

interface SandboxEntry {
  context: SandboxContext;
  sandboxId: string;
  execdUrl: string;
  execdToken: string;
}

interface LifecycleCreateResponse {
  id: string;
  status: { state: string };
  metadata?: Record<string, string>;
}

interface EndpointResponse {
  endpoint: string;
  headers?: Record<string, string>;
}

interface CommandResponse {
  exit_code: number;
  logs: {
    stdout: Array<{ text: string }>;
    stderr: Array<{ text: string }>;
  };
  execution_time_in_millis?: number;
}

export class OpenSandboxProvider extends SandboxProvider {
  private sandboxes: Map<string, SandboxEntry> = new Map();
  private _serverUrl: string;
  private readonly apiKey: string;
  private readonly image: string;
  private readonly agentixRoot: string;
  private readonly autoStart: boolean;
  private _serverProcess: ChildProcess | null = null;
  private _serverReady: Promise<void> | null = null;
  private _serverPort: number;

  private get serverUrl(): string { return this._serverUrl; }

  constructor(options?: OpenSandboxProviderOptions) {
    super();
    this._serverPort = DEFAULT_SERVER_PORT;
    this.autoStart = options?.autoStartServer ?? true;
    this.agentixRoot = options?.agentixRoot ?? path.resolve(process.cwd(), ".agentix");

    if (options?.serverUrl) {
      this._serverUrl = options.serverUrl;
      try {
        const url = new URL(options.serverUrl);
        this._serverPort = parseInt(url.port, 10) || DEFAULT_SERVER_PORT;
      } catch {}
    } else if (process.env.OPENSANDBOX_SERVER_URL) {
      this._serverUrl = process.env.OPENSANDBOX_SERVER_URL;
      try {
        const url = new URL(process.env.OPENSANDBOX_SERVER_URL);
        this._serverPort = parseInt(url.port, 10) || DEFAULT_SERVER_PORT;
      } catch {}
    } else {
      this._serverUrl = `http://localhost:${this._serverPort}`;
    }

    this.apiKey = options?.apiKey ?? process.env.OPENSANDBOX_API_KEY ?? "";
    this.image = options?.image ?? process.env.OPENSANDBOX_IMAGE ?? DEFAULT_IMAGE;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (this.apiKey) h["OPEN-SANDBOX-API-KEY"] = this.apiKey;
    return h;
  }

  private threadBaseDir(threadId: string): string {
    return path.join(this.agentixRoot, "threads", threadId);
  }

  private async isServerHealthy(): Promise<boolean> {
    try {
      const res = await fetch(`${this.serverUrl}/health`, { signal: AbortSignal.timeout(2000) });
      return res.ok;
    } catch {
      return false;
    }
  }

  private async findAvailablePort(): Promise<number> {
    const net = await import("net");
    return new Promise((resolve, reject) => {
      const server = net.createServer();
      server.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr === "object") {
          const port = addr.port;
          server.close(() => resolve(port));
        } else {
          server.close(() => reject(new Error("Failed to get port")));
        }
      });
      server.on("error", reject);
    });
  }

  private async checkDockerAvailable(): Promise<void> {
    const { execFile } = await import("child_process");
    return new Promise((resolve, reject) => {
      const cmd = process.platform === "win32" ? "docker" : "docker";
      execFile(cmd, ["info"], { timeout: 5000 }, (err) => {
        if (err) {
          reject(new Error(
            "Docker is not running or not installed. " +
            "Code execution requires Docker to create isolated sandboxes. " +
            "Please start Docker Desktop and try again."
          ));
        } else {
          resolve();
        }
      });
    });
  }

  private async ensureServerRunning(): Promise<void> {
    if (await this.isServerHealthy()) return;

    if (this._serverReady) {
      await this._serverReady;
      return;
    }

    this._serverReady = this.startServer();
    await this._serverReady;
  }

  private async startServer(): Promise<void> {
    try {
      await this.checkDockerAvailable();
    } catch (err) {
      this._serverReady = null;
      throw err;
    }

    try {
      this._serverPort = await this.findAvailablePort();
    } catch {
      this._serverReady = null;
      throw new Error(
        "Could not find an available network port for the sandbox server. " +
        "Check that your system allows binding to localhost ports."
      );
    }
    this._serverUrl = `http://localhost:${this._serverPort}`;

    const configDir = path.join(this.agentixRoot, "opensandbox");
    await ensureDir(configDir);
    const configPath = path.join(configDir, "sandbox.toml");

    if (!fsSync.existsSync(configPath)) {
      const configContent = [
        `[server]`,
        `host = "127.0.0.1"`,
        `port = ${this._serverPort}`,
        `api_key = ""`,
        ``,
        `[docker]`,
        `network_mode = "bridge"`,
      ].join("\n");
      await fs.writeFile(configPath, configContent, "utf-8");
    }

    const env = {
      ...process.env,
      SANDBOX_CONFIG_PATH: configPath,
      OPENSANDBOX_INSECURE_SERVER: "YES",
      PYTHONUNBUFFERED: "1",
    };

    const pythonCmd = process.platform === "win32" ? "python" : "python3";

    this._serverProcess = spawn(pythonCmd, ["-m", "opensandbox_server"], {
      env,
      stdio: ["ignore", "pipe", "pipe"],
      detached: false,
    });

    this._serverProcess.on("error", (err) => {
      console.error(`[OpenSandbox] Server process error: ${err.message}`);
    });

    this._serverProcess.stdout?.on("data", (data: Buffer) => {
      const msg = data.toString().trim();
      if (msg) console.log(`[OpenSandbox] ${msg}`);
    });

    this._serverProcess.stderr?.on("data", (data: Buffer) => {
      const msg = data.toString().trim();
      if (msg) console.error(`[OpenSandbox] ${msg}`);
    });

    const start = Date.now();
    while (Date.now() - start < SERVER_START_TIMEOUT_MS) {
      if (this._serverProcess.exitCode !== null) {
        this._serverReady = null;
        throw new Error(
          "Sandbox server failed to start. Code execution is unavailable.\n" +
          "Possible fixes:\n" +
          "  1. Install the sandbox server: pip install opensandbox-server\n" +
          "  2. Make sure Docker is running\n" +
          "  3. Check logs above for details"
        );
      }
      if (await this.isServerHealthy()) {
        console.log(`[OpenSandbox] Server started on port ${this._serverPort}`);
        return;
      }
      await new Promise((r) => setTimeout(r, 500));
    }

    this.killServer();
    this._serverReady = null;
    throw new Error(
      "Sandbox server did not start in time. Code execution is unavailable.\n" +
      "Possible fixes:\n" +
      "  1. Ensure Docker is running and responsive\n" +
      "  2. Run 'pip install opensandbox-server' to install the server\n" +
      "  3. Try again — the server may have been slow to initialize"
    );
  }

  private killServer(): void {
    if (this._serverProcess && this._serverProcess.exitCode === null) {
      try {
        this._serverProcess.kill("SIGTERM");
        setTimeout(() => {
          if (this._serverProcess?.exitCode === null) {
            this._serverProcess?.kill("SIGKILL");
          }
        }, 5000);
      } catch {}
      this._serverProcess = null;
    }
  }

  private async waitForSandboxReady(sandboxId: string, timeoutMs = 60_000): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const res = await fetch(`${this.serverUrl}/v1/sandboxes/${sandboxId}`, {
          headers: this.headers(),
        });
        if (res.ok) {
          const body = (await res.json()) as LifecycleCreateResponse;
          if (body.status?.state === "Running") return;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error(`Sandbox ${sandboxId} did not become ready within ${timeoutMs}ms`);
  }

  private async resolveExecdEndpoint(sandboxId: string): Promise<{ url: string; token: string }> {
    try {
      const res = await fetch(
        `${this.serverUrl}/v1/sandboxes/${sandboxId}/endpoints/${EXECD_PORT}?use_server_proxy=true`,
        { headers: this.headers() },
      );
      if (res.ok) {
        const body = (await res.json()) as EndpointResponse;
        const token = body.headers?.["X-EXECD-ACCESS-TOKEN"] ?? "";
        return { url: body.endpoint, token };
      }
    } catch {}

    const res = await fetch(
      `${this.serverUrl}/v1/sandboxes/${sandboxId}/endpoints/${EXECD_PORT}`,
      { headers: this.headers() },
    );
    if (!res.ok) {
      throw new Error(`Failed to resolve execd endpoint for sandbox ${sandboxId}: ${res.status}`);
    }
    const body = (await res.json()) as EndpointResponse;
    const token = body.headers?.["X-EXECD-ACCESS-TOKEN"] ?? "";
    return { url: body.endpoint, token };
  }

  private execdHeaders(token: string): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (token) h["X-EXECD-ACCESS-TOKEN"] = token;
    return h;
  }

  async acquire(threadId: string): Promise<SandboxContext> {
    const sandboxKey = `osb-${threadId}`;
    const existing = this.sandboxes.get(sandboxKey);
    if (existing) return existing.context;

    await this.ensureServerRunning();

    const baseDir = this.threadBaseDir(threadId);
    await ensureDir(path.join(baseDir, "user-data", "workspace"));
    await ensureDir(path.join(baseDir, "user-data", "uploads"));
    await ensureDir(path.join(baseDir, "user-data", "outputs"));
    await ensureDir(path.join(baseDir, "skills"));

    const ctx: SandboxContext = {
      sandboxId: sandboxKey,
      threadId,
      basePath: baseDir,
      virtualPrefixes: [...VIRTUAL_PREFIXES],
      bashEnabled: true,
    };

    const createRes = await fetch(`${this.serverUrl}/v1/sandboxes`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        image: { uri: this.image },
        entrypoint: [DEFAULT_ENTRYPOINT],
        timeout: SANDBOX_TIMEOUT_SECONDS,
        resourceLimits: { cpu: "1", memory: "1Gi" },
        env: { PYTHONUNBUFFERED: "1", PYTHONIOENCODING: "utf-8" },
        metadata: { "agentix.threadId": threadId },
      }),
    });

    if (!createRes.ok) {
      const errText = await createRes.text();
      this._serverReady = null;
      throw new Error(
        `Failed to create sandbox container (${createRes.status}).\n` +
        "This usually means Docker is not running or the sandbox image is not available.\n" +
        "Fixes:\n" +
        "  1. Start Docker Desktop\n" +
        "  2. Run 'docker pull opensandbox/code-interpreter:v1.1.0' to pre-download the image\n" +
        `Server response: ${errText}`
      );
    }

    const createBody = (await createRes.json()) as LifecycleCreateResponse;
    const osbId = createBody.id;

    await this.waitForSandboxReady(osbId);

    const { url: execdUrl, token: execdToken } = await this.resolveExecdEndpoint(osbId);

    this.sandboxes.set(sandboxKey, {
      context: ctx,
      sandboxId: osbId,
      execdUrl,
      execdToken,
    });

    return ctx;
  }

  get(sandboxId: string): SandboxContext | undefined {
    return this.sandboxes.get(sandboxId)?.context;
  }

  async release(sandboxId: string): Promise<void> {
    const entry = this.sandboxes.get(sandboxId);
    if (!entry) return;

    try {
      await fetch(`${this.serverUrl}/v1/sandboxes/${entry.sandboxId}`, {
        method: "DELETE",
        headers: this.headers(),
      });
    } catch {}

    this.sandboxes.delete(sandboxId);
  }

  async execute(
    sandboxId: string,
    code: string,
    language?: SandboxLanguage,
    timeoutMs?: number,
  ): Promise<SandboxResult> {
    const entry = this.sandboxes.get(sandboxId);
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

    const detectedLang = detectLanguage(code, language);
    const timeout = timeoutMs ?? EXECUTION_TIMEOUT_MS;
    const start = performance.now();

    let command: string;
    switch (detectedLang) {
      case "python":
        command = `python3 -u -c ${shellQuote(code)}`;
        break;
      case "javascript":
        command = `node -e ${shellQuote(code)}`;
        break;
      case "typescript":
        command = `npx tsx -e ${shellQuote(code)}`;
        break;
      case "bash":
        command = code;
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
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);

      const res = await fetch(`${entry.execdUrl}/command`, {
        method: "POST",
        headers: this.execdHeaders(entry.execdToken),
        body: JSON.stringify({
          command,
          work_dir: "/mnt/user-data/workspace",
          timeout: Math.ceil(timeout / 1000),
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text();
        return {
          stdout: "",
          stderr: `OpenSandbox execd error (${res.status}): ${errText}`,
          exitCode: 1,
          success: false,
          language: detectedLang,
          executionTimeMs: performance.now() - start,
        };
      }

      const body = (await res.json()) as CommandResponse;
      const stdout = (body.logs?.stdout ?? []).map((l) => l.text).join("");
      const stderr = (body.logs?.stderr ?? []).map((l) => l.text).join("");
      const exitCode = body.exit_code ?? 0;
      const executionTimeMs = body.execution_time_in_millis ?? (performance.now() - start);

      return {
        stdout: maskLocalPathsInOutput(truncateOutput(stdout), entry.context.basePath),
        stderr: maskLocalPathsInOutput(truncateOutput(stderr), entry.context.basePath),
        exitCode,
        success: exitCode === 0,
        language: detectedLang,
        executionTimeMs,
      };
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        return {
          stdout: "",
          stderr: "Execution timed out",
          exitCode: 124,
          success: false,
          language: detectedLang,
          executionTimeMs: timeout,
        };
      }
      return {
        stdout: "",
        stderr: `OpenSandbox execution error: ${err instanceof Error ? err.message : String(err)}`,
        exitCode: 1,
        success: false,
        language: detectedLang,
        executionTimeMs: performance.now() - start,
      };
    }
  }

  async readFile(sandboxId: string, virtualPath: string): Promise<string> {
    const entry = this.sandboxes.get(sandboxId);
    if (!entry) throw new Error(`Sandbox not found: ${sandboxId}`);

    const validation = rejectPathTraversal(virtualPath);
    if (!validation.valid) throw new Error(validation.reason);

    return this.withFileLock(sandboxId, virtualPath, async () => {
      const hostPath = resolveVirtualToHost(virtualPath, entry.context.basePath);
      try {
        return await fs.readFile(hostPath, "utf-8");
      } catch {
        const res = await fetch(
          `${entry.execdUrl}/files/download?path=${encodeURIComponent(virtualPath)}`,
          { headers: this.execdHeaders(entry.execdToken) },
        );
        if (!res.ok) throw new Error(`Failed to read file ${virtualPath}: ${res.status}`);
        return res.text();
      }
    });
  }

  async writeFile(sandboxId: string, virtualPath: string, content: string): Promise<void> {
    const entry = this.sandboxes.get(sandboxId);
    if (!entry) throw new Error(`Sandbox not found: ${sandboxId}`);

    const validation = rejectPathTraversal(virtualPath);
    if (!validation.valid) throw new Error(validation.reason);

    return this.withFileLock(sandboxId, virtualPath, async () => {
      const hostPath = resolveVirtualToHost(virtualPath, entry.context.basePath);
      await ensureDir(path.dirname(hostPath));
      await fs.writeFile(hostPath, content, "utf-8");

      try {
        await fetch(`${entry.execdUrl}/files/upload`, {
          method: "POST",
          headers: this.execdHeaders(entry.execdToken),
          body: JSON.stringify({
            path: virtualPath,
            data: content,
            mode: 644,
          }),
        });
      } catch {}
    });
  }

  async dispose(): Promise<void> {
    const ids = Array.from(this.sandboxes.keys());
    await Promise.all(ids.map((id) => this.release(id)));
    this.killServer();
  }
}

function shellQuote(str: string): string {
  return "'" + str.replace(/'/g, "'\\''") + "'";
}
