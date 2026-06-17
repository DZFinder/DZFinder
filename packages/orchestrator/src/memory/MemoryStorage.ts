import fs from "fs/promises";
import path from "path";
import {
  type UnifiedMemory,
  type SessionState,
  type PatternRecord,
  type InteractionRecord,
  type DecisionRecord,
  type TaskRecord,
  type AgentRecord,
  createEmptyMemory,
  hashContent,
} from "./MemoryStructure.ts";

const DEFAULT_BASE_DIR = path.join(process.cwd(), ".agentix", "memory");

export class MemoryStorage {
  private filePath: string;
  private _cache: UnifiedMemory | null = null;
  private _dirty = false;
  private _saveTimer: ReturnType<typeof setTimeout> | null = null;
  private _saveDebounceMs: number;

  constructor(
    userId: string = "default",
    agentName: string = "default",
    baseDir?: string,
    saveDebounceMs: number = 1000,
  ) {
    const dir = baseDir ?? DEFAULT_BASE_DIR;
    this.filePath = path.join(dir, userId, agentName, "memory.json");
    this._saveDebounceMs = saveDebounceMs;
  }

  async load(): Promise<UnifiedMemory> {
    if (this._cache) return this._cache;
    try {
      const raw = await fs.readFile(this.filePath, "utf-8");
      this._cache = JSON.parse(raw) as UnifiedMemory;
    } catch {
      this._cache = createEmptyMemory();
    }
    return this._cache;
  }

  async save(memory?: UnifiedMemory): Promise<void> {
    if (memory) this._cache = memory;
    if (!this._cache) return;
    this._dirty = true;
    this.scheduleFlush();
  }

  async reload(): Promise<UnifiedMemory> {
    this._cache = null;
    return this.load();
  }

  private scheduleFlush(): void {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this.flush().catch(() => {});
      this._saveTimer = null;
    }, this._saveDebounceMs);
  }

  private async flush(): Promise<void> {
    if (!this._dirty || !this._cache) return;
    this._dirty = false;
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, JSON.stringify(this._cache, null, 2), "utf-8");
  }

  async forceSave(): Promise<void> {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    await this.flush();
  }

  async update(fn: (m: UnifiedMemory) => void): Promise<UnifiedMemory> {
    const memory = await this.load();
    fn(memory);
    await this.save(memory);
    return memory;
  }

  async getSessionState(): Promise<SessionState | null> {
    const m = await this.load();
    return m.sessions.current;
  }

  async setSessionState(session: SessionState): Promise<void> {
    await this.update((m) => {
      m.sessions.current = session;
    });
  }

  async recordInteraction(record: InteractionRecord): Promise<void> {
    await this.update((m) => {
      m.sessions.interactions.push(record);
      if (m.sessions.interactions.length > 500) {
        m.sessions.interactions = m.sessions.interactions.slice(-300);
      }
    });
  }

  async recordDecision(decision: DecisionRecord): Promise<void> {
    await this.update((m) => {
      m.sessions.decisions.push(decision);
      if (m.sessions.decisions.length > 200) {
        m.sessions.decisions = m.sessions.decisions.slice(-100);
      }
    });
  }

  async recordPattern(pattern: Omit<PatternRecord, "id">): Promise<void> {
    await this.update((m) => {
      const hash = hashContent(pattern.pattern);
      const existing = m.patterns.find((p) => hashContent(p.pattern) === hash);
      if (existing) {
        existing.frequency += pattern.frequency;
        existing.lastSeen = pattern.lastSeen;
      } else {
        const id = `pattern-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        m.patterns.push({ id, ...pattern });
      }
      if (m.patterns.length > 200) {
        m.patterns.sort((a, b) => b.frequency - a.frequency);
        m.patterns = m.patterns.slice(0, 200);
      }
    });
  }

  getFrequentPatterns(category?: PatternRecord["category"], limit = 20): PatternRecord[] {
    if (!this._cache) return [];
    let patterns = [...this._cache.patterns];
    if (category) patterns = patterns.filter((p) => p.category === category);
    return patterns.sort((a, b) => b.frequency - a.frequency).slice(0, limit);
  }

  searchPatterns(query: string): PatternRecord[] {
    if (!this._cache) return [];
    const lower = query.toLowerCase();
    return this._cache.patterns.filter(
      (p) => p.pattern.toLowerCase().includes(lower) || p.context?.toLowerCase().includes(lower),
    );
  }

  async getTaskState(): Promise<{ tasks: Record<string, TaskRecord>; agents: Record<string, AgentRecord> }> {
    const m = await this.load();
    return m.state;
  }

  async setTaskState(state: { tasks: Record<string, TaskRecord>; agents: Record<string, AgentRecord> }): Promise<void> {
    await this.update((m) => {
      m.state = state;
    });
  }

  getContextSummary(): string {
    if (!this._cache) return "";
    const m = this._cache;
    const lines: string[] = ["## Memory Context"];

    if (m.user.topOfMind) lines.push(`\nTop of mind: ${m.user.topOfMind}`);
    if (m.user.workContext) lines.push(`Work context: ${m.user.workContext}`);

    const recentPatterns = this.getFrequentPatterns(undefined, 5);
    if (recentPatterns.length > 0) {
      lines.push("\n### Frequent Patterns");
      for (const p of recentPatterns) {
        lines.push(`- [${p.category}] ${p.pattern} (seen ${p.frequency}x)`);
      }
    }

    const recentInteractions = m.sessions.interactions.slice(-5);
    if (recentInteractions.length > 0) {
      lines.push(`\n### Recent Interactions (${recentInteractions.length})`);
      for (const i of recentInteractions) {
        lines.push(`- [${i.agentId}] ${i.intent}: ${i.inputSummary.slice(0, 80)}`);
      }
    }

    return lines.join("\n");
  }

  dispose(): void {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    this.flush().catch(() => {});
  }
}
