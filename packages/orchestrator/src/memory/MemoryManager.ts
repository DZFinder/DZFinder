import type { InferenceProvider } from "@agentix/inference";
import { MemoryStorage } from "./MemoryStorage.ts";
import {
  type UnifiedMemory,
  type FactRecord,
  hashContent,
  createEmptyMemory,
} from "./MemoryStructure.ts";

export class MemoryManager {
  private storage: MemoryStorage;
  private rawFacts: Array<{ topic: string; content: string; timestamp: number }> = [];
  private dreamTimer: ReturnType<typeof setTimeout> | null = null;
  private provider: InferenceProvider | null = null;
  private dreamDebounceMs: number;
  private logEnabled: boolean;

  constructor(
    storage: MemoryStorage,
    dreamDebounceMs: number = 30_000,
    logEnabled: boolean = false,
  ) {
    this.storage = storage;
    this.dreamDebounceMs = dreamDebounceMs;
    this.logEnabled = logEnabled;
  }

  private log(message: string, data?: any): void {
    if (this.logEnabled) {
      console.log(`[MemoryManager] ${message}`, data ?? "");
    }
  }

  setLogging(enabled: boolean): void {
    this.logEnabled = enabled;
  }

  setProvider(provider: InferenceProvider): void {
    this.provider = provider;
  }

  getStorage(): MemoryStorage {
    return this.storage;
  }

  async recordFact(topic: string, content: string): Promise<void> {
    const hash = hashContent(content);
    const memory = await this.storage.load();
    const exists = memory.facts.some((f) => f.hash === hash);
    if (exists) return;

    this.rawFacts.push({ topic, content, timestamp: Date.now() });

    const fact: FactRecord = {
      content,
      source: topic,
      timestamp: Date.now(),
      accessCount: 0,
      hash,
    };
    await this.storage.update((m) => {
      m.facts.push(fact);
    });

    this.scheduleDream();
  }

  async autoDream(): Promise<void> {
    if (!this.provider) {
      this.log("AutoDream skipped: no provider set");
      return;
    }
    const factsToProcess = this.rawFacts.splice(0, this.rawFacts.length);
    if (factsToProcess.length === 0) {
      this.log("AutoDream skipped: no facts to process");
      return;
    }

    this.log("AutoDream starting", { factCount: factsToProcess.length });
    const startTime = Date.now();

    const memory = await this.storage.load();

    const rawKnowledge = factsToProcess
      .map((f) => `--- Raw Fact [${f.topic}] ---\n${f.content}`)
      .join("\n\n");

    const existingFacts = memory.facts
      .slice(-30)
      .map((f) => `[${f.source}] ${f.content}`)
      .join("\n");

    const prompt = `You are a memory consolidation engine. Analyze the raw facts below alongside the existing memory state, and output a JSON object with structured updates.

EXISTING MEMORY STATE:
- Work Context: ${memory.user.workContext || "(empty)"}
- Personal Context: ${memory.user.personalContext || "(empty)"}
- Top of Mind: ${memory.user.topOfMind || "(empty)"}
- Recent History: ${memory.history.recentMonths || "(empty)"}
- Earlier Context: ${memory.history.earlierContext || "(empty)"}

EXISTING FACTS:
${existingFacts || "(none)"}

NEW RAW FACTS TO ASSIMILATE:
${rawKnowledge}

Return a JSON object with only the fields that should be updated (omit unchanged fields):
{
  "user": { "workContext": "...", "personalContext": "...", "topOfMind": "..." },
  "history": { "recentMonths": "...", "earlierContext": "...", "longTermBackground": "..." },
  "facts": [{ "content": "consolidated fact", "source": "auto-dream", "hash": "..." }]
}

Rules:
- Consolidate overlapping facts into concise summaries
- Update user/history sections with new insights
- For facts array, only include NEW consolidated facts not already present
- Use hash based on fact content for dedup`;

    let synthesized = "";
    try {
      const req = {
        model: "claude-opus-4-5",
        messages: [{ role: "user" as const, content: prompt, id: "1", timestamp: Date.now() }],
        config: {
          temperature: 0,
          max_new_tokens: 4096,
          top_p: 1.0,
          top_k: 50,
          repetition_penalty: 1.1,
          do_sample: false,
        },
      };

      for await (const token of this.provider.generate(req as any)) {
        if (token.text) synthesized += token.text;
      }
    } catch (e) {
      console.warn("AutoDream: LLM generation failed.", e);
      return;
    }

    try {
      const match = synthesized.match(/\{[\s\S]*\}/);
      if (!match) return;
      const updates = JSON.parse(match[0]);

      await this.storage.update((m) => {
        if (updates.user) {
          if (updates.user.workContext) m.user.workContext = updates.user.workContext;
          if (updates.user.personalContext) m.user.personalContext = updates.user.personalContext;
          if (updates.user.topOfMind) m.user.topOfMind = updates.user.topOfMind;
        }
        if (updates.history) {
          if (updates.history.recentMonths) m.history.recentMonths = updates.history.recentMonths;
          if (updates.history.earlierContext) m.history.earlierContext = updates.history.earlierContext;
          if (updates.history.longTermBackground) m.history.longTermBackground = updates.history.longTermBackground;
        }
        if (Array.isArray(updates.facts)) {
          for (const fact of updates.facts) {
            const hash = fact.hash ?? hashContent(fact.content);
            const exists = m.facts.some((f) => f.hash === hash);
            if (!exists) {
              m.facts.push({
                content: fact.content,
                source: fact.source ?? "auto-dream",
                timestamp: Date.now(),
                accessCount: 0,
                hash,
              });
            }
          }
        }
      });
      
      const duration = Date.now() - startTime;
      this.log("AutoDream completed successfully", { 
        duration: `${duration}ms`,
        factsProcessed: factsToProcess.length 
      });
    } catch (e) {
      const duration = Date.now() - startTime;
      console.warn("AutoDream: Failed to parse consolidation output.", e);
      this.log("AutoDream failed to parse output", { duration: `${duration}ms`, error: e });
    }
  }

