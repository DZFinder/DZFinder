import fs from "fs/promises";
import path from "path";
import { createHash } from "crypto";
import type { SessionState, UnifiedMemory } from "./MemoryStructure.ts";
import { createEmptyMemory } from "./MemoryStructure.ts";

export interface DeltaEntry {
  step: number;
  timestamp: number;
  changes: Partial<SessionState>;
  parentHash?: string;
  deltaHash?: string;
}

export interface SnapshotEntry {
  step: number;
  timestamp: number;
  state: SessionState;
}

export interface DeltaPersistenceConfig {
  baseDir: string;
  snapshotInterval: number;
  maxDeltasPerSnapshot: number;
}

const DEFAULT_CONFIG: DeltaPersistenceConfig = {
  baseDir: path.join(process.cwd(), ".agentix", "state"),
  snapshotInterval: 50,
  maxDeltasPerSnapshot: 100,
};

export class DeltaStatePersistence {
  private config: DeltaPersistenceConfig;
  private _lastSnapshot: SessionState | null = null;
  private _pendingDeltas: DeltaEntry[] = [];
  private _stepCounter = 0;
  private _flushTimer: ReturnType<typeof setTimeout> | null = null;
  private _flushDebounceMs = 2000;
  private _dirty = false;
  private _initialized = false;

