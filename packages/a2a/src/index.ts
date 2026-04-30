// ─── @agentix/a2a public API ──────────────────────────────────────────────────

// Protocol types
export type {
  Part,
  TextPart,
  FilePart,
  DataPart,
  FileContent,
  Message,
  Task,
  TaskState,
  TaskStatus,
  Artifact,
  TaskStatusUpdateEvent,
  TaskArtifactUpdateEvent,
  StreamEvent,
  AgentCard,
  AgentSkill,
  AgentCapabilitiesA2A,
  AgentProvider,
  JsonRpcRequest,
  JsonRpcResponse,
  JsonRpcSuccessResponse,
  JsonRpcErrorResponse,
  JsonRpcError,
  MessageSendParams,
  SendMessageConfiguration,
  TaskQueryParams,
  TaskCancelParams,
  A2AExecutor,
} from "./types.ts";

export { JSON_RPC_ERRORS } from "./types.ts";

// Handler (server-side)
export { A2AHandler } from "./A2AHandler.ts";

// Task store
export { TaskStore } from "./TaskStore.ts";

// Client (for calling remote A2A agents)
export { A2AClient, A2AAgentRegistry, collectStreamText } from "./A2AClient.ts";

// Agent card builder
export {
  buildAgentCard,
  buildOrchestratorCard,
  A2A_PROTOCOL_VERSION,
  AGENT_CARD_PATH,
} from "./card.ts";
