import type {
  TrustScore,
  TrustSignal,
  RewardDimension,
  TrustTier,
} from "./types.ts";
import { TIER_THRESHOLDS, DIMENSION_WEIGHTS } from "./types.ts";
import { TrustRegistry } from "./TrustRegistry.ts";

const EMA_ALPHA = 0.1;
const DECAY_RATE = 2.0;
const DECAY_FLOOR = 100;

export class TrustScorer {
  private readonly _registry: TrustRegistry;
  private readonly _history = new Map<string, TrustScore[]>();
  private readonly _maxHistory = 100;

  constructor(registry?: TrustRegistry) {
    this._registry = registry ?? new TrustRegistry(500, DECAY_RATE);
  }

  get registry(): TrustRegistry {
    return this._registry;
  }

  recordSignal(agentDid: string, signal: TrustSignal): TrustScore {
    const current = this._registry.get(agentDid);
    const dimension = signal.dimension;
    const currentDimValue = current.dimensions[dimension];

    const newDimValue =
      currentDimValue * (1 - EMA_ALPHA) +
      signal.value * 100 * EMA_ALPHA * signal.weight;

    const dimensions = {
      ...current.dimensions,
      [dimension]: Math.max(0, Math.min(1000, newDimValue)),
    };

    let totalScore = 0;
    for (const dim of Object.keys(DIMENSION_WEIGHTS) as RewardDimension[]) {
      totalScore += dimensions[dim] * DIMENSION_WEIGHTS[dim];
    }
    totalScore = Math.max(0, Math.min(1000, Math.round(totalScore)));

    const tier = this._tierFromScore(totalScore, current.trustCeiling);

    const score: TrustScore = {
      agentDid,
      totalScore,
      tier,
      dimensions,
      calculatedAt: new Date().toISOString(),
      trustCeiling: current.trustCeiling,
    };

    this._registry.update(agentDid, score);
    this._appendHistory(agentDid, score);
    return score;
  }

  getScore(agentDid: string): TrustScore {
    return this._registry.get(agentDid);
  }

  applyDecay(agentDid: string): TrustScore {
    return this._registry.applyDecay(agentDid);
  }

  getHistory(agentDid: string): TrustScore[] {
    return this._history.get(agentDid) ?? [];
  }

  private _appendHistory(agentDid: string, score: TrustScore): void {
    const history = this._history.get(agentDid) ?? [];
    history.push(score);
    if (history.length > this._maxHistory) {
      history.shift();
    }
    this._history.set(agentDid, history);
  }

  private _tierFromScore(score: number, ceiling: number): TrustTier {
    const effective = Math.min(score, ceiling);
    const tiers: TrustTier[] = [
      "verified_partner",
      "trusted",
      "standard",
      "probationary",
      "untrusted",
    ];
    for (const tier of tiers) {
      if (effective >= TIER_THRESHOLDS[tier]) return tier;
    }
    return "untrusted";
  }
}
