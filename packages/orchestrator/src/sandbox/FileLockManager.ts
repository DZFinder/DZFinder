export class FileLockManager {
  private locks: Map<string, Promise<void>> = new Map();

  private lockKey(sandboxId: string, filePath: string): string {
    return `${sandboxId}::${filePath}`;
  }

  async withLock<T>(sandboxId: string, filePath: string, fn: () => Promise<T>): Promise<T> {
    const key = this.lockKey(sandboxId, filePath);
    const prev = this.locks.get(key) ?? Promise.resolve();
    let resolve!: () => void;
    const next = new Promise<void>((r) => { resolve = r; });
    this.locks.set(key, next);

    await prev;
    try {
      return await fn();
    } finally {
      resolve();
      if (this.locks.get(key) === next) {
        this.locks.delete(key);
      }
    }
  }
}
