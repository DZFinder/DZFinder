export type MCPTransport = "stdio" | "sse" | "http";

export interface MCPAuthConfig {
  type: "client_credentials" | "refresh_token" | "bearer";
  tokenUrl?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  scopes?: string[];
  token?: string;
}

export interface MCPServerConfig {
  name: string;
  transport: MCPTransport;
  url?: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  auth?: MCPAuthConfig;
  headers?: Record<string, string>;
  disabled?: boolean;
}

export interface MCPToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface MCPToolCallResult {
  content: Array<{
    type: "text" | "image" | "resource";
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
}

export interface MCPListToolsResult {
  tools: MCPToolDefinition[];
}

export interface MCPServerInfo {
  name: string;
  version?: string;
}

export interface MCPInitializeResult {
  serverInfo: MCPServerInfo;
  capabilities?: Record<string, unknown>;
}
