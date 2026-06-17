import * as fs from "fs/promises";
import * as path from "path";
import type { ThreadMetadata, ThreadState, ThreadStatus } from "./types.ts";

const DEFAULT_STORE_DIR = path.join(process.cwd(), ".agentix", "threads");

export class ThreadStore {
  private baseDir: string;
  private cache: Map<string, ThreadMetadata> = new Map();

  constructor(baseDir?: string) {
    this.baseDir = baseDir ?? DEFAULT_STORE_DIR;
  }

  private indexPath(): string {
    return path.join(this.baseDir, "index.json");
  }

  async init(): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true });
    await this.loadIndex();
  }

  private async loadIndex(): Promise<void> {
    try {
      const raw = await fs.readFile(this.indexPath(), "utf-8");
      const entries: ThreadMetadata[] = JSON.parse(raw);
      this.cache.clear();
      for (const e of entries) this.cache.set(e.threadId, e);
    } catch {
      this.cache.clear();
    }
  }

  private async saveIndex(): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const entries = Array.from(this.cache.values());
    await fs.writeFile(this.indexPath(), JSON.stringify(entries, null, 2), "utf-8");
  }

  async create(threadId: string, sessionId: string, label?: string): Promise<ThreadMetadata> {
    const meta: ThreadMetadata = {
      threadId,
      sessionId,
      status: "idle",
      currentNode: "__start__",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      lastCheckpointAt: null,
      messageCount: 0,
      label,
    };
    this.cache.set(threadId, meta);
    await this.saveIndex();
    return meta;
  }

  async get(threadId: string): Promise<ThreadMetadata | null> {
    return this.cache.get(threadId) ?? null;
  }

  async list(options?: { status?: ThreadStatus; limit?: number }): Promise<ThreadMetadata[]> {
    let entries = Array.from(this.cache.values());
    if (options?.status) {
      entries = entries.filter((e) => e.status === options.status);
    }
    entries.sort((a, b) => b.updatedAt - a.updatedAt);
    if (options?.limit) {
      entries = entries.slice(0, options.limit);
    }
    return entries;
  }

  async update(threadId: string, update: Partial<ThreadMetadata>): Promise<ThreadMetadata | null> {
    const existing = this.cache.get(threadId);
    if (!existing) return null;
    const updated: ThreadMetadata = { ...existing, ...update, updatedAt: Date.now() };
    this.cache.set(threadId, updated);
    await this.saveIndex();
    return updated;
  }

  async updateFromState(state: ThreadState): Promise<void> {
    const { threadData } = state;
    const existing = this.cache.get(threadData.threadId);
    const update: Partial<ThreadMetadata> = {
      status: threadData.status,
      currentNode: threadData.currentNode,
      messageCount: state.messages.length,
      lastCheckpointAt: Date.now(),
    };
    if (existing) {
      await this.update(threadData.threadId, update);
    } else {
      await this.create(threadData.threadId, threadData.sessionId);
      await this.update(threadData.threadId, update);
    }
  }

  async delete(threadId: string): Promise<boolean> {
    if (!this.cache.has(threadId)) return false;
    this.cache.delete(threadId);
    await this.saveIndex();
    return true;
  }

  async getResumable(): Promise<ThreadMetadata[]> {
    return this.list({ status: "interrupted" });
  }
}
