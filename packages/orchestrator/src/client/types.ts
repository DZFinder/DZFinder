import type { GenerationConfig, ChatMessage, Token } from "@agentix/inference";
import type { SkillDomain, SkillDefinition, SkillMetadata } from "../types.ts";

export interface ClientConfig {
  provider: import("@agentix/inference").InferenceProvider;
  skillsRoot?: string;
  rulesRoot?: string;
  features?: Partial<import("../middleware/index.ts").RuntimeFeatures>;
  mcpServers?: import("../mcp/types.ts").MCPServerConfig[];
  generationConfig?: Partial<GenerationConfig>;
  threadStoreDir?: string;
}

export interface ChatResponse {
  text: string;
  threadId: string;
  agentId: string | null;
  steps: StepEvent[];
  usage?: UsageStats;
}

export interface StepEvent {
  index: number;
  label: string;
  agentId: string;
  event: "start" | "done";
}

export interface UsageStats {
  inputTokens: number;
  outputTokens: number;
  elapsedMs: number;
}

export interface StreamEvent {
  type: "text" | "step" | "done" | "error";
  text?: string;
  step?: StepEvent;
  error?: string;
}

export interface Model {
  id: string;
  displayName: string;
  family: string;
  task: string;
  supportsVision: boolean;
  supportsAudio: boolean;
  supportsReasoning: boolean;
  pricing?: { inputPerMTok: number; outputPerMTok: number };
  co2gPerMTok?: number;
}

export interface Skill {
  name: string;
  domain: SkillDomain;
  description: string;
  subdomain: string;
  tags: string[];
  origin: "agentix" | "community";
  enabled: boolean;
}

export interface UploadResult {
  uploaded: boolean;
  filename: string;
  size: number;
  sha256: string;
}

export interface ThreadInfo {
  id: string;
  createdAt?: string;
  size?: number;
}

export const DEFAULT_GENERATION_CONFIG: GenerationConfig = {
  max_new_tokens: 4096,
  temperature: 0.7,
  top_p: 0.9,
  top_k: 50,
  repetition_penalty: 1.1,
  do_sample: true,
};

export function validateChatResponse(data: unknown): data is ChatResponse {
  if (typeof data !== "object" || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.text === "string" &&
    typeof obj.threadId === "string" &&
    (obj.agentId === null || typeof obj.agentId === "string") &&
    Array.isArray(obj.steps)
  );
}

export function validateModel(data: unknown): data is Model {
  if (typeof data !== "object" || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.displayName === "string" &&
    typeof obj.family === "string" &&
    typeof obj.task === "string"
  );
}

export function validateSkill(data: unknown): data is Skill {
  if (typeof data !== "object" || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.name === "string" &&
    typeof obj.domain === "string" &&
    typeof obj.description === "string"
  );
}

export function validateUploadResult(data: unknown): data is UploadResult {
  if (typeof data !== "object" || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.uploaded === "boolean" &&
    typeof obj.filename === "string" &&
    typeof obj.size === "number" &&
    typeof obj.sha256 === "string"
  );
}