  constructor(config?: Partial<DeltaPersistenceConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async initialize(): Promise<void> {
    if (this._initialized) return;
    await fs.mkdir(this.config.baseDir, { recursive: true });
    this._lastSnapshot = await this.loadLatestSnapshot();
    if (this._lastSnapshot) {
      const deltas = await this.loadDeltasSinceSnapshot(this._lastSnapshot);
      this._lastSnapshot = this.applyDeltas(this._lastSnapshot, deltas);
    } else {
      const deltas = await this.loadDeltaFile("pending-deltas.json");
      if (deltas.length > 0) {
        this._lastSnapshot = MemoryManager_createInitialSession("default");
        this._lastSnapshot = this.applyDeltas(this._lastSnapshot, deltas);
      }
    }
    this._initialized = true;
  }

  async recordChange(step: number, change: Partial<SessionState>): Promise<void> {
    if (!this._initialized) await this.initialize();

    const parentHash = this._pendingDeltas.length > 0
      ? this._pendingDeltas[this._pendingDeltas.length - 1]!.deltaHash ?? "0".repeat(64)
      : "0".repeat(64);

    const delta: DeltaEntry = {
      step,
      timestamp: Date.now(),
      changes: change,
      parentHash,
      deltaHash: "",
    };

    delta.deltaHash = createHash("sha256")
      .update(JSON.stringify({ step, timestamp: delta.timestamp, changes: change, parentHash }))
      .digest("hex");

    this._pendingDeltas.push(delta);
    this._stepCounter = step;
    this._dirty = true;

    if (step > 0 && step % this.config.snapshotInterval === 0) {
      await this.takeSnapshot();
    } else {
      this.scheduleFlush();
    }
  }

  async takeSnapshot(): Promise<void> {
    if (!this._lastSnapshot && this._pendingDeltas.length === 0) return;

    await this.flushDeltas();

    const currentState = this._lastSnapshot ?? MemoryManager_createInitialSession("default");
    const snapshot: SnapshotEntry = {
      step: this._stepCounter,
      timestamp: Date.now(),
      state: currentState,
    };

    const snapshotPath = this.getSnapshotPath(this._stepCounter);
    await fs.writeFile(snapshotPath, JSON.stringify(snapshot, null, 2), "utf-8");

    await this.pruneOldDeltas();
    this._dirty = false;
  }

  async getCurrentState(): Promise<SessionState | null> {
    if (!this._initialized) await this.initialize();

    if (this._pendingDeltas.length === 0) {
      return this._lastSnapshot;
    }

    if (!this._lastSnapshot) {
      this._lastSnapshot = MemoryManager_createInitialSession("default");
    }

    return this.applyDeltas(this._lastSnapshot, this._pendingDeltas);
  }

  async restoreState(step?: number): Promise<SessionState | null> {
    await this.initialize();

    if (step !== undefined) {
      return this.restoreToStep(step);
    }

    return this._lastSnapshot;
  }

  private async restoreToStep(targetStep: number): Promise<SessionState | null> {
    const snapshots = await this.listSnapshots();
    let bestSnapshot: SnapshotEntry | null = null;

    for (const sp of snapshots) {
      try {
        const raw = await fs.readFile(sp, "utf-8");
        const entry = JSON.parse(raw) as SnapshotEntry;
        if (entry.step <= targetStep) {
          if (!bestSnapshot || entry.step > bestSnapshot.step) {
            bestSnapshot = entry;
          }
        }
      } catch {
        continue;
      }
    }

    if (!bestSnapshot) {
      const deltas = await this.loadDeltaFile("pending-deltas.json");
      if (deltas.length > 0) {
        const base = MemoryManager_createInitialSession("default");
        const relevantDeltas = deltas.filter((d) => d.step <= targetStep);
        return this.applyDeltas(base, relevantDeltas);
      }
      return null;
    }

    const deltas = await this.loadDeltasForSnapshot(bestSnapshot.step);
    const relevantDeltas = deltas.filter((d) => d.step <= targetStep);
    return this.applyDeltas(bestSnapshot.state, relevantDeltas);
  }

  private applyDeltas(base: SessionState, deltas: DeltaEntry[]): SessionState {
    let state = { ...base };

    for (const delta of deltas) {
      const c = delta.changes;
      if (c.currentPhase !== undefined) state.currentPhase = c.currentPhase;
      if (c.phase !== undefined) state.phase = c.phase;
      if (c.activeAgent !== undefined) state.activeAgent = c.activeAgent;
      if (c.completedTasks !== undefined) {
        state.completedTasks = [...state.completedTasks, ...c.completedTasks];
      }
      if (c.activeTasks !== undefined) {
        state.activeTasks = c.activeTasks;
      }
      if (c.pendingTasks !== undefined) {
        state.pendingTasks = c.pendingTasks;
      }
      if (c.decisions !== undefined) {
        state.decisions = [...state.decisions, ...c.decisions];
      }
      if (c.openQuestions !== undefined) {
        state.openQuestions = c.openQuestions;
      }
      if (c.artifacts !== undefined) {
        state.artifacts = [...state.artifacts, ...c.artifacts];
      }
      state.lastUpdated = delta.timestamp;
    }

    return state;
  }

  private async loadLatestSnapshot(): Promise<SessionState | null> {
    const snapshots = await this.listSnapshots();
    if (snapshots.length === 0) return null;

    const sorted = snapshots.sort((a, b) => {
      const stepA = this.extractStepFromPath(a);
      const stepB = this.extractStepFromPath(b);
      return stepB - stepA;
    });

    for (const sp of sorted) {
      try {
        const raw = await fs.readFile(sp, "utf-8");
        const entry = JSON.parse(raw) as SnapshotEntry;
        return entry.state;
      } catch {
        continue;
      }
    }

    return null;
  }

  private async loadDeltasSinceSnapshot(snapshot: SessionState): Promise<DeltaEntry[]> {
    return this.loadDeltaFile("pending-deltas.json");
  }

  private async loadDeltasForSnapshot(snapshotStep: number): Promise<DeltaEntry[]> {
    const deltaFile = path.join(this.config.baseDir, `deltas-${snapshotStep}.json`);
    try {
      const raw = await fs.readFile(deltaFile, "utf-8");
      return JSON.parse(raw) as DeltaEntry[];
    } catch {
      return [];
    }
  }

  private async loadDeltaFile(filename: string): Promise<DeltaEntry[]> {
    const filePath = path.join(this.config.baseDir, filename);
    try {
      const raw = await fs.readFile(filePath, "utf-8");
      return JSON.parse(raw) as DeltaEntry[];
    } catch {
      return [];
    }
  }

  private async flushDeltas(): Promise<void> {
    if (this._pendingDeltas.length === 0) return;

    const snapshotStep = this._lastSnapshot
      ? this.extractStepFromLatestSnapshot()
      : 0;
    const deltaFile = path.join(
      this.config.baseDir,
      snapshotStep > 0 ? `deltas-${snapshotStep}.json` : "pending-deltas.json",
    );

    let existing: DeltaEntry[] = [];
    try {
      const raw = await fs.readFile(deltaFile, "utf-8");
      existing = JSON.parse(raw) as DeltaEntry[];
    } catch {
      // File doesn't exist yet
    }

    const combined = [...existing, ...this._pendingDeltas];

    if (combined.length > this.config.maxDeltasPerSnapshot) {
      const trimmed = combined.slice(-this.config.maxDeltasPerSnapshot);
      await fs.writeFile(deltaFile, JSON.stringify(trimmed, null, 2), "utf-8");
    } else {
      await fs.writeFile(deltaFile, JSON.stringify(combined, null, 2), "utf-8");
    }

    if (this._lastSnapshot) {
      this._lastSnapshot = this.applyDeltas(this._lastSnapshot, this._pendingDeltas);
    } else {
      this._lastSnapshot = MemoryManager_createInitialSession("default");
      this._lastSnapshot = this.applyDeltas(this._lastSnapshot, this._pendingDeltas);
    }

    this._pendingDeltas = [];
  }

  private async pruneOldDeltas(): Promise<void> {
    const snapshots = await this.listSnapshots();
    if (snapshots.length <= 1) return;

    const sorted = snapshots.sort((a, b) => {
      const stepA = this.extractStepFromPath(a);
      const stepB = this.extractStepFromPath(b);
      return stepB - stepA;
    });

    for (let i = 1; i < sorted.length; i++) {
      const step = this.extractStepFromPath(sorted[i]!);
      const deltaFile = path.join(this.config.baseDir, `deltas-${step}.json`);
      try {
        await fs.unlink(deltaFile);
      } catch {
        // Already deleted
      }
      try {
        await fs.unlink(sorted[i]!);
      } catch {
        // Already deleted
      }
    }
  }

  private async listSnapshots(): Promise<string[]> {
    try {
      const files = await fs.readdir(this.config.baseDir);
      return files
        .filter((f) => f.startsWith("snapshot-") && f.endsWith(".json"))
        .map((f) => path.join(this.config.baseDir, f));
    } catch {
      return [];
    }
  }

  private getSnapshotPath(step: number): string {
    return path.join(this.config.baseDir, `snapshot-${String(step).padStart(6, "0")}.json`);
  }

  private extractStepFromPath(filePath: string): number {
    const basename = path.basename(filePath);
    const match = basename.match(/snapshot-(\d+)\.json/);
    return match ? parseInt(match[1]!, 10) : 0;
  }

  private extractStepFromLatestSnapshot(): number {
    const state = this._lastSnapshot;
    if (!state) return 0;
    const snapshots = this._pendingDeltas;
    if (snapshots.length === 0) return 0;
    return snapshots[snapshots.length - 1]!.step;
  }

  private scheduleFlush(): void {
    if (this._flushTimer) return;
    this._flushTimer = setTimeout(() => {
      this.flushDeltas().catch(() => {});
      this._flushTimer = null;
    }, this._flushDebounceMs);
  }

  async forceFlush(): Promise<void> {
    if (this._flushTimer) {
      clearTimeout(this._flushTimer);
      this._flushTimer = null;
    }
    await this.flushDeltas();
  }

  verifyChain(): { valid: boolean; error?: string } {
    const deltas = this._pendingDeltas;
    if (deltas.length === 0) return { valid: true };

    for (let i = 0; i < deltas.length; i++) {
      const delta = deltas[i]!;
      if (!delta.deltaHash || !delta.parentHash) continue;

      const expectedHash = createHash("sha256")
        .update(JSON.stringify({ step: delta.step, timestamp: delta.timestamp, changes: delta.changes, parentHash: delta.parentHash }))
        .digest("hex");

      if (delta.deltaHash !== expectedHash) {
        return { valid: false, error: `Hash mismatch at step ${delta.step}` };
      }

      if (i === 0) {
        if (delta.parentHash !== "0".repeat(64)) {
          return { valid: false, error: `First delta has non-zero parent hash` };
        }
      } else {
        const prev = deltas[i - 1]!;
        if (delta.parentHash !== (prev.deltaHash ?? "0".repeat(64))) {
          return { valid: false, error: `Parent hash mismatch at step ${delta.step}` };
        }
      }
    }

    return { valid: true };
  }

  async dispose(): Promise<void> {
    await this.forceFlush();
  }

  get stepCounter(): number {
    return this._stepCounter;
  }

  get pendingDeltaCount(): number {
    return this._pendingDeltas.length;
  }

  get isDirty(): boolean {
    return this._dirty;
  }
}

function MemoryManager_createInitialSession(sessionId: string): SessionState {
  return {
    sessionId,
    currentPhase: undefined,
    phase: undefined,
    activeAgent: undefined,
    completedTasks: [],
    activeTasks: [],
    pendingTasks: [],
    decisions: [],
    openQuestions: [],
    artifacts: [],
    lastUpdated: Date.now(),
  };
}
