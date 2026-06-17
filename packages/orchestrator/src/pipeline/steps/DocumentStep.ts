import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome, Finding } from "../types.ts";
import { GitOperations } from "../git/GitOperations.ts";

const DOC_REVIEW_PROMPT = `You are a documentation reviewer. Given the following code diff, determine whether documentation was updated appropriately.

Check for:
1. Were README changes made if the feature affects user-facing behavior?
2. Were JSDoc/TSDoc comments added for new public functions/methods?
3. Were inline comments added for complex logic?
4. Were CHANGELOG entries added if applicable?
5. Were API documentation updates made for new endpoints or changed signatures?

Respond as JSON:
{
  "findings": [
    { "severity": "error|warning|info", "description": "what's missing or wrong", "auto_fixable": true/false }
  ]
}

Rules for auto_fixable:
- auto_fixable = true: Simple additions like missing JSDoc on a new function, missing README section that can be stubbed
- auto_fixable = false: Significant restructuring needed, architectural documentation, design decision records

Diff:`;

export class DocumentStep extends PipelineStep {
  name(): StepName {
    return "document";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    ctx.log("Checking documentation completeness");

    const diff = await GitOperations.diffStat(ctx.workDir, ctx.baseBranch);
    if (diff.files.length === 0) {
      return {
        needsApproval: false,
        autoFixable: false,
        findings: [],
        exitCode: 0,
        skipped: true,
        skipRemaining: false,
      };
    }

    const diffContent = diff.files
      .map((f) => f.content)
      .filter(Boolean)
      .join("\n")
      .slice(0, 12000);

    if (!diffContent) {
      return {
        needsApproval: false,
        autoFixable: false,
        findings: [],
        exitCode: 0,
        skipped: true,
        skipRemaining: false,
      };
    }

    const previousContext = ctx.fixing && ctx.previousFindings.length > 0
      ? `\n\nPrevious doc findings to address:\n${ctx.previousFindings.map((f) => `- ${f.description}`).join("\n")}`
      : "";

    let response = "";
    try {
      for await (const token of ctx.provider.generate({
        messages: [
          {
            role: "user",
            content: DOC_REVIEW_PROMPT + diffContent + previousContext,
            id: "1",
            timestamp: Date.now(),
          },
        ],
        config: { temperature: 0, max_new_tokens: 1500, do_sample: false, top_p: 1.0, top_k: 50, repetition_penalty: 1.1 },
      })) {
        if (token.text) response += token.text;
      }
    } catch {
      return {
        needsApproval: false,
        autoFixable: false,
        findings: [],
        exitCode: 0,
        skipped: true,
        skipRemaining: false,
      };
    }

    const findings = this.parseResponse(response);
    const autoFixable = findings.some((f) => f.action === "auto-fix");
    const needsApproval = findings.some((f) => f.action === "ask-user");

    return {
      needsApproval,
      autoFixable,
      findings,
      exitCode: findings.some((f) => f.severity === "error") ? 1 : 0,
      skipped: false,
      skipRemaining: false,
    };
  }

  private parseResponse(response: string): Finding[] {
    try {
      const match = response.match(/\{[\s\S]*\}/);
      if (!match) return [];

      const parsed = JSON.parse(match[0]);
      const items: Array<{ severity: string; description: string; auto_fixable?: boolean }> = parsed.findings ?? [];

      return items.map((item, index) => ({
        id: `finding-doc-${crypto.randomUUID().slice(0, 8)}-${index}`,
        severity: (item.severity === "error" ? "error" : item.severity === "warning" ? "warning" : "info") as "error" | "warning" | "info",
        description: item.description || "Undocumented change",
        action: item.auto_fixable === false ? "ask-user" as const : "auto-fix" as const,
        source: "agent" as const,
      }));
    } catch {
      return [];
    }
  }
}
