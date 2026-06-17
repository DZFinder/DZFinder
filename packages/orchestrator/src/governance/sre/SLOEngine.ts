import type { SLO } from "./types.ts";

interface WindowEntry {
  timestamp: number;
  success: boolean;
}

export class SLOEngine {
  private readonly _slos = new Map<string, SLO>();
  private readonly _windows = new Map<string, WindowEntry[]>();

  addSLO(slo: Omit<SLO, "currentPerformance" | "budgetRemaining" | "status">): void {
    const entry: SLO = {
      ...slo,
      currentPerformance: 1,
      budgetRemaining: slo.errorBudget,
      status: "healthy",
    };
    this._slos.set(slo.name, entry);
    this._windows.set(slo.name, []);
  }

  recordSuccess(sloName: string): void {
    this._record(sloName, true);
  }

  recordFailure(sloName: string): void {
    this._record(sloName, false);
  }

  getStatus(sloName: string): SLO | undefined {
    const slo = this._slos.get(sloName);
    if (!slo) return undefined;
    this._recalculate(sloName);
    return { ...slo };
  }

  getAllSLOs(): SLO[] {
    for (const name of this._slos.keys()) {
      this._recalculate(name);
    }
    return Array.from(this._slos.values()).map((s) => ({ ...s }));
  }

  private _record(sloName: string, success: boolean): void {
    const window = this._windows.get(sloName);
    if (!window) return;
    window.push({ timestamp: Date.now(), success });
  }

  private _recalculate(sloName: string): void {
    const slo = this._slos.get(sloName);
    const window = this._windows.get(sloName);
    if (!slo || !window) return;

    const cutoff = Date.now() - slo.windowMs;
    while (window.length > 0 && window[0]!.timestamp < cutoff) {
      window.shift();
    }

    if (window.length === 0) {
      slo.currentPerformance = 1;
      slo.budgetRemaining = slo.errorBudget;
      slo.status = "healthy";
      return;
    }

    const successes = window.filter((e) => e.success).length;
    slo.currentPerformance = successes / window.length;
    slo.budgetRemaining = slo.errorBudget - (1 - slo.currentPerformance);

    if (slo.budgetRemaining <= 0) {
      slo.status = "exhausted";
    } else if (slo.currentPerformance < slo.target) {
      slo.status = "at_risk";
    } else {
      slo.status = "healthy";
    }
  }
}
