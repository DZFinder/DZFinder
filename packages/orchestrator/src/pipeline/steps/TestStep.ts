import { execFile } from "child_process";
import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome, Finding } from "../types.ts";

export class TestStep extends PipelineStep {
  name(): StepName {
    return "test";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    const testCommand = ctx.config.commands.test || "pnpm run test";
    ctx.log(`Running tests: ${testCommand}`);

    const previousContext = ctx.fixing && ctx.previousFindings.length > 0
      ? `\n\nPrevious test failures to fix:\n${ctx.previousFindings.map((f) => `- ${f.description}`).join("\n")}`
      : "";

    const result = await this.runCommand(testCommand, ctx.workDir);
    const findings: Finding[] = [];

    if (result.exitCode !== 0) {
      const failureSummary = this.summarizeFailures(result.stdout, result.stderr);
      findings.push({
        id: `finding-${crypto.randomUUID().slice(0, 8)}`,
        severity: "error",
        description: `Tests failed (exit ${result.exitCode}): ${failureSummary}`,
        action: "auto-fix",
        source: "agent",
      });
    }

    if (result.stdout.length > 0) {
      ctx.logChunk(result.stdout.slice(0, 2000));
    }

    return {
      needsApproval: false,
      autoFixable: findings.length > 0,
      findings,
      exitCode: result.exitCode,
      skipped: false,
      skipRemaining: false,
      fixSummary: result.exitCode !== 0 ? result.stderr.slice(0, 500) : undefined,
    };
  }

  private runCommand(command: string, cwd: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve) => {
      const parts = command.split(" ");
      const cmd = parts[0]!;
      const args = parts.slice(1);

      execFile(cmd, args, {
        cwd,
        timeout: 5 * 60 * 1000,
        maxBuffer: 2 * 1024 * 1024,
        env: { ...process.env, CI: "true" },
      }, (error, stdout, stderr) => {
        resolve({
          stdout: stdout ?? "",
          stderr: stderr ?? "",
          exitCode: error ? (error as any).code ?? 1 : 0,
        });
      });
    });
  }

  private summarizeFailures(stdout: string, stderr: string): string {
    const output = stderr + "\n" + stdout;
    const failLines = output.split("\n").filter((l) =>
      /FAIL|failed|Error|✕|✗|×/.test(l),
    );
    if (failLines.length === 0) {
      return output.slice(0, 300);
    }
    return failLines.slice(0, 10).join("; ");
  }
}
