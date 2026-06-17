import * as fs from "fs/promises";
import * as path from "path";
import type { ThreadState, Checkpoint, NodeName } from "./types.ts";

const DEFAULT_CHECKPOINT_DIR = path.join(process.cwd(), ".agentix", "checkpoints");

export class CheckpointManager {
  private baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = baseDir ?? DEFAULT_CHECKPOINT_DIR;
  }

  private threadDir(threadId: string): string {
    return path.join(this.baseDir, threadId);
  }

  private checkpointPath(threadId: string, nodeName: string, iteration: number): string {
    return path.join(this.threadDir(threadId), `${String(iteration).padStart(4, "0")}-${nodeName}.json`);
  }

  async save(state: ThreadState, nodeName: NodeName): Promise<Checkpoint> {
    const dir = this.threadDir(state.threadData.threadId);
    await fs.mkdir(dir, { recursive: true });

    const checkpoint: Checkpoint = {
      threadId: state.threadData.threadId,
      nodeName,
      iteration: state.threadData.iteration,
      timestamp: Date.now(),
      state: this.serializeState(state),
    };

    const filePath = this.checkpointPath(
      state.threadData.threadId,
      nodeName,
      state.threadData.iteration,
    );
    await fs.writeFile(filePath, JSON.stringify(checkpoint, null, 2), "utf-8");

    return checkpoint;
  }

  async loadLatest(threadId: string): Promise<Checkpoint | null> {
    const dir = this.threadDir(threadId);
    try {
      const files = await fs.readdir(dir);
      const jsonFiles = files
        .filter((f) => f.endsWith(".json"))
        .sort();

      if (jsonFiles.length === 0) return null;

      const latest = jsonFiles[jsonFiles.length - 1]!;
      const content = await fs.readFile(path.join(dir, latest), "utf-8");
      return this.deserializeCheckpoint(content);
    } catch {
      return null;
    }
  }

  async loadAtNode(threadId: string, nodeName: string): Promise<Checkpoint | null> {
    const dir = this.threadDir(threadId);
    try {
      const files = await fs.readdir(dir);
      const match = files
        .filter((f) => f.endsWith(`-${nodeName}.json`))
        .sort();

      if (match.length === 0) return null;

      const latest = match[match.length - 1]!;
      const content = await fs.readFile(path.join(dir, latest), "utf-8");
      return this.deserializeCheckpoint(content);
    } catch {
      return null;
    }
  }

  async loadAll(threadId: string): Promise<Checkpoint[]> {
    const dir = this.threadDir(threadId);
    try {
      const files = await fs.readdir(dir);
      const jsonFiles = files.filter((f) => f.endsWith(".json")).sort();

      const checkpoints: Checkpoint[] = [];
      for (const f of jsonFiles) {
        const content = await fs.readFile(path.join(dir, f), "utf-8");
        checkpoints.push(this.deserializeCheckpoint(content));
      }
      return checkpoints;
    } catch {
      return [];
    }
  }

  async deleteAll(threadId: string): Promise<void> {
    const dir = this.threadDir(threadId);
    try {
      await fs.rm(dir, { recursive: true, force: true });
    } catch {}
  }

  private serializeState(state: ThreadState): ThreadState {
    return {
      ...state,
      tools: null,
    };
  }

  private deserializeCheckpoint(raw: string): Checkpoint {
    const parsed = JSON.parse(raw);
    return {
      ...parsed,
      state: {
        ...parsed.state,
        tools: null,
        continuity: parsed.state.continuity ?? null,
      },
    };
  }
}
