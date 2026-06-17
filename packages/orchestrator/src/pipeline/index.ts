export { PipelineStep } from "./Step.ts";
export { Executor } from "./Executor.ts";
export type { ExecutorEvents } from "./Executor.ts";
export { FindingClassifier } from "./FindingClassifier.ts";
export type { ClassifiableIssue } from "./FindingClassifier.ts";
export {
  PIPELINE_STEP_ORDER,
  DEFAULT_AUTO_FIX_LIMITS,
  DEFAULT_PIPELINE_CONFIG,
} from "./types.ts";
export type {
  StepName,
  FindingAction,
  FindingSeverity,
  Finding,
  ApprovalAction,
  ApprovalResponse,
  StepStatus,
  StepOutcome,
  StepContext,
  StepResultRecord,
  AutoFixLimits,
  PipelineConfig,
  PipelineResult,
  RunStatus,
} from "./types.ts";

export { GitOperations } from "./git/GitOperations.ts";
export type { GitResult, DiffFile, DiffStat, RebaseResult as GitRebaseResult, GitStatus } from "./git/GitOperations.ts";
export { WorktreeManager, repoDir as gateRepoDir, worktreeDir as gateWorktreeDir } from "./git/WorktreeManager.ts";
export type { WorktreeInfo } from "./git/WorktreeManager.ts";
export { GitProxy } from "./git/GitProxy.ts";
export type { GateInitResult } from "./git/GitProxy.ts";

export { PipelineStateStore } from "./state/PipelineStateStore.ts";
export type { RunRecord as PipelineRunRecord, StepResultRow } from "./state/RunRecord.ts";

export { RebaseStep } from "./steps/RebaseStep.ts";
export { IntentStep } from "./steps/IntentStep.ts";
export { ReviewStep } from "./steps/ReviewStep.ts";
export { TestStep } from "./steps/TestStep.ts";
export { DocumentStep } from "./steps/DocumentStep.ts";
export { LintStep } from "./steps/LintStep.ts";
export { PushStep } from "./steps/PushStep.ts";
export { PRStep } from "./steps/PRStep.ts";
export { CIStep } from "./steps/CIStep.ts";

export { PipelineDaemon } from "./daemon/PipelineDaemon.ts";
export type { PipelineDaemonOptions } from "./daemon/PipelineDaemon.ts";
export { RunManager } from "./daemon/RunManager.ts";
export type { RunHandle, PipelineEvent } from "./daemon/RunManager.ts";
