import type {
  MCPServerConfig,
  MCPAuthConfig,
  MCPToolDefinition,
  MCPToolCallResult,
  MCPListToolsResult,
  MCPInitializeResult,
} from "./types.ts";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: number;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

let nextId = 1;

function makeRequest(method: string, params?: Record<string, unknown>): JsonRpcRequest {
  return { jsonrpc: "2.0", id: nextId++, method, params };
}

export class MCPClient {
  private config: MCPServerConfig;
  private accessToken: string | null = null;
  private tokenExpiry = 0;
  private sseConnection: EventSource | null = null;
  private pendingRequests = new Map<number, {
    resolve: (result: unknown) => void;
    reject: (error: Error) => void;
  }>();
  private _tools: MCPToolDefinition[] = [];
  private _serverInfo: MCPInitializeResult | null = null;
  private _connected = false;
  private childProcess: import("child_process").ChildProcess | null = null;

  constructor(config: MCPServerConfig) {
    this.config = config;
  }

  get name(): string {
    return this.config.name;
  }

  get tools(): MCPToolDefinition[] {
    return this._tools;
  }

  get connected(): boolean {
    return this._connected;
  }

  async connect(): Promise<MCPInitializeResult> {
    if (this.config.disabled) {
      throw new Error(`MCP server "${this.config.name}" is disabled`);
    }

    switch (this.config.transport) {
      case "sse":
        return this.connectSSE();
      case "http":
        return this.connectHTTP();
      case "stdio":
        return this.connectStdio();
      default:
        throw new Error(`Unsupported transport: ${this.config.transport}`);
    }
  }

  async disconnect(): Promise<void> {
    this._connected = false;
    this.sseConnection?.close();
    this.sseConnection = null;
    if (this.childProcess) {
      this.childProcess.kill();
      this.childProcess = null;
    }
    for (const pending of this.pendingRequests.values()) {
      pending.reject(new Error("Connection closed"));
    }
    this.pendingRequests.clear();
  }

  async listTools(): Promise<MCPToolDefinition[]> {
    const result = await this.sendRequest("tools/list", {}) as MCPListToolsResult;
    this._tools = result.tools ?? [];
    return this._tools;
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<MCPToolCallResult> {
    return this.sendRequest("tools/call", { name, arguments: args }) as Promise<MCPToolCallResult>;
  }

  private async connectHTTP(): Promise<MCPInitializeResult> {
    await this.ensureAuthToken();
    const result = await this.httpRequest("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "agentix-orchestrator", version: "1.0.0" },
    });
    this._serverInfo = result as MCPInitializeResult;
    await this.httpRequest("notifications/initialized", {});
    this._connected = true;
    await this.listTools();
    return this._serverInfo;
  }

