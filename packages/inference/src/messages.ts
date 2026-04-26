import type { GenerateRequest, ModelConfig, ProgressEvent, ProviderMetrics } from "./types";

// ─── Service Worker → UI Messages ─────────────────────────────────────────────

export type UIMessage =
  | { type: "TOKEN"; text: string; state?: string; requestId: string }
  | {
      type: "GENERATION_END";
      metrics: ProviderMetrics;
      requestId: string;
      cleanedOutput: string;
    }
  | { type: "MODEL_LOADED"; modelId: string; loadTimeMs: number }
  | { type: "MODEL_PROGRESS"; event: ProgressEvent }
  | { type: "MODEL_ERROR"; error: string }
  | { type: "IMAGE_UPDATE"; data: ImageUpdateData }
  | { type: "CONTEXT_WARN"; message: string }
  | { type: "STATUS"; status: string; data?: unknown }
  | {
      type: "CONTEXT_INJECT";
      action: "rewrite" | "summarize" | "explain" | "ask";
      text: string;
      url: string;
      pageTitle: string;
    }
  // ── Download events (SW → sidepanel) ──────────────────────────────────────
  | {
      type: "DOWNLOAD_PROGRESS";
      key: string;
      loaded: number;
      total: number;
      fraction: number;
      currentFile: string;
    }
  | { type: "DOWNLOAD_COMPLETE"; key: string; repoId: string }
  | { type: "DOWNLOAD_ERROR"; key: string; error: string }
  | { type: "DELETE_COMPLETE"; key: string; repoId: string }
  // ── Page context (content script → side panel, or SW → side panel) ─────────
  | { type: "PAGE_CONTENT"; text: string; title: string; url: string }
  | { type: "ELEMENT_PICKED"; text: string; tagName: string; url: string }
  | { type: "CONTEXT_SELECTION"; text: string };

export interface ImageUpdateData {
  uint8Array?: Uint8Array;
  width?: number;
  height?: number;
  channels?: number;
  progress?: number;
  total?: number;
}

// ─── UI → Service Worker Messages ─────────────────────────────────────────────

export type SWMessage =
  | { type: "LOAD_MODEL"; payload: ModelConfig }
  | { type: "UNLOAD_MODEL" }
  | { type: "GENERATE"; payload: GenerateRequest; requestId: string }
  | { type: "ABORT"; requestId: string }
  | { type: "GET_STATUS" }
  | { type: "GET_METRICS" }
  | { type: "FEEDBACK_SUBMIT"; payload: FeedbackPayload }
  // ── Download commands (sidepanel → SW) ────────────────────────────────────
  | {
      type: "DOWNLOAD_MODEL";
      payload: { key: string; modelId: string; dtype: string; huggingFaceRepo: string };
    }
  | { type: "CANCEL_DOWNLOAD"; key: string }
  | { type: "DELETE_MODEL"; payload: { key: string; repoId: string } }
  | { type: "GET_CACHED_MODELS" }
  // ── Page context commands (side panel → SW → content script) ─────────────
  | { type: "GET_PAGE_CONTENT" }
  | { type: "PICK_ELEMENT_ACTIVATE" }
  | { type: "PICK_ELEMENT_DEACTIVATE" }
  | { type: "SET_PAGE_CONTEXT_ENABLED"; enabled: boolean };

export interface FeedbackPayload {
  messageId: string;
  verdict: "validate" | "reject";
  comment?: string;
}
