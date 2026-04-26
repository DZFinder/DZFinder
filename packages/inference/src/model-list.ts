import type { ModelEntry } from "./types";

/** Approximate retail cost in USD per 1 000 000 tokens. */
export const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "azure-gpt-4o":          { input: 2.50,  output: 10.00 },
  "llama-33-70b":          { input: 0.50,  output: 0.75  },
  "deepseek-r1-70b":       { input: 0.55,  output: 2.19  },
  "phi-4-17b":             { input: 0.07,  output: 0.14  },
  "qwen3-32b":             { input: 0.30,  output: 0.90  },
  "qwen3-30b-a3b":         { input: 0.15,  output: 0.60  },
  "qwen25-coder-32b":      { input: 0.20,  output: 0.60  },
  "gemma-3-27b-it":        { input: 0.10,  output: 0.30  },
  "claude-opus-4-5":       { input: 15.00, output: 75.00 },
  "claude-sonnet-4-5":     { input: 3.00,  output: 15.00 },
  "claude-haiku-4-5":      { input: 0.80,  output: 4.00  },
};

/** Estimate USD cost given token counts and model id. */
export function estimateCost(modelId: string, inputTokens: number, outputTokens: number): number | null {
  const p = MODEL_PRICING[modelId];
  if (!p) return null;
  return (inputTokens / 1_000_000) * p.input + (outputTokens / 1_000_000) * p.output;
}

/**
 * Approximate CO₂ emissions in grams per 1 000 000 tokens.
 * Based on published energy-per-token estimates for each model tier,
 * a datacenter PUE of ~1.2, and a global-average grid intensity of ~0.4 kg CO₂/kWh.
 * Values are intentionally approximate — prefix with "~" when displaying.
 */
export const MODEL_CO2_G_PER_M_TOKENS: Record<string, number> = {
  "phi-4-17b":             180,   // ~17B, very efficient
  "claude-haiku-4-5":      220,   // small/fast Claude
  "gemma-3-27b-it":        350,   // 27B dense
  "qwen3-30b-a3b":         280,   // 30B MoE — sparse activation
  "qwen3-32b":             380,   // 32B dense
  "qwen25-coder-32b":      380,
  "llama-33-70b":          650,   // 70B dense
  "deepseek-r1-70b":       650,
  "azure-gpt-4o":          900,   // GPT-4o tier
  "claude-sonnet-4-5":     700,
  "claude-opus-4-5":       1200,  // largest / most capable
};

/**
 * Estimate CO₂ in grams for a call.
 * Returns null when the model is unknown.
 */
export function estimateCO2g(modelId: string, totalTokens: number): number | null {
  const gPerMillion = MODEL_CO2_G_PER_M_TOKENS[modelId];
  if (gPerMillion == null) return null;
  return (totalTokens / 1_000_000) * gPerMillion;
}

export const MODEL_LIST: ModelEntry[] = [
  {
    id: "azure-gpt-4o",
    displayName: "Azure GPT-4o",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: true,
    supportsAudio: true,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "llama-33-70b",
    displayName: "Llama 3.3 70B",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "deepseek-r1-70b",
    displayName: "DeepSeek R1 70B",
    family: "proxy",
    task: "reasoning",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: true,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "claude-opus-4-5",
    displayName: "Claude Opus 4.5",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: true,
    supportsAudio: false,
    supportsReasoning: true,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "claude-sonnet-4-5",
    displayName: "Claude Sonnet 4.5",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: true,
    supportsAudio: false,
    supportsReasoning: true,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "claude-haiku-4-5",
    displayName: "Claude Haiku 4.5",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: true,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "gemma-3-27b-it",
    displayName: "Gemma 3 27B",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: true,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "phi-4-17b",
    displayName: "Phi 4 17B",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "qwen3-32b",
    displayName: "Qwen3 32B",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "qwen3-30b-a3b",
    displayName: "Qwen3 30B A3B",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "instructor-xl",
    displayName: "Instructor XL",
    family: "proxy",
    task: "segmentation",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "qwen25-coder-32b",
    displayName: "Qwen2.5 Coder 32B",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "azure-text-embedding-3-large",
    displayName: "Azure Text Embedding 3 Large",
    family: "proxy",
    task: "segmentation",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "bge-m3",
    displayName: "BGE M3",
    family: "proxy",
    task: "segmentation",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "azure-embedding-model-test",
    displayName: "Azure Embedding Model Test",
    family: "proxy",
    task: "segmentation",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "gemma-3-27b-it",
    displayName: "Gemma 3 27B IT",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "claude-sonnet-4-5",
    displayName: "Claude Sonnet 4.5",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: true,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "claude-opus-4-5",
    displayName: "Claude Opus 4.5",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: true,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
  {
    id: "claude-haiku-4-5",
    displayName: "Claude Haiku 4.5",
    family: "proxy",
    task: "llm",
    variants: [{ dtype: "cloud", sizeGB: 0 }],
    minVramMB: 0,
    supportsVision: false,
    supportsAudio: false,
    supportsReasoning: false,
    supportsImageGeneration: false,
    huggingFaceRepo: "",
  },
];

export const DEFAULT_MODEL_ID = "azure-gpt-4o";
export const DEFAULT_DTYPE = "cloud" as const;
