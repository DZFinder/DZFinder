import type { Executor } from "../Executor.ts";
import type { PipelineResult } from "../types.ts";

export interface RunHandle {
  runId: string;
  executor: Executor;
  promise: Promise<PipelineResult>;
  abortController: AbortController;
}

export class RunManager {
  private executors: Map<string, RunHandle> = new Map();
  private branchLocks: Map<string, Promise<void>> = new Map();
  private subscribers: Map<string, Set<(event: PipelineEvent) => void>> = new Map();

  register(handle: RunHandle): void {
    this.executors.set(handle.runId, handle);
    handle.promise.finally(() => {
      this.executors.delete(handle.runId);
    });
  }

  get(runId: string): RunHandle | undefined {
    return this.executors.get(runId);
  }

  getExecutor(runId: string): Executor | undefined {
    return this.executors.get(runId)?.executor;
  }

  cancel(runId: string): boolean {
    const handle = this.executors.get(runId);
    if (!handle) return false;
    handle.executor.cancel();
    handle.abortController.abort();
    return true;
  }

  async acquireBranchLock(repoId: string, branch: string): Promise<() => void> {
    const key = `${repoId}/${branch}`;
    while (this.branchLocks.has(key)) {
      await this.branchLocks.get(key);
    }
    let release: () => void;
    const lock = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.branchLocks.set(key, lock);
    return () => {
      this.branchLocks.delete(key);
      release!();
    };
  }

  cancelActiveRunsForBranch(repoId: string, branch: string, reason: string): number {
    let cancelled = 0;
    for (const [runId, handle] of this.executors) {
      const lockKey = `${repoId}/${branch}`;
      if (this.branchLocks.has(lockKey)) {
        handle.executor.cancel();
        handle.abortController.abort();
        cancelled++;
      }
    }
    return cancelled;
  }

  getActiveRuns(): string[] {
    return Array.from(this.executors.keys());
  }

  subscribe(runId: string, callback: (event: PipelineEvent) => void): () => void {
    if (!this.subscribers.has(runId)) {
      this.subscribers.set(runId, new Set());
    }
    this.subscribers.get(runId)!.add(callback);
    return () => {
      this.subscribers.get(runId)?.delete(callback);
      if (this.subscribers.get(runId)?.size === 0) {
        this.subscribers.delete(runId);
      }
    };
  }

  emit(event: PipelineEvent): void {
    const subs = this.subscribers.get(event.runId);
    if (subs) {
      for (const cb of subs) {
        try { cb(event); } catch {}
      }
    }
  }
}

export type PipelineEvent =
  | { type: "step_start"; runId: string; stepName: string }
  | { type: "step_status"; runId: string; stepName: string; status: string }
  | { type: "step_complete"; runId: string; stepName: string; outcome: { exitCode: number; findingsCount: number }; durationMs: number }
  | { type: "awaiting_approval"; runId: string; stepName: string; findings: unknown[] }
  | { type: "fix_applied"; runId: string; stepName: string; fixSummary: string }
  | { type: "run_complete"; runId: string; result: PipelineResult }
  | { type: "run_failed"; runId: string; reason: string };
