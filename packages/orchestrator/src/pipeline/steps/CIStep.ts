import { execFile } from "child_process";
import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome, Finding } from "../types.ts";

const DEFAULT_POLL_INTERVAL_MS = 30_000;
const DEFAULT_TIMEOUT_MS = 4 * 60 * 60 * 1000;

export class CIStep extends PipelineStep {
  name(): StepName {
    return "ci";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    const timeout = ctx.config.ciTimeoutMs || DEFAULT_TIMEOUT_MS;
    const prUrl = ctx.previousFindings.length > 0
      ? undefined
      : undefined;

    ctx.log("Monitoring CI checks on PR");

    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      if (ctx.previousFindings.length === 0) {
        // First attempt: just poll
      }

      const checkResult = await this.pollCIStatus(ctx.workDir);

      if (checkResult.status === "all-passed") {
        ctx.log("All CI checks passed");
        return {
          needsApproval: false,
          autoFixable: false,
          findings: [],
          exitCode: 0,
          skipped: false,
          skipRemaining: false,
        };
      }

      if (checkResult.status === "failed") {
        ctx.log(`CI checks failed: ${checkResult.failedChecks.join(", ")}`);

        const findings: Finding[] = [{
          id: `finding-${crypto.randomUUID().slice(0, 8)}`,
          severity: "error",
          description: `CI checks failed: ${checkResult.failedChecks.join(", ")}. Logs: ${checkResult.output.slice(0, 500)}`,
          action: "auto-fix",
          source: "agent",
        }];

        return {
          needsApproval: false,
          autoFixable: true,
          findings,
          exitCode: 1,
          skipped: false,
          skipRemaining: false,
          fixSummary: checkResult.output.slice(0, 1000),
        };
      }

      if (checkResult.status === "pending" || checkResult.status === "unknown") {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(0, timeout - elapsed);
        if (remaining < DEFAULT_POLL_INTERVAL_MS) break;

        ctx.log(`CI still running, waiting ${DEFAULT_POLL_INTERVAL_MS / 1000}s...`);
        await new Promise((resolve) => setTimeout(resolve, DEFAULT_POLL_INTERVAL_MS));
        continue;
      }
    }

    return {
      needsApproval: true,
      autoFixable: false,
      findings: [{
        id: `finding-${crypto.randomUUID().slice(0, 8)}`,
        severity: "warning",
        description: `CI monitoring timed out after ${timeout / 1000}s. Check CI status manually.`,
        action: "ask-user",
        source: "agent",
      }],
      exitCode: 1,
      skipped: false,
      skipRemaining: false,
    };
  }

  private async pollCIStatus(workDir: string): Promise<{
    status: "all-passed" | "failed" | "pending" | "unknown";
    failedChecks: string[];
    output: string;
  }> {
    try {
      const result = await this.runGh(["pr", "checks"], workDir);

      if (result.exitCode !== 0) {
        return { status: "unknown", failedChecks: [], output: result.stderr };
      }

      const lines = result.stdout.split("\n").filter((l) => l.trim());
      if (lines.length === 0) {
        return { status: "unknown", failedChecks: [], output: "No CI checks found" };
      }

      const failedChecks: string[] = [];
      let allPassed = true;
      let hasPending = false;

      for (const line of lines) {
        if (line.includes("fail") || line.includes("FAIL") || line.includes("error") || line.includes("ERROR")) {
          const checkName = line.split(/\s+/)[0] || "unknown";
          failedChecks.push(checkName);
          allPassed = false;
        } else if (line.includes("pass") || line.includes("PASS")) {
          // passed check
        } else {
          hasPending = true;
          allPassed = false;
        }
      }

      if (allPassed) return { status: "all-passed", failedChecks: [], output: result.stdout };
      if (failedChecks.length > 0) return { status: "failed", failedChecks, output: result.stdout };
      if (hasPending) return { status: "pending", failedChecks: [], output: result.stdout };

      return { status: "unknown", failedChecks: [], output: result.stdout };
    } catch {
      return { status: "unknown", failedChecks: [], output: "Failed to poll CI status" };
    }
  }

  private runGh(args: string[], cwd: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve) => {
      execFile("gh", args, {
        cwd,
        timeout: 15_000,
        maxBuffer: 1024 * 1024,
      }, (error, stdout, stderr) => {
        resolve({
          stdout: stdout ?? "",
          stderr: stderr ?? "",
          exitCode: error ? (error as any).code ?? 1 : 0,
        });
      });
    });
  }
}
