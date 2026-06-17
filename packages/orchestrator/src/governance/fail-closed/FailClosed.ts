import type { GovernanceDecision } from "./types.ts";

export function failClosedEvaluate(
  fn: () => GovernanceDecision,
  context: string,
): GovernanceDecision {
  try {
    return fn();
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : String(err);
    console.error(
      `[FailClosed] Policy evaluation error in ${context}: ${message}`,
    );
    return {
      allowed: false,
      action: "deny",
      reason: `Policy evaluation error in ${context}: ${message}`,
      error: true,
    };
  }
}

export async function failClosedAsync(
  fn: () => Promise<GovernanceDecision>,
  context: string,
): Promise<GovernanceDecision> {
  try {
    return await fn();
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : String(err);
    console.error(
      `[FailClosed] Policy evaluation error in ${context}: ${message}`,
    );
    return {
      allowed: false,
      action: "deny",
      reason: `Policy evaluation error in ${context}: ${message}`,
      error: true,
    };
  }
}
