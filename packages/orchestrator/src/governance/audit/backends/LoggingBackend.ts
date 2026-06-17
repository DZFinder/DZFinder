import type { AuditBackend, AuditEntry } from "../types.ts";

export class LoggingBackend implements AuditBackend {
  private loggerName: string;

  constructor(loggerName?: string) {
    this.loggerName = loggerName ?? "agentix.audit";
  }

  write(entry: AuditEntry): void {
    console.info(
      `[${this.loggerName}] ${entry.eventType} ${entry.agentDid} ${entry.action} ${entry.decision}`,
    );
  }

  flush(): void {
    // no-op
  }
}
