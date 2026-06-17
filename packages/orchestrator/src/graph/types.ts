import type { ChatMessage, Token } from "@agentix/inference";
import type { RouteDecision, AgentIntent, SkillDefinition, RuleFile } from "../types.ts";
import type { ToolRegistry } from "../tools/ToolRegistry.ts";
import type { SessionState } from "../memory/MemoryStructure.ts";
import type { HookManager } from "../hooks/HookManager.ts";
import type { BaseAgent } from "../agents/BaseAgent.ts";

// ─── Thread State ─────────────────────────────────────────────────────────────

export interface SandboxState {
  provider: "local" | "docker" | "none";
  workingDir?: string;
  env?: Record<string, string>;
}

export interface ThreadData {
  threadId: string;
  sessionId: string;
  currentNode: string;
  iteration: number;
  maxIterations: number;
  routeDecision: RouteDecision | null;
  activeAgentId: string | null;
  activeIntent: AgentIntent | null;
  status: ThreadStatus;
  error?: string;
  metadata: Record<string, unknown>;
}

export type ThreadStatus =
  | "idle"
  | "routing"
  | "executing"
  | "summarizing"
  | "delegating"
  | "synthesizing"
  | "completed"
  | "error"
  | "interrupted";

export interface Artifact {
  path: string;
  content: string;
  type: "text" | "code" | "markdown" | "data" | "image";
  timestamp: number;
}

export interface TodoItem {
  id: string;
  text: string;
  status: "pending" | "in_progress" | "completed" | "cancelled";
  agentId?: string;
  result?: string;
}

export interface UploadedFile {
  name: string;
  path: string;
  mimeType: string;
  size: number;
  uploadedAt: number;
}

export interface ViewedImage {
  url: string;
  mimeType: string;
  description?: string;
  viewedAt: number;
}

export interface PromotedItem {
  from: string;
  to: string;
  reason: string;
  timestamp: number;
}

export interface ThreadState {
  messages: ChatMessage[];
  sandbox: SandboxState;
  threadData: ThreadData;
  artifacts: Artifact[];
  todos: TodoItem[];
  uploadedFiles: UploadedFile[];
  viewedImages: ViewedImage[];
  promoted: PromotedItem[];
  output: string;
  skills: SkillDefinition[];
  rules: RuleFile[];
  tools: ToolRegistry | null;
  continuity: SessionState | null;
}

// ─── Reducers ─────────────────────────────────────────────────────────────────

export type Reducer<T> = (current: T, incoming: T) => T;

export const ThreadStateReducers: {
  [K in keyof ThreadState]: Reducer<ThreadState[K]>;
} = {
  messages: (current, incoming) => [...current, ...incoming],
  sandbox: (_current, incoming) => incoming,
  threadData: (current, incoming) => ({ ...current, ...incoming }),
  artifacts: (current, incoming) => {
    const existing = new Set(current.map((a) => a.path));
    return [...current, ...incoming.filter((a) => !existing.has(a.path))];
  },
  todos: (current, incoming) => {
    const map = new Map(current.map((t) => [t.id, t]));
    for (const t of incoming) map.set(t.id, t);
    return Array.from(map.values());
  },
  uploadedFiles: (current, incoming) => [...current, ...incoming],
  viewedImages: (current, incoming) => [...current, ...incoming],
  promoted: (current, incoming) => [...current, ...incoming],
  output: (_current, incoming) => incoming,
  skills: (_current, incoming) => incoming,
  rules: (_current, incoming) => incoming,
  tools: (_current, incoming) => incoming,
  continuity: (_current, incoming) => incoming,
};

export function applyThreadStateUpdate(
  current: ThreadState,
  update: Partial<ThreadState>,
): ThreadState {
  const next = { ...current };
  for (const [key, value] of Object.entries(update)) {
    if (value === undefined) continue;
    const k = key as keyof ThreadState;
    const reducer = ThreadStateReducers[k] as Reducer<unknown>;
    (next as Record<string, unknown>)[key] = reducer(current[k], value);
  }
  return next;
}

export function createInitialThreadState(
  threadId: string,
  sessionId: string,
  messages?: ChatMessage[],
): ThreadState {
  return {
    messages: messages ?? [],
    sandbox: { provider: "none" },
    threadData: {
      threadId,
      sessionId,
      currentNode: "__start__",
      iteration: 0,
      maxIterations: 25,
      routeDecision: null,
      activeAgentId: null,
      activeIntent: null,
      status: "idle",
      metadata: {},
    },
    artifacts: [],
    todos: [],
    uploadedFiles: [],
    viewedImages: [],
    promoted: [],
    output: "",
    skills: [],
    rules: [],
    tools: null,
    continuity: null,
  };
}

// ─── Graph Node / Edge Types ──────────────────────────────────────────────────

export type NodeName = string;

export interface GraphNode {
  name: NodeName;
  execute: (state: ThreadState, context: GraphExecutionContext) => Promise<Partial<ThreadState>>;
}

export type EdgeTarget = NodeName | "__end__";

export interface ConditionalEdge {
  source: NodeName;
  condition: (state: ThreadState) => EdgeTarget;
}

export interface DirectEdge {
  source: NodeName;
  target: EdgeTarget;
}

export type GraphEdge = DirectEdge | ConditionalEdge;

export interface GraphExecutionContext {
  agents: Map<string, BaseAgent>;
  hooks?: HookManager;
  signal?: AbortSignal;
  onToken?: (token: Token) => void;
}

// ─── Checkpoint ───────────────────────────────────────────────────────────────

export interface Checkpoint {
  threadId: string;
  nodeName: NodeName;
  iteration: number;
  timestamp: number;
  state: ThreadState;
}

// ─── Thread Metadata ──────────────────────────────────────────────────────────

export interface ThreadMetadata {
  threadId: string;
  sessionId: string;
  status: ThreadStatus;
  currentNode: NodeName;
  createdAt: number;
  updatedAt: number;
  lastCheckpointAt: number | null;
  messageCount: number;
  label?: string;
}

// ─── Graph Run Result ─────────────────────────────────────────────────────────

export interface GraphRunResult {
  finalState: ThreadState;
  checkpoints: Checkpoint[];
  completed: boolean;
  interruptedAt?: NodeName;
  error?: string;
}
