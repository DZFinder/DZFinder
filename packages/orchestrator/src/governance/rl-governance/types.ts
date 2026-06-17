export interface ViolationPenalty {
  type: string;
  severity: number;
  weight: number;
  description: string;
}

export interface FlightRecord {
  action: string;
  observation: unknown;
  reward: number;
  violations: ViolationPenalty[];
  timestamp: number;
}

export interface TrainingCheckpoint {
  episodeId: string;
  step: number;
  totalViolations: number;
  cumulativePenalty: number;
  timestamp: number;
}
