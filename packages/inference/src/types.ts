/// <reference types="@webgpu/types" />
// ─── Backend & Model Types ────────────────────────────────────────────────────

export type ModelBackend = "webgpu" | "wasm" | "proxy";

export type ModelTask =
  | "llm"
  | "vision"
  | "speech-to-text"
  | "text-to-speech"
  | "image-generation"
  | "segmentation"
  | "reasoning";

export type QuantDtype = "q4" | "q4f16" | "q8" | "fp16" | "fp32" | "cloud";

export interface QuantVariant {
  dtype: QuantDtype;
  sizeGB: number;
  recommended?: boolean;
}

export interface ModelEntry {
  id: string;
  displayName: string;
  family: "llama" | "phi" | "qwen" | "smollm" | "deepseek" | "janus" | "whisper" | "sam" | "oute" | "proxy";
  task: ModelTask;
  variants: QuantVariant[];
  minVramMB: number;
  supportsVision: boolean;
  supportsAudio: boolean;
  supportsReasoning: boolean;
  supportsImageGeneration: boolean;
  huggingFaceRepo: string;
  /** References a .env key for proxy models */
  proxyEndpointKey?: string;
  autoModel?: "causal-lm" | "image-text-to-text" | "multimodality";
}

// ─── Configuration ────────────────────────────────────────────────────────────

export interface ModelConfig {
  modelId: string;
  dtype: QuantDtype;
  backend: ModelBackend;
  maxContextTokens?: number;
  device?: "webgpu" | "wasm" | "cpu";
}

export interface GenerationConfig {
  max_new_tokens: number;
  temperature: number;
  top_p: number;
  top_k: number;
  repetition_penalty: number;
  do_sample: boolean;
}

// ─── I/O Types ────────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  role: "system" | "user" | "assistant";
  content: string;
  /** base64 data URL for inline images */
  image?: string;
  /** Audio blob reference for STT */
  audioBlob?: AudioInput;
  /** Parsed document content */
  documentText?: string;
  timestamp: number;
}

export interface ImageInput {
  /** base64 data URL or blob URL */
  url: string;
  mimeType: string;
}

export interface AudioInput {
  audio: Float32Array;
  audioLength: number;
}

export interface ParsedDocument {
  text: string;
  metadata: {
    fileName: string;
    mimeType: string;
    pageCount?: number;
    author?: string;
    title?: string;
  };
  pages?: Array<{ pageNumber: number; text: string }>;
  images?: Array<{ pageNumber: number; dataUrl: string }>;
}

// ─── Streaming Output ─────────────────────────────────────────────────────────

export interface Token {
  text: string;
  isFinal: boolean;
  tps?: number;
  firstTokenLatencyMs?: number;
  /** Emitted when generation state changes (e.g. "thinking" → "answering") */
  state?: "thinking" | "answering";
}

// ─── Provider Interface ───────────────────────────────────────────────────────

export interface GenerateRequest {
  messages: ChatMessage[];
  images?: ImageInput[];
  audio?: AudioInput;
  document?: ParsedDocument;
  config: GenerationConfig;
  signal?: AbortSignal;
}

export interface ProviderMetrics {
  tps: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  modelId: string;
  elapsedMs: number;
  loadTimeMs: number;
  backend: ModelBackend;
  dtype: string;
  vramUsedMB?: number;
}

export interface InferenceProvider {
  readonly id: string;
  readonly backend: ModelBackend;
  load(config: ModelConfig, onProgress?: (data: ProgressEvent) => void): Promise<void>;
  unload(): Promise<void>;
  generate(request: GenerateRequest): AsyncGenerator<Token, void, unknown>;
  abort(): void;
  isLoaded(): boolean;
  getMetrics(): ProviderMetrics;
}

export interface ProgressEvent {
  status: "downloading" | "loading" | "ready" | "error";
  name?: string;
  loaded?: number;
  total?: number;
  progress?: number;
  message?: string;
}

// ─── Hardware Capabilities ────────────────────────────────────────────────────

export interface HardwareCapabilities {
  backend: ModelBackend;
  dtype: QuantDtype;
  adapterInfo?: GPUAdapterInfo;
  supportsF16: boolean;
}
