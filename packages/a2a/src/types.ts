// ─── A2A Protocol v0.3.0 Types ────────────────────────────────────────────────
// Based on the Agent2Agent (A2A) Protocol Specification
// https://a2a-protocol.org/latest/specification/

// ─── Parts ───────────────────────────────────────────────────────────────────

export interface TextPart {
  kind: "text";
  text: string;
  metadata?: Record<string, unknown>;
}

export interface FileContent {
  name?: string;
  mimeType?: string;
  /** base64-encoded file bytes */
  bytes?: string;
  uri?: string;
}

export interface FilePart {
  kind: "file";
  file: FileContent;
  metadata?: Record<string, unknown>;
}

export interface DataPart {
  kind: "data";
  data: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export type Part = TextPart | FilePart | DataPart;

// ─── Message ─────────────────────────────────────────────────────────────────

export interface Message {
  kind: "message";
  messageId: string;
  role: "user" | "agent";
  parts: Part[];
  taskId?: string;
  contextId?: string;
  metadata?: Record<string, unknown>;
}

// ─── Task ────────────────────────────────────────────────────────────────────

export type TaskState =
  | "submitted"
  | "working"
  | "input-required"
  | "completed"
  | "failed"
  | "canceled";

export interface TaskStatus {
  state: TaskState;
  timestamp: string;
  message?: Message;
}

export interface Artifact {
  artifactId: string;
  name?: string;
  description?: string;
  parts: Part[];
  metadata?: Record<string, unknown>;
}

export interface Task {
  kind: "task";
  id: string;
  contextId: string;
  status: TaskStatus;
  artifacts?: Artifact[];
  history?: Message[];
  metadata?: Record<string, unknown>;
}

// ─── Streaming Events ─────────────────────────────────────────────────────────

export interface TaskStatusUpdateEvent {
  kind: "status-update";
  taskId: string;
  contextId: string;
  status: TaskStatus;
  final: boolean;
  metadata?: Record<string, unknown>;
}

export interface TaskArtifactUpdateEvent {
  kind: "artifact-update";
  taskId: string;
  contextId: string;
  artifact: Artifact;
  /** When true, the artifact parts append to the previous artifact with the same artifactId */
  append?: boolean;
  lastChunk?: boolean;
  metadata?: Record<string, unknown>;
}

export type StreamEvent = Task | TaskStatusUpdateEvent | TaskArtifactUpdateEvent | Message;

// ─── Agent Card ───────────────────────────────────────────────────────────────

export interface AgentCapabilitiesA2A {
  streaming?: boolean;
  pushNotifications?: boolean;
  stateTransitionHistory?: boolean;
}

export interface AgentSkill {
  id: string;
  name: string;
  description?: string;
  tags?: string[];
  examples?: string[];
  inputModes?: string[];
  outputModes?: string[];
}

export interface AgentProvider {
  organization: string;
  url?: string;
}

export interface AgentCard {
  name: string;
  description?: string;
  /** The public JSON-RPC endpoint URL for this agent */
  url: string;
  protocolVersion: string;
  version: string;
  provider?: AgentProvider;
  documentationUrl?: string;
  capabilities: AgentCapabilitiesA2A;
  defaultInputModes: string[];
  defaultOutputModes: string[];
  skills: AgentSkill[];
}

// ─── JSON-RPC 2.0 ────────────────────────────────────────────────────────────

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: string | number | null;
  method: string;
  params?: unknown;
}

export interface JsonRpcSuccessResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result: unknown;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcErrorResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  error: JsonRpcError;
}

export type JsonRpcResponse = JsonRpcSuccessResponse | JsonRpcErrorResponse;

// ─── Method Params ────────────────────────────────────────────────────────────

export interface SendMessageConfiguration {
  /** If true, wait until task completes before responding */
  blocking?: boolean;
  acceptedOutputModes?: string[];
  historyLength?: number;
}

export interface MessageSendParams {
  message: Message;
  configuration?: SendMessageConfiguration;
}

export interface TaskQueryParams {
  id: string;
  historyLength?: number;
}

export interface TaskCancelParams {
  id: string;
}

// ─── A2A Executor Interface ───────────────────────────────────────────────────

/**
 * Interface that any agent must implement to be served via A2A.
 * The stream() method receives the user's text and yields token strings
 * that will be assembled into an A2A artifact.
 */
export interface A2AExecutor {
  stream(
    userText: string,
    signal?: AbortSignal,
  ): AsyncGenerator<{ text: string; isFinal: boolean }, void, unknown>;
}

// ─── JSON-RPC Error Codes ─────────────────────────────────────────────────────

export const JSON_RPC_ERRORS = {
  PARSE_ERROR: { code: -32700, message: "Parse error" },
  INVALID_REQUEST: { code: -32600, message: "Invalid Request" },
  METHOD_NOT_FOUND: { code: -32601, message: "Method not found" },
  INVALID_PARAMS: { code: -32602, message: "Invalid params" },
  INTERNAL_ERROR: { code: -32603, message: "Internal error" },
  // A2A-specific errors
  TASK_NOT_FOUND: { code: -32001, message: "Task not found" },
  TASK_NOT_CANCELABLE: { code: -32002, message: "Task cannot be canceled" },
} as const;
