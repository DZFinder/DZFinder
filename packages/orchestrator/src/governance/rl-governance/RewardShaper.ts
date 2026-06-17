import type { ViolationPenalty } from "./types.ts";

export class RewardShaper {
  shapeReward(baseReward: number, violations: ViolationPenalty[]): number {
    if (violations.length === 0) return baseReward;

    const totalPenalty = violations.reduce(
      (sum, v) => sum + v.severity * v.weight,
      0,
    );

    const shaped = baseReward * (1 - Math.min(totalPenalty, 1));
    return Math.max(shaped, 0);
  }
}
