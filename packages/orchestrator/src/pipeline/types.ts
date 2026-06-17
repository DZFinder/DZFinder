export type StepName =
  | "intent"
  | "rebase"
  | "review"
  | "test"
  | "document"
  | "lint"
  | "push"
  | "pr"
  | "ci";

export const PIPELINE_STEP_ORDER: StepName[] = [
  "intent",
  "rebase",
  "review",
  "test",
  "document",
  "lint",
  "push",
  "pr",
  "ci",
];

export type FindingAction = "auto-fix" | "ask-user" | "no-op";

export type FindingSeverity = "error" | "warning" | "info";

export interface Finding {
  id: string;
  severity: FindingSeverity;
  file?: string;
  line?: number;
  description: string;
  action: FindingAction;
  source: "agent" | "user";
  userInstructions?: string;
}

export type ApprovalAction = "approve" | "fix" | "skip" | "abort";

export interface ApprovalResponse {
  action: ApprovalAction;
  findingIds: string[];
  instructions: Record<string, string>;
  addedFindings: Finding[];
}

export type StepStatus =
  | "pending"
  | "running"
  | "awaiting_approval"
  | "fixing"
  | "completed"
  | "skipped"
  | "failed";

export interface StepOutcome {
  needsApproval: boolean;
  autoFixable: boolean;
  findings: Finding[];
  exitCode: number;
  skipped: boolean;
  skipRemaining: boolean;
  fixSummary?: string;
  prUrl?: string;
  durationOverrideMs?: number;
}

export interface StepContext {
  workDir: string;
  runId: string;
  branch: string;
  baseBranch: string;
  provider: import("@agentix/inference").InferenceProvider;
  config: PipelineConfig;
  log: (msg: string) => void;
  logChunk: (chunk: string) => void;
  fixing: boolean;
  previousFindings: Finding[];
  userIntent: string;
  auditLog?: import("../governance/audit/AuditLog.ts").AuditLog;
  agentDid?: string;
  stepResultId: string;
}

export interface AutoFixLimits {
  intent: number;
  rebase: number;
  review: number;
  test: number;
  document: number;
  lint: number;
  push: number;
  pr: number;
  ci: number;
}

export interface PipelineConfig {
  autoFix: AutoFixLimits;
  ciTimeoutMs: number;
  commands: {
    test: string;
    lint: string;
    format: string;
  };
  ignorePatterns: string[];
  steps?: StepName[];
}

export const DEFAULT_AUTO_FIX_LIMITS: AutoFixLimits = {
  intent: 0,
  rebase: 3,
  review: 0,
  test: 3,
  document: 3,
  lint: 3,
  push: 0,
  pr: 0,
  ci: 3,
};

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  autoFix: DEFAULT_AUTO_FIX_LIMITS,
  ciTimeoutMs: 4 * 60 * 60 * 1000,
  commands: {
    test: "pnpm run test",
    lint: "pnpm run lint",
    format: "pnpm run format",
  },
  ignorePatterns: [],
};

export type RunStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface StepResultRecord {
  stepName: StepName;
  status: StepStatus;
  findings: Finding[];
  exitCode: number;
  durationMs: number;
  startedAt?: string;
  completedAt?: string;
  fixSummary?: string;
}

export interface PipelineResult {
  runId: string;
  status: RunStatus;
  steps: StepResultRecord[];
  findings: Finding[];
  prUrl?: string;
  completedAt?: string;
}
