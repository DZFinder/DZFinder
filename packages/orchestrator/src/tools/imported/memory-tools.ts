import type { AgentiXTool } from './types.ts';
import { MemoryManager } from '../../MemoryManager.ts';
import { searchKnowledgeBase } from '../rag.ts';

export const storeMemoryTool: AgentiXTool = {
  name: "memory/store",
  description: "Store information in persistent agent memory",
  inputSchema: {
    type: "object",
    properties: {
      topic: { type: "string", description: "Memory topic or key" },
      content: { type: "string", description: "Content to store" },
      namespace: { type: "string", description: "Optional namespace for organization" },
    },
    required: ["topic", "content"],
  },
  handler: async (input: unknown) => {
    const { topic, content, namespace } = input as { topic: string; content: string; namespace?: string };
    const key = namespace ? `${namespace}__${topic}` : topic;
    await MemoryManager.recordFact(key, content);
    return { stored: true, topic: key };
  },
  category: "memory", tags: ["memory", "store", "persist"], version: "1.0.0",
};

export const searchMemoryTool: AgentiXTool = {
  name: "memory/search",
  description: "Search agent memory and knowledge base for relevant information",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Search query" },
      namespace: { type: "string", description: "Optional namespace to scope the search" },
    },
    required: ["query"],
  },
  handler: async (input: unknown) => {
    const { query, namespace } = input as { query: string; namespace?: string };
    const [graphContext, kbResult] = await Promise.all([
      MemoryManager.getGraphContext(),
      searchKnowledgeBase(query, namespace ?? "User_manuels").catch(() => ""),
    ]);
    const combined = [
      graphContext ? `### Agent Memory\n${graphContext}` : "",
      kbResult ? `### Knowledge Base\n${kbResult}` : "",
    ].filter(Boolean).join("\n\n");
    return { results: combined || "No results found.", query };
  },
  category: "memory", tags: ["memory", "search", "recall"], version: "1.0.0",
};

export const listMemoryTool: AgentiXTool = {
  name: "memory/list",
  description: "List all memory topics stored by agents",
  inputSchema: {
    type: "object",
    properties: { namespace: { type: "string", description: "Optional namespace filter" } },
  },
  handler: async (input: unknown) => {
    const { namespace } = (input ?? {}) as { namespace?: string };
    const summary = await MemoryManager.getGraphContext();
    const topics = summary
      .split("\n")
      .filter(l => l.startsWith("--- Node:"))
      .map(l => l.replace("--- Node:", "").replace("---", "").trim())
      .filter(t => !namespace || t.startsWith(namespace));
    return { topics, count: topics.length };
  },
  category: "memory", tags: ["memory", "list"], version: "1.0.0",
};

export const memoryTools: AgentiXTool[] = [storeMemoryTool, searchMemoryTool, listMemoryTool];
export default memoryTools;
