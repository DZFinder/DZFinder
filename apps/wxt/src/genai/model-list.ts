// Re-export the canonical model list from @agentix/inference
// so that WXT entry points can import from this local path without changing aliases
export { MODEL_LIST, DEFAULT_MODEL_ID, DEFAULT_DTYPE } from "@agentix/inference";
export type { ModelEntry } from "@agentix/inference";

export const IMAGE_GENERATION_COMMAND_PREFIX = "/image ";
