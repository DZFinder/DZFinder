import * as fs from "fs";
import * as path from "path";
import type { AuditBackend, AuditEntry } from "../types.ts";

export class JSONLBackend implements AuditBackend {
  private filePath: string;
  private stream: fs.WriteStream | null = null;

  constructor(filePath: string) {
    this.filePath = filePath;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    } catch {}
  }

  write(entry: AuditEntry): void {
    try {
      if (!this.stream) {
        this.stream = fs.createWriteStream(this.filePath, {
          flags: "a",
          encoding: "utf-8",
          mode: 0o600,
        });
      }
      const line = JSON.stringify(entry) + "\n";
      this.stream.write(line);
    } catch (err) {
      // MUST NOT throw
    }
  }

  flush(): void {
    // no-op for streaming
  }

  close(): void {
    if (this.stream) {
      try {
        this.stream.end();
      } catch {}
      this.stream = null;
    }
  }
}
