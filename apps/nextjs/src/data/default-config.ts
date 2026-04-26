import type { GenerationConfig, ModelConfig } from "@agentix/inference";

export const DEFAULT_GENERATION_CONFIG: GenerationConfig = {
  max_new_tokens: 2048,
  temperature: 0.7,
  top_p: 0.9,
  top_k: 50,
  repetition_penalty: 1.1,
  do_sample: true,
};

export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  modelId: "onnx-community/Qwen3.5-0.8B-ONNX",
  dtype: "q4f16",
  backend: "webgpu",
  maxContextTokens: 8192,
};
