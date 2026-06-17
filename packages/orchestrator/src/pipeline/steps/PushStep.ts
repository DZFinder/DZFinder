import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome } from "../types.ts";
import { GitOperations } from "../git/GitOperations.ts";

export class PushStep extends PipelineStep {
  name(): StepName {
    return "push";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    ctx.log(`Pushing ${ctx.branch} to origin`);

    const result = await GitOperations.push(ctx.workDir, "origin", ctx.branch);

    if (result.exitCode !== 0) {
      const isRejected = result.stderr.includes("! [rejected]") || result.stderr.includes("non-fast-forward");
      return {
        needsApproval: isRejected,
        autoFixable: false,
        findings: [{
          id: `finding-${crypto.randomUUID().slice(0, 8)}`,
          severity: "error",
          description: isRejected
            ? `Push rejected — remote has newer commits. Rebase required.`
            : `Push failed: ${result.stderr.slice(0, 500)}`,
          action: isRejected ? "ask-user" : "ask-user",
          source: "agent",
        }],
        exitCode: result.exitCode,
        skipped: false,
        skipRemaining: false,
      };
    }

    ctx.log("Push succeeded");
    return {
      needsApproval: false,
      autoFixable: false,
      findings: [],
      exitCode: 0,
      skipped: false,
      skipRemaining: false,
    };
  }
}
