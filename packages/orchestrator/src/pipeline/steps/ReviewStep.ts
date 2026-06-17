import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome, Finding } from "../types.ts";
import { GitOperations } from "../git/GitOperations.ts";
import { QualityGate, DEFAULT_GATE_CRITERIA, type QualityGateCriteria } from "../../quality/QualityGate.ts";
import { FindingClassifier } from "../FindingClassifier.ts";

const PIPELINE_REVIEW_CRITERIA: QualityGateCriteria = {
  minScore: 75,
  maxCriticalIssues: 0,
  maxMajorIssues: 1,
  requiredChecks: [
    "lint",
    "typecheck",
    "no_hardcoded_secrets",
    "error_handling",
    "logic_errors",
  ],
  taskType: "code",
};

export class ReviewStep extends PipelineStep {
  name(): StepName {
    return "review";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    ctx.log("Running code review via quality gate");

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

    const artifacts = diff.files
      .filter((f) => f.content.length > 0)
      .map((f) => ({
        path: f.path,
        content: f.content.slice(0, 8000),
        type: "code" as const,
      }));

    const previousContext = ctx.fixing && ctx.previousFindings.length > 0
      ? `\n\nPrevious findings (apply fixes):\n${ctx.previousFindings.map((f) => `- [${f.severity}] ${f.description}`).join("\n")}`
      : "";

    const gate = new QualityGate(ctx.provider);
    const gateResult = await gate.run(artifacts, PIPELINE_REVIEW_CRITERIA, "review");

    const findings = FindingClassifier.classifyFindings(
      gateResult.issues.map((issue) => ({
        severity: issue.severity === "critical" ? "error" : issue.severity === "major" ? "warning" : "info",
        message: issue.message,
      })),
      ctx.userIntent,
    );

    if (previousContext) {
      for (const prev of ctx.previousFindings) {
        const addressed = !findings.some(
          (f) => f.description === prev.description && f.severity === prev.severity,
        );
        if (addressed) {
          ctx.log(`Previous finding addressed: ${prev.description.slice(0, 80)}`);
        }
      }
    }

    const autoFixable = findings.some((f) => f.action === "auto-fix");
    const needsApproval = FindingClassifier.hasAskUserFindings(findings);

    return {
      needsApproval,
      autoFixable,
      findings,
      exitCode: gateResult.passed ? 0 : 1,
      skipped: false,
      skipRemaining: false,
    };
  }
}
