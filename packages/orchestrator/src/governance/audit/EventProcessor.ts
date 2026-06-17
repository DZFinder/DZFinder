import type { AuditEntry, SinkExportResult } from "./types.ts";

interface CircuitBreaker {
  failures: number;
  lastFailureTime: number;
  state: "closed" | "open" | "half-open";
}

interface EventProcessorConfig {
  maxQueueSize: number;
  scheduleDelayMs: number;
  maxBatchSize: number;
  exportTimeoutMs: number;
}

const DEFAULT_CONFIG: EventProcessorConfig = {
  maxQueueSize: 1024,
  scheduleDelayMs: 2000,
  maxBatchSize: 100,
  exportTimeoutMs: 10000,
};

const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_RESET_MS = 60000;

export class EventProcessor {
  private queue: AuditEntry[] = [];
  private config: EventProcessorConfig;
  private circuitBreaker: CircuitBreaker = {
    failures: 0,
    lastFailureTime: 0,
    state: "closed",
  };
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private sinks: Array<{
    emit(events: AuditEntry[]): SinkExportResult;
  }> = [];

  constructor(config?: Partial<EventProcessorConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  addSink(sink: { emit(events: AuditEntry[]): SinkExportResult }): void {
    this.sinks.push(sink);
  }

  start(): void {
    if (this.intervalHandle) return;
    this.intervalHandle = setInterval(
      () => this.drain(),
      this.config.scheduleDelayMs,
    );
  }

  emit(entry: AuditEntry): void {
    if (this.queue.length >= this.config.maxQueueSize) {
      this.queue.shift();
    }
    this.queue.push(entry);
  }

  private drain(): void {
    if (this.queue.length === 0) return;
    if (this.circuitBreaker.state === "open") {
      if (
        Date.now() - this.circuitBreaker.lastFailureTime >
        CIRCUIT_BREAKER_RESET_MS
      ) {
        this.circuitBreaker.state = "half-open";
      } else {
        return;
      }
    }

    const batch = this.queue.splice(0, this.config.maxBatchSize);

    for (const sink of this.sinks) {
      try {
        const result = sink.emit(batch);
        if (result === 1) {
          this.recordFailure();
        } else {
          this.recordSuccess();
        }
      } catch {
        this.recordFailure();
      }
    }
  }

  private recordFailure(): void {
    this.circuitBreaker.failures++;
    this.circuitBreaker.lastFailureTime = Date.now();
    if (this.circuitBreaker.failures >= CIRCUIT_BREAKER_THRESHOLD) {
      this.circuitBreaker.state = "open";
    }
  }

  private recordSuccess(): void {
    this.circuitBreaker.failures = 0;
    this.circuitBreaker.state = "closed";
  }

  shutdown(timeoutMs?: number): boolean {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    return this.forceFlush(timeoutMs);
  }

  forceFlush(timeoutMs?: number): boolean {
    this.drain();
    return this.queue.length === 0;
  }
}