  /**
   * Schedule an AutoDream consolidation run.
   * Public method to allow triggering from middleware or other components.
   */
  scheduleDream(): void {
    if (this.dreamTimer) {
      clearTimeout(this.dreamTimer);
    }
    this.dreamTimer = setTimeout(() => {
      this.autoDream().catch(() => {});
      this.dreamTimer = null;
    }, this.dreamDebounceMs);
  }

  async formatMemoryForInjection(topK: number = 10): Promise<string> {
    const memory = await this.storage.load();
    const parts: string[] = [];

    if (memory.user.topOfMind) {
      parts.push(`## Top of Mind\n${memory.user.topOfMind}`);
    }
    if (memory.user.workContext) {
      parts.push(`## Work Context\n${memory.user.workContext}`);
    }
    if (memory.user.personalContext) {
      parts.push(`## Personal Context\n${memory.user.personalContext}`);
    }

    const topFacts = memory.facts
      .sort((a, b) => b.accessCount - a.accessCount || b.timestamp - a.timestamp)
      .slice(0, topK);

    if (topFacts.length > 0) {
      parts.push(`## Key Facts\n${topFacts.map((f) => `- [${f.source}] ${f.content}`).join("\n")}`);
      for (const f of topFacts) {
        f.accessCount++;
      }
      await this.storage.save(memory);
    }

    if (memory.history.recentMonths) {
      parts.push(`## Recent History\n${memory.history.recentMonths}`);
    }

    if (memory.sessions.current) {
      const s = memory.sessions.current;
      const sessionParts: string[] = [];
      if (s.activeAgent) sessionParts.push(`Active agent: ${s.activeAgent}`);
      if (s.currentPhase) sessionParts.push(`Phase: ${s.currentPhase}`);
      if (s.activeTasks.length > 0) sessionParts.push(`Active tasks: ${s.activeTasks.join(", ")}`);
      if (s.openQuestions.length > 0) sessionParts.push(`Open questions: ${s.openQuestions.join("; ")}`);
      if (sessionParts.length > 0) {
        parts.push(`## Session Context\n${sessionParts.join("; ")}`);
      }
    }

    return parts.join("\n\n");
  }

  async getFacts(): Promise<FactRecord[]> {
    const memory = await this.storage.load();
    return memory.facts;
  }

  async getFactTopics(): Promise<string[]> {
    const memory = await this.storage.load();
    const topics = new Set(memory.facts.map((f) => f.source));
    return Array.from(topics);
  }

  async searchFacts(query: string): Promise<string> {
    const memory = await this.storage.load();
    const lower = query.toLowerCase();
    const matching = memory.facts.filter(
      (f) => f.content.toLowerCase().includes(lower) || f.source.toLowerCase().includes(lower),
    );
    if (matching.length === 0) return "";
    return matching.map((f) => `[${f.source}] ${f.content}`).join("\n");
  }

  static createInitialSession(sessionId: string) {
    return {
      sessionId,
      completedTasks: [] as string[],
      activeTasks: [] as string[],
      pendingTasks: [] as string[],
      decisions: [] as Array<{ decision: string; rationale: string; timestamp: number }>,
      openQuestions: [] as string[],
      artifacts: [] as Array<{ path: string; description: string; timestamp: number }>,
      lastUpdated: Date.now(),
    };
  }

  dispose(): void {
    if (this.dreamTimer) {
      clearTimeout(this.dreamTimer);
      this.dreamTimer = null;
    }
  }
}
