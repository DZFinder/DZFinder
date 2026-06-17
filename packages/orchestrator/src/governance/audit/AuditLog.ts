import type { AuditEntry } from "./types.ts";
import { AuditLogger } from "./AuditLogger.ts";
import { EventProcessor } from "./EventProcessor.ts";

export class AuditLog {
  private logger: AuditLogger;
  private processor: EventProcessor;

  constructor(logger: AuditLogger, processor: EventProcessor) {
    this.logger = logger;
    this.processor = processor;
  }

  log(fields: Omit<AuditEntry, "entryId" | "timestamp" | "entryHash">): AuditEntry {
    const entry = this.logger.log(fields);
    this.processor.emit(entry);
    return entry;
  }

  query(filters: {
    agentDid?: string;
    eventType?: string;
    since?: string;
    until?: string;
  }): AuditEntry[] {
    const chain = this.logger.getChain();
    let entries = chain.getEntries();

    if (filters.agentDid) {
      entries = entries.filter((e) => e.agentDid === filters.agentDid);
    }
    if (filters.eventType) {
      entries = entries.filter((e) => e.eventType === filters.eventType);
    }
    if (filters.since) {
      const since = new Date(filters.since).getTime();
      entries = entries.filter(
        (e) => new Date(e.timestamp).getTime() >= since,
      );
    }
    if (filters.until) {
      const until = new Date(filters.until).getTime();
      entries = entries.filter(
        (e) => new Date(e.timestamp).getTime() <= until,
      );
    }

    return entries;
  }

  verify(): { valid: boolean; error?: string } {
    return this.logger.verifyIntegrity();
  }

  getProof(
    entryId: string,
  ): Array<{ hash: string; position: "left" | "right" }> | null {
    return this.logger.getProof(entryId);
  }

  shutdown(): void {
    this.processor.shutdown();
    this.logger.flush();
  }
}
