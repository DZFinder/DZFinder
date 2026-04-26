import type { GenerationConfig } from "@agentix/inference";

export const DEFAULT_GENERATION_CONFIG: GenerationConfig = {
  max_new_tokens: 2048,
  temperature: 0.7,
  top_p: 0.9,
  top_k: 50,
  repetition_penalty: 1.1,
  do_sample: true,
};

export const DEFAULT_MODEL_CONFIG = {
  modelId: "azure-gpt-4o",
  dtype: "cloud" as const,
  backend: "proxy" as const,
  maxContextTokens: 8192,
};