  private async connectSSE(): Promise<MCPInitializeResult> {
    if (!this.config.url) {
      throw new Error(`SSE transport requires a URL for server "${this.config.name}"`);
    }

    await this.ensureAuthToken();

    const sseUrl = this.config.url;
    const headers: Record<string, string> = { ...this.config.headers };
    if (this.accessToken) {
      headers["Authorization"] = `Bearer ${this.accessToken}`;
    }

    this.sseConnection = new EventSource(sseUrl);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`SSE connection timeout for "${this.config.name}"`));
      }, 15_000);

      this.sseConnection!.onerror = () => {
        clearTimeout(timeout);
        if (!this._connected) {
          reject(new Error(`SSE connection failed for "${this.config.name}"`));
        }
      };

      this.sseConnection!.addEventListener("endpoint", (event) => {
        clearTimeout(timeout);
        const messageEndpoint = (event as MessageEvent).data;
        this.config.url = messageEndpoint.startsWith("http")
          ? messageEndpoint
          : new URL(messageEndpoint, sseUrl).href;

        this._connected = true;
        this.initializeSSE().then(resolve).catch(reject);
      });

      this.sseConnection!.onmessage = (event) => {
        this.handleSSEMessage(event);
      };
    });
  }

  private async initializeSSE(): Promise<MCPInitializeResult> {
    const result = await this.httpRequest("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "agentix-orchestrator", version: "1.0.0" },
    });
    this._serverInfo = result as MCPInitializeResult;
    await this.httpRequest("notifications/initialized", {});
    await this.listTools();
    return this._serverInfo;
  }

  private handleSSEMessage(event: MessageEvent): void {
    try {
      const response = JSON.parse(event.data) as JsonRpcResponse;
      const pending = this.pendingRequests.get(response.id);
      if (pending) {
        this.pendingRequests.delete(response.id);
        if (response.error) {
          pending.reject(new Error(response.error.message));
        } else {
          pending.resolve(response.result);
        }
      }
    } catch {
      // Ignore malformed messages
    }
  }

  private async connectStdio(): Promise<MCPInitializeResult> {
    const { spawn } = await import("child_process");
    if (!this.config.command) {
      throw new Error(`Stdio transport requires a command for server "${this.config.name}"`);
    }

    const child = spawn(this.config.command, this.config.args ?? [], {
      env: { ...process.env, ...this.config.env },
      stdio: ["pipe", "pipe", "pipe"],
    });

    this.childProcess = child;

    let buffer = "";
    child.stdout?.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const response = JSON.parse(line) as JsonRpcResponse;
          const pending = this.pendingRequests.get(response.id);
          if (pending) {
            this.pendingRequests.delete(response.id);
            if (response.error) {
              pending.reject(new Error(response.error.message));
            } else {
              pending.resolve(response.result);
            }
          }
        } catch {
          // Ignore non-JSON lines
        }
      }
    });

    const result = await this.sendStdioRequest(child, "initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "agentix-orchestrator", version: "1.0.0" },
    });

    this._serverInfo = result as MCPInitializeResult;
    this._connected = true;
    await this.listTools();
    return this._serverInfo;
  }

  private async sendRequest(method: string, params: Record<string, unknown>): Promise<unknown> {
    if (this.config.transport === "stdio") {
      if (!this.childProcess) throw new Error("Stdio not connected");
      return this.sendStdioRequest(this.childProcess, method, params);
    }
    return this.httpRequest(method, params);
  }

  private async httpRequest(method: string, params: Record<string, unknown>): Promise<unknown> {
    if (!this.config.url) {
      throw new Error(`No URL configured for MCP server "${this.config.name}"`);
    }

    await this.ensureAuthToken();

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream",
      ...this.config.headers,
    };
    if (this.accessToken) {
      headers["Authorization"] = `Bearer ${this.accessToken}`;
    }

    const request = makeRequest(method, params);
    const isNotification = method.startsWith("notifications/");

    if (isNotification) {
      await fetch(this.config.url, {
        method: "POST",
        headers,
        body: JSON.stringify(request),
      });
      return {};
    }

    const response = await fetch(this.config.url, {
      method: "POST",
      headers,
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`MCP HTTP error ${response.status} from "${this.config.name}": ${await response.text()}`);
    }

    const data = await response.json() as JsonRpcResponse;
    if (data.error) {
      throw new Error(`MCP error from "${this.config.name}": ${data.error.message}`);
    }
    return data.result;
  }

  private sendStdioRequest(
    child: import("child_process").ChildProcess,
    method: string,
    params: Record<string, unknown>,
  ): Promise<unknown> {
    const request = makeRequest(method, params);
    const isNotification = method.startsWith("notifications/");

    if (isNotification) {
      child.stdin?.write(JSON.stringify(request) + "\n");
      return Promise.resolve({});
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(request.id);
        reject(new Error(`Stdio request timeout for "${method}" on "${this.config.name}"`));
      }, 30_000);

      this.pendingRequests.set(request.id, {
        resolve: (result) => { clearTimeout(timeout); resolve(result); },
        reject: (error) => { clearTimeout(timeout); reject(error); },
      });

      child.stdin?.write(JSON.stringify(request) + "\n");
    });
  }

  private async ensureAuthToken(): Promise<void> {
    if (!this.config.auth) return;
    if (this.accessToken && Date.now() < this.tokenExpiry) return;

    const auth = this.config.auth;

    switch (auth.type) {
      case "bearer":
        this.accessToken = auth.token ?? null;
        this.tokenExpiry = Date.now() + 3600_000;
        break;

      case "client_credentials":
        if (!auth.tokenUrl || !auth.clientId || !auth.clientSecret) {
          throw new Error(`Incomplete OAuth client_credentials config for "${this.config.name}"`);
        }
        await this.fetchOAuthToken(auth);
        break;

      case "refresh_token":
        if (!auth.tokenUrl || !auth.clientId || !auth.refreshToken) {
          throw new Error(`Incomplete OAuth refresh_token config for "${this.config.name}"`);
        }
        await this.fetchOAuthToken(auth);
        break;
    }
  }

  private async fetchOAuthToken(auth: MCPAuthConfig): Promise<void> {
    const body = new URLSearchParams();
    body.set("grant_type", auth.type === "client_credentials" ? "client_credentials" : "refresh_token");
    body.set("client_id", auth.clientId!);
    body.set("client_secret", auth.clientSecret ?? "");

    if (auth.type === "refresh_token") {
      body.set("refresh_token", auth.refreshToken!);
    }
    if (auth.scopes?.length) {
      body.set("scope", auth.scopes.join(" "));
    }

    const response = await fetch(auth.tokenUrl!, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new Error(`OAuth token request failed: ${response.status} ${await response.text()}`);
    }

    const data = await response.json() as {
      access_token: string;
      expires_in?: number;
      refresh_token?: string;
    };

    this.accessToken = data.access_token;
    this.tokenExpiry = Date.now() + ((data.expires_in ?? 3600) - 60) * 1000;

    if (data.refresh_token && auth.type === "refresh_token") {
      this.config.auth = { ...auth, refreshToken: data.refresh_token };
    }
  }
}
