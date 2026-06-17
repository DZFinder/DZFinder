import type { TrustScore, RewardDimension } from "./types.ts";
import { TIER_THRESHOLDS, DIMENSION_WEIGHTS } from "./types.ts";
import type { TrustTier } from "./types.ts";

interface RegistryEntry {
  score: TrustScore;
  lastPositiveAt: number;
  interactions: Map<string, number>;
}

export class TrustRegistry {
  private readonly _entries = new Map<string, RegistryEntry>();
  private readonly _defaultScore: number;
  private readonly _decayRate: number;

  constructor(defaultScore = 500, decayRate = 2.0) {
    this._defaultScore = defaultScore;
    this._decayRate = decayRate;
  }

  update(agentDid: string, score: TrustScore): void {
    const existing = this._entries.get(agentDid);
    if (existing) {
      existing.score = score;
      const now = Date.now();
      let hasPositive = false;
      for (const val of Object.values(score.dimensions)) {
        if (val > 0) {
          hasPositive = true;
          break;
        }
      }
      if (hasPositive) {
        existing.lastPositiveAt = now;
      }
    } else {
      this._entries.set(agentDid, {
        score,
        lastPositiveAt: Date.now(),
        interactions: new Map(),
      });
    }
  }

  get(agentDid: string): TrustScore {
    const entry = this._entries.get(agentDid);
    if (!entry) {
      return this._createDefault(agentDid);
    }
    return entry.score;
  }

  recordInteraction(from: string, to: string): void {
    this._ensureEntry(from);
    this._ensureEntry(to);
    const fromEntry = this._entries.get(from)!;
    const count = fromEntry.interactions.get(to) ?? 0;
    fromEntry.interactions.set(to, count + 1);
  }

  getInteractionWeight(from: string, to: string): number {
    const entry = this._entries.get(from);
    if (!entry) return 0;
    const count = entry.interactions.get(to) ?? 0;
    return Math.min(1.0, count / 100);
  }

  getInteractions(agentDid: string): Map<string, number> {
    const entry = this._entries.get(agentDid);
    return entry?.interactions ?? new Map();
  }

  getLastPositiveAt(agentDid: string): number {
    const entry = this._entries.get(agentDid);
    return entry?.lastPositiveAt ?? 0;
  }

  applyDecay(agentDid: string): TrustScore {
    const entry = this._entries.get(agentDid);
    if (!entry) return this._createDefault(agentDid);

    const hoursSincePositive =
      (Date.now() - entry.lastPositiveAt) / (1000 * 60 * 60);
    if (hoursSincePositive <= 0) return entry.score;

    const decay = this._decayRate * hoursSincePositive;
    const newTotal = Math.max(100, entry.score.totalScore - decay);

    const score: TrustScore = {
      ...entry.score,
      totalScore: newTotal,
      tier: this._tierFromScore(newTotal, entry.score.trustCeiling),
      calculatedAt: new Date().toISOString(),
    };
    entry.score = score;
    return score;
  }

  has(agentDid: string): boolean {
    return this._entries.has(agentDid);
  }

  private _ensureEntry(agentDid: string): void {
    if (!this._entries.has(agentDid)) {
      this._entries.set(agentDid, {
        score: this._createDefault(agentDid),
        lastPositiveAt: Date.now(),
        interactions: new Map(),
      });
    }
  }

  private _createDefault(agentDid: string): TrustScore {
    return {
      agentDid,
      totalScore: this._defaultScore,
      tier: this._tierFromScore(this._defaultScore, 1000),
      dimensions: {
        policy_compliance: this._defaultScore,
        resource_efficiency: this._defaultScore,
        output_quality: this._defaultScore,
        security_posture: this._defaultScore,
        collaboration_health: this._defaultScore,
      },
      calculatedAt: new Date().toISOString(),
      trustCeiling: 1000,
    };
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
