export { TrustScorer } from "./TrustScorer.ts";
export { TrustRegistry } from "./TrustRegistry.ts";
export { TrustMiddleware } from "./TrustMiddleware.ts";
export { RegimeDetector } from "./RegimeDetector.ts";
export { propagateTrustImpact } from "./NetworkPropagation.ts";
export type { PropagationResult } from "./NetworkPropagation.ts";
export type {
  TrustTier,
  RewardDimension,
  TrustScore,
  TrustSignal,
  RegimeChangeAlert,
} from "./types.ts";
export { TIER_THRESHOLDS, DIMENSION_WEIGHTS } from "./types.ts";
