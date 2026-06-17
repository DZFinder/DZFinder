export interface UserMemory {
  workContext: string;
  personalContext: string;
  topOfMind: string;
}

export interface HistoryMemory {
  recentMonths: string;
  earlierContext: string;
  longTermBackground: string;
}

export interface FactRecord {
  content: string;
  source: string;
  timestamp: number;
  accessCount: number;
  hash: string;
}

export interface SessionState {
  sessionId: string;
  currentPhase?: string;
  phase?: string;
  activeAgent?: string;
  completedTasks: string[];
  activeTasks: string[];
  pendingTasks: string[];
  decisions: Array<{ decision: string; rationale: string; timestamp: number }>;
  openQuestions: string[];
  artifacts: Array<{ path: string; description: string; timestamp: number }>;
  lastUpdated: number;
}

export interface PatternRecord {
  id: string;
  pattern: string;
  frequency: number;
  lastSeen: number;
  category: "error" | "preference" | "workflow" | "correction";
  context?: string;
}

export interface InteractionRecord {
  timestamp: number;
  intent: string;
  agentId: string;
  inputSummary: string;
  outputSummary: string;
  toolsUsed?: string[];
  skillsApplied?: string[];
}

export interface DecisionRecord {
  timestamp: number;
  decision: string;
  reasoning: string;
  outcome?: "success" | "failure" | "unknown";
}

export interface TaskRecord {
  id: string;
  type: string;
  description: string;
  status: "pending" | "running" | "completed" | "cancelled" | "failed";
  priority: number;
  assignedTo?: string;
  dependencies?: string[];
  result?: unknown;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
}

export interface AgentRecord {
  id: string;
  type: string;
  status: "active" | "idle" | "terminated";
  spawnedAt: string;
  metadata?: Record<string, unknown>;
}

export interface UnifiedMemory {
  user: UserMemory;
  history: HistoryMemory;
  facts: FactRecord[];
  sessions: {
    current: SessionState | null;
    interactions: InteractionRecord[];
    decisions: DecisionRecord[];
  };
  patterns: PatternRecord[];
  state: {
    tasks: Record<string, TaskRecord>;
    agents: Record<string, AgentRecord>;
  };
}

export function createEmptyMemory(): UnifiedMemory {
  return {
    user: { workContext: "", personalContext: "", topOfMind: "" },
    history: { recentMonths: "", earlierContext: "", longTermBackground: "" },
    facts: [],
    sessions: { current: null, interactions: [], decisions: [] },
    patterns: [],
    state: { tasks: {}, agents: {} },
  };
}

export function hashContent(content: string): string {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const chr = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return `h-${Math.abs(hash).toString(16).padStart(8, "0")}`;
}
