export interface SLO {
  name: string;
  target: number;
  windowMs: number;
  errorBudget: number;
  currentPerformance: number;
  budgetRemaining: number;
  status: "healthy" | "at_risk" | "exhausted";
}

export interface CircuitBreakerConfig {
  name: string;
  failureThreshold: number;
  resetTimeoutMs: number;
  halfOpenMaxRequests: number;
}

export type CircuitState = "closed" | "open" | "half_open";
