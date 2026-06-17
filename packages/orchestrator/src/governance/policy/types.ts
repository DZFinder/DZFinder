export type PolicyAction = "allow" | "deny" | "audit" | "block";

export type PolicyOperator =
  | "eq"
  | "ne"
  | "gt"
  | "lt"
  | "gte"
  | "lte"
  | "in"
  | "contains"
  | "matches";

export type ConflictStrategy =
  | "DENY_OVERRIDES"
  | "ALLOW_OVERRIDES"
  | "PRIORITY_FIRST_MATCH"
  | "MOST_SPECIFIC_WINS";

export type PolicyScope = "global" | "tenant" | "organization" | "agent";

export interface PolicyCondition {
  field: string;
  operator: PolicyOperator;
  value: unknown;
}

export interface PolicyRule {
  name: string;
  condition: PolicyCondition;
  action: PolicyAction;
  priority: number;
  message: string;
  override: boolean;
  scope: PolicyScope;
}

export interface PolicyDefaults {
  action: PolicyAction;
  maxTokens: number;
  maxToolCalls: number;
  confidenceThreshold: number;
}

export interface PolicyDocument {
  version: string;
  name: string;
  description: string;
  rules: PolicyRule[];
  defaults: PolicyDefaults;
  inherit: boolean;
  scope: string | null;
}

export interface PolicyDecision {
  allowed: boolean;
  action: PolicyAction;
  matchedRule: string | null;
  reason: string;
  contextSnapshot: Record<string, unknown>;
  timestamp: string;
  policyChain: string[];
  backend: string | null;
  evaluationMs: number;
}

export interface ExecutionContext {
  agentId: string;
  agentDid: string;
  sessionId: string;
  toolName: string;
  toolArguments: unknown;
  callCount: number;
  tokenUsage: number;
  path?: string;
  trustScore?: number;
  trustTier?: string;
  ringLevel?: number;
  [key: string]: unknown;
}

export interface ExternalPolicyBackend {
  name: string;
  evaluate(
    context: ExecutionContext,
  ): Promise<{ allowed: boolean; action: PolicyAction; reason: string; evaluationMs: number } | null>;
}

export interface ToolCallRequest {
  toolName: string;
  arguments: unknown;
  callId?: string;
  agentId?: string;
  metadata?: Record<string, unknown>;
}

export interface ToolCallResult {
  allowed: boolean;
  reason?: string;
  modifiedArguments?: unknown;
  auditEntry?: unknown;
}
