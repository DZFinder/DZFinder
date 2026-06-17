import * as path from "path";
import * as os from "os";
import { Executor, type ExecutorEvents } from "../Executor.ts";
import { WorktreeManager } from "../git/WorktreeManager.ts";
import { GitOperations } from "../git/GitOperations.ts";
import { PipelineStateStore } from "../state/PipelineStateStore.ts";
import { RunManager, type PipelineEvent } from "./RunManager.ts";
import type { PipelineConfig, PipelineResult } from "../types.ts";
import { DEFAULT_PIPELINE_CONFIG } from "../types.ts";
import {
  IntentStep,
  RebaseStep,
  ReviewStep,
  TestStep,
  DocumentStep,
  LintStep,
  PushStep,
  PRStep,
  CIStep,
} from "../steps/index.ts";

export interface PipelineDaemonOptions {
  config?: Partial<PipelineConfig>;
  provider: import("@agentix/inference").InferenceProvider;
  auditLog?: import("../../governance/audit/AuditLog.ts").AuditLog;
  agentDid?: string;
}

export class PipelineDaemon {
  readonly runManager: RunManager;
  readonly stateStore: PipelineStateStore;
  readonly worktreeManager: WorktreeManager;
  private config: PipelineConfig;
  private provider: import("@agentix/inference").InferenceProvider;
  private auditLog?: import("../../governance/audit/AuditLog.ts").AuditLog;
  private agentDid?: string;
  private started = false;

  constructor(opts: PipelineDaemonOptions) {
    this.config = { ...DEFAULT_PIPELINE_CONFIG, ...opts.config };
    this.provider = opts.provider;
    this.auditLog = opts.auditLog;
    this.agentDid = opts.agentDid;
    this.runManager = new RunManager();
    this.worktreeManager = new WorktreeManager();

    const dbPath = path.join(os.homedir(), ".agentix", "gate", "pipeline.db");
    this.stateStore = new PipelineStateStore(dbPath);
  }

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    const recovered = this.stateStore.recoverStaleRuns("Daemon restarted — previous runs lost");
    const orphaned = await this.worktreeManager.recoverOrphanedWorktrees();

    console.log(`[PipelineDaemon] Started (recovered ${recovered} stale runs, ${orphaned.length} orphaned worktrees)`);
  }

  async startRun(opts: {
    repoId: string;
    branch: string;
    baseBranch: string;
    headSha: string;
    sourceDir: string;
    userIntent?: string;
  }): Promise<string> {
    const runId = `run-${crypto.randomUUID().slice(0, 12)}`;

    const release = await this.runManager.acquireBranchLock(opts.repoId, opts.branch);

    this.stateStore.insertRun({
      id: runId,
      repo_id: opts.repoId,
      branch: opts.branch,
      head_sha: opts.headSha,
      base_sha: "",
      status: "running",
      intent_summary: opts.userIntent ?? null,
      intent_source: "push",
    });

    const wtInfo = await this.worktreeManager.create({
      repoId: opts.repoId,
      runId,
      branch: opts.branch,
      headSha: opts.headSha,
      sourceDir: opts.sourceDir,
      baseBranch: opts.baseBranch,
    });

    const baseSha = await GitOperations.headSha(wtInfo.workDir);
    this.stateStore.updateRunStatus(runId, "running");

    const allSteps = [
      new IntentStep(),
      new RebaseStep(),
      new ReviewStep(),
      new TestStep(),
      new DocumentStep(),
      new LintStep(),
      new PushStep(),
      new PRStep(),
      new CIStep(),
    ];

    const daemonRef = this;
    const executorEvents: Partial<ExecutorEvents> = {
      onStepStart: (stepName) => {
        daemonRef.runManager.emit({ type: "step_start", runId, stepName });
      },
      onStepStatusChange: (stepName, status) => {
        daemonRef.runManager.emit({ type: "step_status", runId, stepName, status });
      },
      onStepComplete: (stepName, outcome, durationMs) => {
        daemonRef.runManager.emit({
          type: "step_complete",
          runId,
          stepName,
          outcome: { exitCode: outcome.exitCode, findingsCount: outcome.findings.length },
          durationMs,
        });
      },
      onAwaitingApproval: (stepName, findings) => {
        daemonRef.runManager.emit({ type: "awaiting_approval", runId, stepName, findings });
      },
      onFixApplied: (stepName, _findings, fixSummary) => {
        daemonRef.runManager.emit({ type: "fix_applied", runId, stepName, fixSummary });
      },
      onRunComplete: (result) => {
        daemonRef.stateStore.updateRunStatus(runId, result.status);
        release();
      },
      onRunFailed: (_runId, reason) => {
        daemonRef.stateStore.updateRunStatus(runId, "failed");
        release();
      },
    };

    const executor = new Executor({
      steps: allSteps,
      config: this.config,
      events: executorEvents,
      runId,
      branch: opts.branch,
      baseBranch: opts.baseBranch,
      workDir: wtInfo.workDir,
      userIntent: opts.userIntent ?? "",
      provider: this.provider,
      auditLog: this.auditLog,
      agentDid: this.agentDid,
    });

    const abortController = new AbortController();
    const runPromise = executor.execute().then(async (result) => {
      await this.worktreeManager.remove(runId).catch(() => {});
      this.runManager.emit({ type: "run_complete", runId, result });
      return result;
    }).catch(async (err) => {
      await this.worktreeManager.remove(runId).catch(() => {});
      const reason = err instanceof Error ? err.message : String(err);
      this.stateStore.updateRunStatus(runId, "failed");
      this.runManager.emit({ type: "run_failed", runId, reason });
      release();
      throw err;
    });

    this.runManager.register({ runId, executor, promise: runPromise, abortController });
    return runId;
  }

  respondToRun(runId: string, response: import("../types.ts").ApprovalResponse): void {
    const executor = this.runManager.getExecutor(runId);
    if (!executor) {
      throw new Error(`No active executor for run ${runId}`);
    }
    if (!executor.isWaiting()) {
      throw new Error(`Executor for run ${runId} is not waiting for approval (current step: ${executor.getWaitingStep()})`);
    }
    executor.respond(response);
  }

  cancelRun(runId: string): boolean {
    return this.runManager.cancel(runId);
  }

  getRunResult(runId: string): PipelineResult | undefined {
    const handle = this.runManager.get(runId);
    if (!handle) return undefined;
    return undefined; // still running
  }

  isStarted(): boolean {
    return this.started;
  }

  close(): void {
    this.stateStore.close();
  }
}
