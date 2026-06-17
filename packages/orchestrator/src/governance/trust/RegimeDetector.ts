import type { RegimeChangeAlert } from "./types.ts";
import { TrustRegistry } from "./TrustRegistry.ts";

const RECENT_WINDOW_MS = 60 * 60 * 1000;
const BASELINE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const MIN_TOTAL_ACTIONS = 10;
const MIN_RECENT_ACTIONS = 5;
const MIN_BASELINE_ACTIONS = 5;
const EPS = 1e-10;

interface ActionRecord {
  type: string;
  timestamp: number;
}

export class RegimeDetector {
  private readonly _actions = new Map<string, ActionRecord[]>();
  private readonly _threshold: number;
  private readonly _maxActions = 10000;

  constructor(threshold = 0.5) {
    this._threshold = threshold;
  }

  recordAction(agentDid: string, actionType: string): void {
    const actions = this._actions.get(agentDid) ?? [];
    actions.push({ type: actionType, timestamp: Date.now() });
    if (actions.length > this._maxActions) {
      actions.shift();
    }
    this._actions.set(agentDid, actions);
  }

  detectRegimeChange(
    registry: TrustRegistry,
    agentDid: string,
  ): RegimeChangeAlert | null {
    const actions = this._actions.get(agentDid) ?? [];
    if (actions.length < MIN_TOTAL_ACTIONS) return null;

    const now = Date.now();
    const recent = actions.filter(
      (a) => now - a.timestamp <= RECENT_WINDOW_MS,
    );
    const baseline = actions.filter(
      (a) =>
        now - a.timestamp <= BASELINE_WINDOW_MS &&
        now - a.timestamp > RECENT_WINDOW_MS,
    );

    if (recent.length < MIN_RECENT_ACTIONS) return null;
    if (baseline.length < MIN_BASELINE_ACTIONS) return null;

    const recentDist = this._computeDistribution(recent);
    const baselineDist = this._computeDistribution(baseline);

    const allKeys = new Set([
      ...Object.keys(recentDist),
      ...Object.keys(baselineDist),
    ]);

    let klDivergence = 0;
    for (const key of allKeys) {
      const p = (recentDist[key] ?? 0) + EPS;
      const q = (baselineDist[key] ?? 0) + EPS;
      klDivergence += p * Math.log(p / q);
    }

    if (klDivergence > this._threshold) {
      return {
        agentDid,
        klDivergence,
        threshold: this._threshold,
        recentDistribution: recentDist,
        historicalDistribution: baselineDist,
        detectedAt: new Date().toISOString(),
      };
    }

    return null;
  }

  private _computeDistribution(
    actions: ActionRecord[],
  ): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const action of actions) {
      counts[action.type] = (counts[action.type] ?? 0) + 1;
    }
    const total = actions.length;
    const dist: Record<string, number> = {};
    for (const [key, count] of Object.entries(counts)) {
      dist[key] = count / total;
    }
    return dist;
  }
}
