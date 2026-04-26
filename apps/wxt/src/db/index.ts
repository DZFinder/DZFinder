import Dexie, { type Table } from "dexie";

// ─── Chat History ─────────────────────────────────────────────────────────────

export interface ChatSession {
  id: string;
  title: string;
  modelId: string;
  createdAt: number;
  updatedAt: number;
  messages: StoredMessage[];
}

export interface StoredMessage {
  id: string;
  role: "system" | "user" | "assistant";
  content: string;
  thinkingContent?: string;
  image?: string;
  attachments?: Array<{ name: string; type: string; size: number }>;
  tps?: number;
  loadTimeMs?: number;
  timestamp: number;
}

// ─── Feedback ─────────────────────────────────────────────────────────────────

export interface FeedbackRecord {
  id: string;
  sessionId: string;
  messageId: string;
  modelId: string;
  dtype: string;
  /** SHA-256 of the prompt — not the prompt itself */
  promptHash: string;
  responsePreview: string;
  verdict: "validate" | "reject";
  comment?: string;
  tps: number;
  loadTimeMs: number;
  timestamp: number;
}

// ─── Dexie Database ───────────────────────────────────────────────────────────

class AgentiXDb extends Dexie {
  sessions!: Table<ChatSession, string>;
  feedback!: Table<FeedbackRecord, string>;

  constructor() {
    super("agentix");

    this.version(1).stores({
      sessions: "id, updatedAt, modelId",
      feedback: "id, sessionId, messageId, timestamp, verdict, modelId",
    });
  }
}

export const db = new AgentiXDb();

// ─── Helper: hash prompt for privacy ─────────────────────────────────────────

export async function hashText(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}
