import type { SandboxResult, SandboxLanguage } from "../tools/sandbox.ts";
import { FileLockManager } from "./FileLockManager.ts";

export interface SandboxContext {
  sandboxId: string;
  threadId: string;
  basePath: string;
  virtualPrefixes: ReadonlyArray<string>;
  bashEnabled: boolean;
}

export abstract class SandboxProvider {
  protected fileLocks = new FileLockManager();

  abstract acquire(threadId: string): Promise<SandboxContext>;
  abstract get(sandboxId: string): SandboxContext | undefined;
  abstract release(sandboxId: string): Promise<void>;

  abstract execute(
    sandboxId: string,
    code: string,
    language?: SandboxLanguage,
    timeoutMs?: number,
  ): Promise<SandboxResult>;

  abstract readFile(sandboxId: string, virtualPath: string): Promise<string>;
  abstract writeFile(sandboxId: string, virtualPath: string, content: string): Promise<void>;

  async withFileLock<T>(sandboxId: string, virtualPath: string, fn: () => Promise<T>): Promise<T> {
    return this.fileLocks.withLock(sandboxId, virtualPath, fn);
  }
}
