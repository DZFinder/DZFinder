import type { MemoryManager } from "./MemoryManager.ts";
import type { InteractionRecord } from "./MemoryStructure.ts";

export interface SessionSearchResult {
  score: number;
  matches: SearchMatch[];
}

export interface SearchMatch {
  field: string;
  snippet: string;
  position: number;
}

export class SessionSearch {
  private memoryManager: MemoryManager;

  constructor(memoryManager: MemoryManager) {
    this.memoryManager = memoryManager;
  }

  async search(query: string, options?: { limit?: number }): Promise<SessionSearchResult[]> {
    const limit = options?.limit ?? 20;
    const normalizedQuery = query.toLowerCase().trim();
    if (!normalizedQuery) return [];

    const memory = await this.memoryManager.getStorage().load();
    const interactions = memory.sessions.interactions;
    const matches = this.searchInteractions(interactions, normalizedQuery);

    if (matches.length === 0) return [];

    return [{
      score: matches.length,
      matches: matches.slice(0, limit),
    }];
  }

  async searchInteractionsByQuery(query: string): Promise<SearchMatch[]> {
    const normalizedQuery = query.toLowerCase().trim();
    if (!normalizedQuery) return [];

    const memory = await this.memoryManager.getStorage().load();
    return this.searchInteractions(memory.sessions.interactions, normalizedQuery);
  }

  private searchInteractions(interactions: InteractionRecord[], query: string): SearchMatch[] {
    const matches: SearchMatch[] = [];

    for (const interaction of interactions) {
      matches.push(...this.findMatches("inputSummary", interaction.inputSummary, query));
      matches.push(...this.findMatches("outputSummary", interaction.outputSummary, query));
      if (interaction.toolsUsed) {
        matches.push(...this.findMatches("toolsUsed", interaction.toolsUsed.join(" "), query));
      }
      if (interaction.skillsApplied) {
        matches.push(...this.findMatches("skillsApplied", interaction.skillsApplied.join(" "), query));
      }
    }

    return matches;
  }

  private findMatches(field: string, text: string, query: string): SearchMatch[] {
    const lowerText = text.toLowerCase();
    const matches: SearchMatch[] = [];
    let pos = 0;

    while ((pos = lowerText.indexOf(query, pos)) !== -1) {
      const start = Math.max(0, pos - 40);
      const end = Math.min(text.length, pos + query.length + 40);
      const snippet = (start > 0 ? "..." : "") + text.slice(start, end) + (end < text.length ? "..." : "");
      matches.push({ field, snippet, position: pos });
      pos += 1;
    }

    return matches;
  }
}
