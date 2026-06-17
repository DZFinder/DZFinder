import { execFile } from "child_process";
import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome, Finding } from "../types.ts";

export class LintStep extends PipelineStep {
  name(): StepName {
    return "lint";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    const lintCommand = ctx.config.commands.lint || "pnpm run lint";
    ctx.log(`Running lint: ${lintCommand}`);

    const previousContext = ctx.fixing && ctx.previousFindings.length > 0
      ? `\n\nPrevious lint findings to fix:\n${ctx.previousFindings.map((f) => `- ${f.description}`).join("\n")}`
      : "";

    const result = await this.runCommand(lintCommand, ctx.workDir);
    const findings: Finding[] = [];

    if (result.exitCode !== 0) {
      const lintErrors = this.parseLintOutput(result.stdout, result.stderr);
      for (const err of lintErrors) {
        findings.push({
          id: `finding-${crypto.randomUUID().slice(0, 8)}`,
          severity: err.severity,
          description: err.message,
          file: err.file,
          line: err.line,
          action: "auto-fix",
          source: "agent",
        });
      }

      if (findings.length === 0) {
        findings.push({
          id: `finding-${crypto.randomUUID().slice(0, 8)}`,
          severity: "warning",
          description: `Lint command exited with code ${result.exitCode}: ${result.stderr.slice(0, 300) || result.stdout.slice(0, 300)}`,
          action: "auto-fix",
          source: "agent",
        });
      }
    }

    if (ctx.fixing && findings.length === 0) {
      ctx.log("Lint passed after fix");
    }

    return {
      needsApproval: false,
      autoFixable: findings.length > 0,
      findings,
      exitCode: result.exitCode,
      skipped: false,
      skipRemaining: false,
      fixSummary: result.exitCode !== 0 ? result.stdout.slice(0, 500) : undefined,
    };
  }

  private runCommand(command: string, cwd: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve) => {
      const parts = command.split(" ");
      const cmd = parts[0]!;
      const args = parts.slice(1);

      execFile(cmd, args, {
        cwd,
        timeout: 2 * 60 * 1000,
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

  private parseLintOutput(stdout: string, stderr: string): Array<{ severity: "error" | "warning" | "info"; message: string; file?: string; line?: number }> {
    const output = stdout + "\n" + stderr;
    const results: Array<{ severity: "error" | "warning" | "info"; message: string; file?: string; line?: number }> = [];

    const linePattern = /^(.+?):(\d+):(\d+):\s*(error|warning|info)\s+(.+)$/gm;
    let match;
    while ((match = linePattern.exec(output)) !== null) {
      results.push({
        file: match[1],
        line: parseInt(match[2]!, 10),
        severity: match[4] === "error" ? "error" : match[4] === "warning" ? "warning" : "info",
        message: match[5] || "Lint issue",
      });
    }

    if (results.length === 0) {
      const errorLines = output.split("\n").filter((l) => l.trim().length > 0).slice(0, 5);
      for (const line of errorLines) {
        results.push({
          severity: "warning",
          message: line.slice(0, 200),
        });
      }
    }

    return results.slice(0, 50);
  }
}
