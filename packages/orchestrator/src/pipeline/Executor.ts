import type {
  StepName,
  StepStatus,
  StepOutcome,
  StepContext,
  StepResultRecord,
  Finding,
  ApprovalAction,
  ApprovalResponse,
  PipelineConfig,
  PipelineResult,
  RunStatus,
} from "./types.ts";
import { PIPELINE_STEP_ORDER, DEFAULT_PIPELINE_CONFIG } from "./types.ts";
import { PipelineStep } from "./Step.ts";
import { FindingClassifier } from "./FindingClassifier.ts";

export interface ExecutorEvents {
  onStepStart: (stepName: StepName, runId: string) => void;
  onStepComplete: (stepName: StepName, outcome: StepOutcome, durationMs: number) => void;
  onStepStatusChange: (stepName: StepName, status: StepStatus) => void;
  onAwaitingApproval: (stepName: StepName, findings: Finding[]) => void;
  onFixApplied: (stepName: StepName, findings: Finding[], fixSummary: string) => void;
  onRunComplete: (result: PipelineResult) => void;
  onRunFailed: (runId: string, reason: string) => void;
}

export class Executor {
  private steps: Map<StepName, PipelineStep>;
  private config: PipelineConfig;
  private events: Partial<ExecutorEvents>;
  private stepResults: Map<StepName, StepResultRecord>;
  private allFindings: Finding[];
  private runId: string;
  private branch: string;
  private baseBranch: string;
  private workDir: string;
  private userIntent: string;
  private provider: import("@agentix/inference").InferenceProvider;
  private auditLog?: import("../governance/audit/AuditLog.ts").AuditLog;
  private agentDid?: string;

  private waiting: boolean = false;
  private waitingStep: StepName | null = null;
  private approvalCh: ((response: ApprovalResponse) => void) | null = null;
  private abortCh: AbortController | null = null;
  private cancelled: boolean = false;

  constructor(opts: {
    steps: PipelineStep[];
    config?: Partial<PipelineConfig>;
    events?: Partial<ExecutorEvents>;
    runId: string;
    branch: string;
    baseBranch: string;
    workDir: string;
    userIntent: string;
    provider: import("@agentix/inference").InferenceProvider;
    auditLog?: import("../governance/audit/AuditLog.ts").AuditLog;
    agentDid?: string;
  }) {
    this.steps = new Map(opts.steps.map((s) => [s.name(), s]));
    this.config = { ...DEFAULT_PIPELINE_CONFIG, ...opts.config };
    this.events = opts.events ?? {};
    this.stepResults = new Map();
    this.allFindings = [];
    this.runId = opts.runId;
    this.branch = opts.branch;
    this.baseBranch = opts.baseBranch;
    this.workDir = opts.workDir;
    this.userIntent = opts.userIntent;
    this.provider = opts.provider;
    this.auditLog = opts.auditLog;
    this.agentDid = opts.agentDid;
  }

  async execute(): Promise<PipelineResult> {
    this.abortCh = new AbortController();
    const orderedSteps = this.config.steps ?? PIPELINE_STEP_ORDER;
    const startTime = Date.now();

    for (const stepName of orderedSteps) {
      if (this.cancelled) break;

      const step = this.steps.get(stepName);
      if (!step) continue;

      const result = await this.executeStepWithAutoFixLoop(step);
      if (!result) {
        return this.buildResult("cancelled");
      }

      if (result.skipRemaining) {
        this.markStep(stepName, "completed", result);
        break;
      }

      if (result.exitCode !== 0 && result.findings.length === 0) {
        this.markStep(stepName, "failed", result);
        return this.buildResult("failed");
      }
    }

    return this.buildResult(this.cancelled ? "cancelled" : "completed");
  }

  respond(response: ApprovalResponse): void {
    if (!this.waiting || !this.approvalCh) {
      throw new Error(`No approval pending (waiting=${this.waiting}, step=${this.waitingStep})`);
    }
    this.approvalCh(response);
  }

  cancel(): void {
    this.cancelled = true;
    if (this.abortCh) {
      this.abortCh.abort();
    }
    if (this.waiting && this.approvalCh) {
      this.approvalCh({ action: "abort", findingIds: [], instructions: {}, addedFindings: [] });
    }
  }

  isWaiting(): boolean {
    return this.waiting;
  }

  getWaitingStep(): StepName | null {
    return this.waitingStep;
  }

