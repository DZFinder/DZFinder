import type { AuditBackend, AuditEntry } from "../types.ts";

export class MemoryBackend implements AuditBackend {
  entries: AuditEntry[] = [];

  write(entry: AuditEntry): void {
    this.entries.push(entry);
  }

  flush(): void {
    // no-op
  }
}
