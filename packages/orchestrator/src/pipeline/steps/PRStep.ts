import { execFile } from "child_process";
import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome, Finding } from "../types.ts";
import { GitOperations } from "../git/GitOperations.ts";

const PIPELINE_SIGNATURE = "<!-- pipeline: agentix-gate -->";

export class PRStep extends PipelineStep {
  name(): StepName {
    return "pr";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    ctx.log("Creating or updating pull request");

    const diff = await GitOperations.diffStat(ctx.workDir, ctx.baseBranch);
    const body = this.generatePRBody(diff, ctx);

    const existingPr = await this.findExistingPR(ctx);
    let prUrl: string | undefined;

    if (existingPr) {
      ctx.log(`Updating existing PR #${existingPr.number}`);
      prUrl = await this.updatePR(existingPr.number, body, ctx);
    } else {
      ctx.log("Creating new pull request");
      prUrl = await this.createPR(body, ctx);
    }

    if (!prUrl) {
      return {
        needsApproval: true,
        autoFixable: false,
        findings: [{
          id: `finding-${crypto.randomUUID().slice(0, 8)}`,
          severity: "warning",
          description: "Could not create or update PR via `gh` CLI. Ensure GitHub CLI is authenticated and the remote is configured.",
          action: "ask-user",
          source: "agent",
        }],
        exitCode: 1,
        skipped: false,
        skipRemaining: false,
      };
    }

    return {
      needsApproval: false,
      autoFixable: false,
      findings: [],
      exitCode: 0,
      skipped: false,
      skipRemaining: false,
      prUrl,
    };
  }

  private generatePRBody(diff: import("../git/GitOperations.ts").DiffStat, ctx: StepContext): string {
    const fileSummary = diff.files
      .map((f) => `- \`${f.path}\` (+${f.additions}/-${f.deletions})`)
      .join("\n");

    const intentSection = ctx.userIntent
      ? `### Intent\n${ctx.userIntent}\n`
      : "";

    return `${PIPELINE_SIGNATURE}
${intentSection}
### Changes
${fileSummary || "No file changes detected."}

### Stats
+${diff.totalAdditions} / -${diff.totalDeletions} across ${diff.files.length} file(s)

---
*This PR was created by the AgentiX quality gate pipeline.*
`;
  }

  private async findExistingPR(_ctx: StepContext): Promise<{ number: number } | null> {
    try {
      const result = await this.runGh(["pr", "list", "--head", _ctx.branch, "--json", "number", "--state", "open"], _ctx.workDir);
      if (result.exitCode === 0 && result.stdout.trim()) {
        const prs = JSON.parse(result.stdout);
        if (Array.isArray(prs) && prs.length > 0 && prs[0]?.number) {
          return { number: prs[0].number };
        }
      }
    } catch {
      // gh not available or not authenticated
    }
    return null;
  }

  private async createPR(body: string, ctx: StepContext): Promise<string | undefined> {
    const title = ctx.userIntent
      ? `${ctx.userIntent.slice(0, 80)}${ctx.userIntent.length > 80 ? "..." : ""}`
      : `Pipeline: ${ctx.branch}`;

    const result = await this.runGh([
      "pr", "create",
      "--base", ctx.baseBranch,
      "--head", ctx.branch,
      "--title", title,
      "--body", body,
    ], ctx.workDir);

    if (result.exitCode === 0) {
      const urlMatch = result.stdout.match(/https:\/\/\S+/);
      return urlMatch?.[0];
    }
    return undefined;
  }

  private async updatePR(prNumber: number, body: string, ctx: StepContext): Promise<string | undefined> {
    const result = await this.runGh([
      "pr", "edit", String(prNumber),
      "--body", body,
    ], ctx.workDir);

    if (result.exitCode === 0) {
      const viewResult = await this.runGh(["pr", "view", String(prNumber), "--json", "url"], ctx.workDir);
      if (viewResult.exitCode === 0) {
        try {
          const parsed = JSON.parse(viewResult.stdout);
          return parsed?.url;
        } catch {
          // fall through
        }
      }
    }
    return undefined;
  }

  private runGh(args: string[], cwd: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve) => {
      execFile("gh", args, {
        cwd,
        timeout: 30_000,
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
