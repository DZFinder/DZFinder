import type { AgentiXTool } from './imported/types.ts';
import { searchKnowledgeBase } from './rag.ts';

export const searchKnowledgeBaseTool: AgentiXTool = {
  name: "search_knowledge_base",
  description: "Search the local knowledge base markdown/text files for a specific query across configured folders.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "The term or concept to search for" },
      folder: { type: "string", description: "Folder/domain in data/Knowledge_base", enum: ["User_manuels", "Requirements_TVS", "Requirements_cell", "Maccor", "Test_case_cells"], default: "User_manuels" },
    },
    required: ["query"],
  },
  handler: async (input: unknown) => {
    const { query, folder } = input as { query: string; folder?: string };
    const result = await searchKnowledgeBase(query, folder ?? "User_manuels");
    return { result, query, folder: folder ?? "User_manuels" };
  },
  toolCategory: "built-in",
  category: "search",
  tags: ["search", "knowledge-base", "rag"],
  version: "1.0.0",
};
