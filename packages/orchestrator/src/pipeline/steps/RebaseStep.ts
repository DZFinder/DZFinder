import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome, Finding } from "../types.ts";
import { GitOperations } from "../git/GitOperations.ts";

export class RebaseStep extends PipelineStep {
  name(): StepName {
    return "rebase";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    ctx.log(`Rebasing ${ctx.branch} onto origin/${ctx.baseBranch}`);

    const result = await GitOperations.rebase(ctx.workDir, ctx.baseBranch);

    if (result.success) {
      ctx.log("Rebase completed successfully");
      return {
        needsApproval: false,
        autoFixable: false,
        findings: [],
        exitCode: 0,
        skipped: false,
        skipRemaining: false,
      };
    }

    const findings: Finding[] = [
      {
        id: `finding-${crypto.randomUUID().slice(0, 8)}`,
        severity: "error",
        description: result.conflicts.length > 0
          ? `Rebase conflicts in: ${result.conflicts.join(", ")}`
          : `Rebase failed: ${result.output.slice(0, 500)}`,
        action: "ask-user",
        source: "agent",
      },
    ];

    if (result.conflicts.length > 0) {
      for (const conflictFile of result.conflicts) {
        findings.push({
          id: `finding-${crypto.randomUUID().slice(0, 8)}`,
          severity: "warning",
          description: `Conflict in ${conflictFile} — requires manual resolution or agent-assisted merge`,
          action: "auto-fix",
          source: "agent",
        });
      }
    }

    return {
      needsApproval: true,
      autoFixable: result.conflicts.length > 0,
      findings,
      exitCode: 1,
      skipped: false,
      skipRemaining: false,
      fixSummary: result.output.slice(0, 1000),
    };
  }
}
