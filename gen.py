import json

data = [
  {"id": "azure-gpt-4o", "object": "model"},
  {"id": "azure-gpt-4o-mini", "object": "model"},
  {"id": "azure-gpt-4", "object": "model"},
  {"id": "azure-gpt-4-32k", "object": "model"},
  {"id": "azure-gpt-35-turbo", "object": "model"},
  {"id": "azure-gpt-35-turbo-16k", "object": "model"},
  {"id": "azure-dall-e-3", "object": "model"},
  {"id": "azure-text-embedding-3-small", "object": "model"},
  {"id": "azure-text-embedding-3-large", "object": "model"},
  {"id": "azure-whisper", "object": "model"},
  {"id": "azure-tts-hd", "object": "model"},
  {"id": "llama-33-70b", "object": "model"},
  {"id": "llama-31-70b", "object": "model"},
  {"id": "llama-32-11b-vision", "object": "model"},
  {"id": "lama-32-90b-vision", "object": "model"},
  {"id": "deepseek-r1-70b", "object": "model"},
  {"id": "deepseek-r1-8b", "object": "model"},
  {"id": "deepseek-r1-32b", "object": "model"},
  {"id": "deepseek-v3-base", "object": "model"},
  {"id": "qwen-25-72b", "object": "model"},
  {"id": "qwen-25-vl-72b", "object": "model"},
  {"id": "pixtral-large-2411", "object": "model"},
  {"id": "mistral-large-2411", "object": "model"},
  {"id": "grok-2", "object": "model"},
  {"id": "grok-2-vision", "object": "model"},
  {"id": "grok-beta", "object": "model"},
  {"id": "gemini-1-5-pro", "object": "model"},
  {"id": "gemini-1-5-flash", "object": "model"},
  {"id": "gemini-1-5-flash-8b", "object": "model"},
  {"id": "claude-sonnet-3-5", "object": "model"},
  {"id": "claude-haiku-3-5", "object": "model"},
  {"id": "claude-sonnet-4-5", "object": "model"}
]

out = 'import type { ModelEntry } from "./types";\n\n'
out += 'export const MODEL_LIST: ModelEntry[] = [\n'
for d in data:
    id_str = d["id"]
    task = "llm"
    supports_vision = "vision" in id_str or "4o" in id_str or "sonnet" in id_str or "pixtral" in id_str or "vl" in id_str or "gemini-1-5" in id_str or "gpt-4" in id_str
    supports_audio = "whisper" in id_str or "tts" in id_str or "gemini-1-5" in id_str or "gpt-4o" in id_str
    if "embedding" in id_str: task = "segmentation"
    if "dall-e" in id_str: task = "image-generation"
    if "whisper" in id_str: task = "speech-to-text"
    if "tts" in id_str: task = "text-to-speech"
    if "r1" in id_str: task = "reasoning"

    supports_reasoning = task == "reasoning"
    supports_img_gen = task == "image-generation"
    
    out += f'''  {{
    id: "{id_str}",
    displayName: "{id_str.replace("-", " ").title()}",
    family: "proxy",
    task: "{task}",
    variants: [{{ dtype: "cloud", sizeGB: 0 }}],
    minVramMB: 0,
    supportsVision: {str(supports_vision).lower()},
    supportsAudio: {str(supports_audio).lower()},
    supportsReasoning: {str(supports_reasoning).lower()},
    supportsImageGeneration: {str(supports_img_gen).lower()},
    huggingFaceRepo: "",
  }},
'''
out += '];\n\n'
out += 'export const DEFAULT_MODEL_ID = "azure-gpt-4o";\n'
out += 'export const DEFAULT_DTYPE = "cloud" as const;\n'

with open("packages/inference/src/model-list.ts", "w", encoding="utf-8") as f:
    f.write(out)