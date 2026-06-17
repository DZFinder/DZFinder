export type TrustTier =
  | "verified_partner"
  | "trusted"
  | "standard"
  | "probationary"
  | "untrusted";

export type RewardDimension =
  | "policy_compliance"
  | "resource_efficiency"
  | "output_quality"
  | "security_posture"
  | "collaboration_health";

export interface TrustScore {
  agentDid: string;
  totalScore: number;
  tier: TrustTier;
  dimensions: Record<RewardDimension, number>;
  calculatedAt: string;
  trustCeiling: number;
}

export interface TrustSignal {
  dimension: RewardDimension;
  value: number;
  source: string;
  weight: number;
}

export interface RegimeChangeAlert {
  agentDid: string;
  klDivergence: number;
  threshold: number;
  recentDistribution: Record<string, number>;
  historicalDistribution: Record<string, number>;
  detectedAt: string;
}

export const TIER_THRESHOLDS: Record<TrustTier, number> = {
  verified_partner: 900,
  trusted: 700,
  standard: 500,
  probationary: 300,
  untrusted: 0,
};

export const DIMENSION_WEIGHTS: Record<RewardDimension, number> = {
  policy_compliance: 0.25,
  resource_efficiency: 0.15,
  output_quality: 0.20,
  security_posture: 0.25,
  collaboration_health: 0.15,
};
