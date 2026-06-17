import type { MemoryManager } from "./MemoryManager.ts";

/**
 * DreamScheduler manages automatic memory consolidation (AutoDream) with debounced scheduling.
 * It prevents rapid-fire consolidation during active conversations by waiting for a quiet period.
 */
export class DreamScheduler {
  private debounceTimer: NodeJS.Timeout | null = null;
  private debounceMs: number;
  private logEnabled: boolean;

  /**
   * @param debounceMs - Time to wait after last fact before running AutoDream (default: 30000ms = 30 seconds)
   * @param logEnabled - Enable logging for debugging (default: false)
   */
  constructor(debounceMs: number = 30_000, logEnabled: boolean = false) {
    this.debounceMs = debounceMs;
    this.logEnabled = logEnabled;
  }

  private log(message: string, data?: any): void {
    if (this.logEnabled) {
      console.log(`[DreamScheduler] ${message}`, data ?? "");
    }
  }

  /**
   * Schedule an AutoDream consolidation run.
   * If called multiple times within the debounce window, only the last call will execute.
   * 
   * @param memoryManager - The MemoryManager instance to run autoDream on
   * @param facts - Array of raw facts to consolidate
   */
  schedule(memoryManager: MemoryManager, facts: Array<{ topic: string; content: string; timestamp: number }>): void {
    // Clear any existing timer
    if (this.debounceTimer) {
      this.log("Clearing existing dream timer (conversation still active)");
      clearTimeout(this.debounceTimer);
    }

    // Don't schedule if there are no facts
    if (facts.length === 0) {
      this.log("No facts to consolidate, skipping AutoDream");
      return;
    }

    this.log(`Scheduling AutoDream in ${this.debounceMs}ms`, { factCount: facts.length });

    // Schedule new consolidation
    this.debounceTimer = setTimeout(async () => {
      this.log("AutoDream starting", { factCount: facts.length });
      const startTime = Date.now();

      try {
        await memoryManager.autoDream();
        const duration = Date.now() - startTime;
        this.log("AutoDream completed successfully", { 
          duration: `${duration}ms`,
          factsProcessed: facts.length 
        });

        // Save memory after consolidation completes
        await memoryManager.getStorage().save();
        this.log("Memory saved after AutoDream");
      } catch (error: any) {
        this.log("AutoDream failed", { error: error.message });
      } finally {
        this.debounceTimer = null;
      }
    }, this.debounceMs);
  }

  /**
   * Cancel any pending AutoDream execution
   */
  cancel(): void {
    if (this.debounceTimer) {
      this.log("Cancelling pending AutoDream");
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }

  /**
   * Check if AutoDream is currently scheduled
   */
  isPending(): boolean {
    return this.debounceTimer !== null;
  }

  /**
   * Enable or disable logging
   */
  setLogging(enabled: boolean): void {
    this.logEnabled = enabled;
  }

  /**
   * Update the debounce interval
   */
  setDebounceMs(ms: number): void {
    this.debounceMs = ms;
    this.log(`Debounce interval updated to ${ms}ms`);
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.cancel();
  }
}
