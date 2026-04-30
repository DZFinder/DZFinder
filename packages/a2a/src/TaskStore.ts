import type { Task, TaskState } from "./types.ts";

interface StoredTask {
  task: Task;
  abortController: AbortController;
}

/**
 * In-memory store for A2A tasks.
 * Keyed by task ID. Each entry holds the latest task snapshot and an
 * AbortController so in-flight tasks can be canceled.
 */
export class TaskStore {
  private readonly tasks = new Map<string, StoredTask>();

  create(task: Task): AbortController {
    const abortController = new AbortController();
    this.tasks.set(task.id, { task, abortController });
    return abortController;
  }

  get(id: string): Task | undefined {
    return this.tasks.get(id)?.task;
  }

  update(id: string, patch: Partial<Task>): Task | undefined {
    const entry = this.tasks.get(id);
    if (!entry) return undefined;
    const updated: Task = { ...entry.task, ...patch };
    entry.task = updated;
    return updated;
  }

  updateState(id: string, state: TaskState): Task | undefined {
    return this.update(id, {
      status: {
        ...this.tasks.get(id)!.task.status,
        state,
        timestamp: new Date().toISOString(),
      },
    });
  }

  cancel(id: string): boolean {
    const entry = this.tasks.get(id);
    if (!entry) return false;
    entry.abortController.abort();
    this.updateState(id, "canceled");
    return true;
  }

  getAbortSignal(id: string): AbortSignal | undefined {
    return this.tasks.get(id)?.abortController.signal;
  }

  /** Remove tasks older than maxAgeMs to prevent unbounded memory growth */
  evictOlderThan(maxAgeMs: number): void {
    const cutoff = Date.now() - maxAgeMs;
    for (const [id, { task }] of this.tasks) {
      const ts = new Date(task.status.timestamp).getTime();
      const isTerminal =
        task.status.state === "completed" ||
        task.status.state === "failed" ||
        task.status.state === "canceled";
      if (isTerminal && ts < cutoff) {
        this.tasks.delete(id);
      }
    }
  }
}
