import type { AgentiXTool } from './imported/types.ts';
import { getGlobalMemoryManager } from './imported/memory-access.ts';

export const memorizeTool: AgentiXTool = {
  name: "memorize",
  description: "Record a persistent fact, preference, or architectural rule to long-term memory. It will be consolidated via the background Auto-Dream processor.",
  inputSchema: {
    type: "object",
    properties: {
      topic: { type: "string", description: "A brief topic label (e.g. 'auth_rules', 'user_preference')" },
      fact: { type: "string", description: "The detailed fact to remember" },
    },
    required: ["topic", "fact"],
  },
  handler: async (input: unknown) => {
    const { topic, fact } = input as { topic: string; fact: string };
    const mm = getGlobalMemoryManager();
    await mm.recordFact(topic, fact);
    return { success: true, message: "Memory saved successfully. It will be assimilated in the next Dream cycle." };
  },
  toolCategory: "built-in",
  category: "memory",
  tags: ["memory", "persist", "record"],
  version: "1.0.0",
};
