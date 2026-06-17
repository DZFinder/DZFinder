import type { ToolCallRequest, ToolCallResult } from "./types.ts";

export interface GovernancePolicy {
  name: string;
  maxTokens: number;
  maxToolCalls: number;
  allowedTools: string[];
  blockedPatterns: Array<string | [string, "substring" | "regex" | "glob"]>;
  requireHumanApproval: boolean;
  timeoutSeconds: number;
  confidenceThreshold: number;
  driftThreshold: number;
  logAllCalls: boolean;
  checkpointFrequency: number;
  maxConcurrent: number;
  backpressureThreshold: number;
  version: string;
}

export const DEFAULT_GOVERNANCE_POLICY: GovernancePolicy = {
  name: "default",
  maxTokens: 4096,
  maxToolCalls: 10,
  allowedTools: [],
  blockedPatterns: [],
  requireHumanApproval: false,
  timeoutSeconds: 300,
  confidenceThreshold: 0.8,
  driftThreshold: 0.15,
  logAllCalls: true,
  checkpointFrequency: 5,
  maxConcurrent: 10,
  backpressureThreshold: 8,
  version: "1.0.0",
};

export class PolicyInterceptor {
  private policy: GovernancePolicy;
  private callCounts: Map<string, number> = new Map();

  constructor(policy?: Partial<GovernancePolicy>) {
    this.policy = { ...DEFAULT_GOVERNANCE_POLICY, ...policy };
  }

  interceptToolCall(request: ToolCallRequest): ToolCallResult {
    if (this.policy.requireHumanApproval) {
      return {
        allowed: false,
        reason: "Human approval required for all tool calls",
      };
    }

    if (
      this.policy.allowedTools.length > 0 &&
      !this.policy.allowedTools.includes(request.toolName)
    ) {
      return {
        allowed: false,
        reason: `Tool "${request.toolName}" is not in the allowed tools list`,
      };
    }

    for (const pattern of this.policy.blockedPatterns) {
      let isBlocked = false;

      if (typeof pattern === "string") {
        isBlocked = request.toolName === pattern;
      } else {
        const [pat, mode] = pattern;
        switch (mode) {
          case "substring":
            isBlocked = request.toolName.includes(pat);
            break;
          case "regex":
            try {
              isBlocked = new RegExp(pat).test(request.toolName);
            } catch {
              isBlocked = false;
            }
            break;
          case "glob": {
            const globRegex = pat.replace(/\*/g, ".*").replace(/\?/g, ".");
            try {
              isBlocked = new RegExp(`^${globRegex}$`).test(request.toolName);
            } catch {
              isBlocked = false;
            }
            break;
          }
        }
      }

      if (isBlocked) {
        return {
          allowed: false,
          reason: `Tool "${request.toolName}" is blocked by pattern`,
        };
      }
    }

    const key = request.agentId ?? "default";
    const count = (this.callCounts.get(key) ?? 0) + 1;
    this.callCounts.set(key, count);

    if (count > this.policy.maxToolCalls) {
      return {
        allowed: false,
        reason: `Tool call count (${count}) exceeds maximum (${this.policy.maxToolCalls})`,
      };
    }

    return { allowed: true };
  }

  resetCounts(): void {
    this.callCounts.clear();
  }
}
