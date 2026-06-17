import type { FlightRecord } from "./types.ts";

const MAX_ENTRIES = 10_000;

export class FlightRecorder {
  private entries: FlightRecord[] = [];

  record(entry: FlightRecord): void {
    if (this.entries.length >= MAX_ENTRIES) {
      this.entries.shift();
    }
    this.entries.push(entry);
  }

  export(): FlightRecord[] {
    return [...this.entries];
  }

  clear(): void {
    this.entries = [];
  }

  get size(): number {
    return this.entries.length;
  }
}