  private async executeStepWithAutoFixLoop(step: PipelineStep): Promise<StepOutcome | null> {
    const stepName = step.name();
    const autoFixLimit = this.config.autoFix[stepName] ?? 0;
    let attempts = 0;
    let previousFindings: Finding[] = [];
    let fixing = false;

    while (attempts <= autoFixLimit) {
      if (this.cancelled) return null;

      this.emitStepStatus(stepName, "running");
      this.events.onStepStart?.(stepName, this.runId);

      const ctx: StepContext = {
        workDir: this.workDir,
        runId: this.runId,
        branch: this.branch,
        baseBranch: this.baseBranch,
        provider: this.provider,
        config: this.config,
        log: (msg: string) => {},
        logChunk: (chunk: string) => {},
        fixing,
        previousFindings,
        userIntent: this.userIntent,
        auditLog: this.auditLog,
        agentDid: this.agentDid,
        stepResultId: `${this.runId}-${stepName}-${attempts}`,
      };

      const stepStart = Date.now();
      let outcome: StepOutcome;
      try {
        outcome = await step.execute(ctx);
      } catch (err) {
        outcome = {
          needsApproval: false,
          autoFixable: false,
          findings: [{
            id: `finding-${crypto.randomUUID().slice(0, 8)}`,
            severity: "error",
            description: `Step threw: ${err instanceof Error ? err.message : String(err)}`,
            action: "ask-user",
            source: "agent",
          }],
          exitCode: 1,
          skipped: false,
          skipRemaining: false,
        };
      }
      const durationMs = Date.now() - stepStart;

      this.allFindings.push(...outcome.findings);
      this.events.onStepComplete?.(stepName, outcome, durationMs);

      if (outcome.skipped) {
        this.markStep(stepName, "skipped", { ...outcome, exitCode: 0 });
        return outcome;
      }

      const autoFixable = FindingClassifier.autoFixableFindings(outcome.findings);
      if (autoFixable.length > 0 && autoFixLimit > 0 && attempts < autoFixLimit) {
        attempts++;
        previousFindings = autoFixable;
        fixing = true;
        this.emitStepStatus(stepName, "fixing");
        this.events.onFixApplied?.(stepName, autoFixable, `Auto-fix attempt ${attempts}/${autoFixLimit}`);
        continue;
      }

      const needsHuman = FindingClassifier.hasAskUserFindings(outcome.findings) || outcome.needsApproval;
      if (needsHuman) {
        this.emitStepStatus(stepName, "awaiting_approval");
        this.events.onAwaitingApproval?.(stepName, outcome.findings);

        const approval = await this.waitForApproval(stepName);
        if (!approval) return null;

        switch (approval.action) {
          case "approve":
            this.markStep(stepName, "completed", outcome);
            return outcome;

          case "skip":
            this.markStep(stepName, "skipped", { ...outcome, exitCode: 0, skipped: true });
            return { ...outcome, skipped: true, exitCode: 0 };

          case "abort":
            this.cancelled = true;
            return null;

          case "fix": {
            const mergedFindings = FindingClassifier.mergeUserOverrides(
              outcome.findings,
              approval.instructions,
              approval.addedFindings,
            );
            previousFindings = mergedFindings;
            fixing = true;
            attempts++;
            this.emitStepStatus(stepName, "fixing");
            continue;
          }
        }
      }

      this.markStep(stepName, outcome.exitCode === 0 ? "completed" : "failed", outcome);
      return outcome;
    }

    const finalOutcome: StepOutcome = {
      needsApproval: true,
      autoFixable: false,
      findings: this.allFindings,
      exitCode: 1,
      skipped: false,
      skipRemaining: false,
      fixSummary: `Auto-fix limit (${autoFixLimit}) reached for step ${stepName}`,
    };
    this.markStep(stepName, "failed", finalOutcome);
    return finalOutcome;
  }

  private async waitForApproval(stepName: StepName): Promise<ApprovalResponse | null> {
    this.waiting = true;
    this.waitingStep = stepName;

    return new Promise<ApprovalResponse | null>((resolve) => {
      this.approvalCh = (response: ApprovalResponse) => {
        this.waiting = false;
        this.waitingStep = null;
        this.approvalCh = null;
        resolve(response);
      };
    });
  }

  private markStep(stepName: StepName, status: StepStatus, outcome: StepOutcome): void {
    this.stepResults.set(stepName, {
      stepName,
      status,
      findings: outcome.findings,
      exitCode: outcome.exitCode,
      durationMs: outcome.durationOverrideMs ?? 0,
      fixSummary: outcome.fixSummary,
    });
    this.emitStepStatus(stepName, status);
  }

  private emitStepStatus(stepName: StepName, status: StepStatus): void {
    this.events.onStepStatusChange?.(stepName, status);
  }

  private buildResult(status: RunStatus): PipelineResult {
    return {
      runId: this.runId,
      status,
      steps: Array.from(this.stepResults.values()),
      findings: this.allFindings,
      completedAt: new Date().toISOString(),
    };
  }
}
