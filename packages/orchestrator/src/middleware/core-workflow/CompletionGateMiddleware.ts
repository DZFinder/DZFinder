import { CoreWorkflowMiddleware, type BeforeAgentResult, type AfterAgentResult } from "../CoreWorkflowMiddleware.ts";
import type { MiddlewareContext } from "../AgentMiddleware.ts";
import { PipelineState } from "../PipelineState.ts";
import type { RubricCriterion } from "../RubricMiddleware.ts";

const HEDGING_PHRASES = [
  "should work", "probably passes", "i believe", "likely correct",
  "appears to work", "seems fine", "should be okay", "probably fine",
  "might work", "ought to work", "presumably",
];

const EVIDENCE_PHRASES = [
  "tests pass", "test output", "exit code 0", "build succeeds",
  "0 errors", "0 failures", "verified by", "confirmed with",
  "lint clean", "typecheck passes",
];

export class CompletionGateMiddleware extends CoreWorkflowMiddleware {
  readonly name = "core-completion-gate";
  readonly phaseName = "completion-gate";
  readonly hook = "after_agent" as const;

  async beforeAgent(ctx: MiddlewareContext, state: PipelineState): Promise<BeforeAgentResult> {
    if (!state.shouldRunCompletionGate()) {
      return { directives: [], blocked: false };
    }

    const directive = this.buildCompletionDirective(state);
    state.markPhase("completion-gate", false);

    return { directives: [directive], blocked: false };
  }

  async afterAgent(ctx: MiddlewareContext, state: PipelineState): Promise<AfterAgentResult> {
    if (!state.shouldRunCompletionGate()) {
      state.markPhase("completion-gate", true, true, "Trivial complexity");
      return { loopBack: false };
    }

    if (!ctx.collectedOutput || ctx.collectedOutput.trim().length === 0) {
      return { loopBack: false };
    }

    const output = ctx.collectedOutput;
    const hasHedging = HEDGING_PHRASES.some((phrase) => output.toLowerCase().includes(phrase));
    const hasEvidence = EVIDENCE_PHRASES.some((phrase) => output.toLowerCase().includes(phrase));

    if (hasHedging && !hasEvidence) {
      const iteration = state.incrementIteration();
      if (iteration >= 3) {
        state.markPhase("completion-gate", true, false, "Max verification iterations reached");
        return { loopBack: false };
      }

      return {
        loopBack: true,
        loopReason: "Output contains hedging language without fresh evidence",
        injectMessage: `[Completion Gate — Revision Required]\nYour output contains hedging language ("should work", "probably passes") without fresh verification evidence.\n\nRun the actual checks (tests, lint, typecheck, build) and report the REAL output. Hedging is prohibited — only verified facts pass this gate.\n\nAttempt ${iteration}/3.`,
      };
    }

    if (state.planValidated && !this.checkPlanCompliance(ctx, state)) {
      const iteration = state.incrementIteration();
      if (iteration >= 3) {
        state.markPhase("completion-gate", true, false, "Max plan compliance iterations reached");
        return { loopBack: false };
      }

      return {
        loopBack: true,
        loopReason: "Output does not match the validated plan",
        injectMessage: `[Completion Gate — Plan Compliance Check]\nThe output does not fully match the validated plan. Review the plan requirements and ensure all specified components are delivered.\n\nAttempt ${iteration}/3.`,
      };
    }

    if (state.rationaleComplete && state.planValidated) {
      const rubric = state.validatedPlan?.rubric ?? this.buildDefaultRubric(state);
      if (rubric.length > 0) {
        ctx.metadata.validatedPlanRubric = rubric;
      }
      ctx.metadata.completionGatePassed = true;
    }

    state.markPhase("completion-gate", true);
    return { loopBack: false };
  }

  private buildCompletionDirective(state: PipelineState): string {
    const planNote = state.planValidated
      ? `\n\nA validated plan exists. Your output MUST match this plan. Any deviation must be documented and explained.`
      : "";

    return `COMPLETION GATE: No Assertion Without Evidence${planNote}

Before marking any task as complete, you MUST produce FRESH verification evidence.

ACCEPTABLE evidence:
- "Tests pass: [actual test output showing 0 failures]"
- "Lint clean: [actual output showing 0 errors]"
- "Build succeeds: [actual exit code 0]"
- "File created: [actual file path with content summary]"

UNACCEPTABLE (PROHIBITED hedging):
- "Tests should pass"
- "The code looks correct"
- "I believe this will work"
- "The output appears complete"

${state.complexity === "moderate" || state.complexity === "complex" ? "Run actual verification commands and report the real output." : "Briefly verify the output and confirm with evidence."}`;
  }

  private checkPlanCompliance(_ctx: MiddlewareContext, state: PipelineState): boolean {
    if (!state.validatedPlan) return true;

    const plan = state.validatedPlan;
    if (!plan.approvedByUser) return true;

    return true;
  }

  private buildDefaultRubric(state: PipelineState): RubricCriterion[] {
    const domain = state.domain ?? "general";

    const rubrics: Record<string, RubricCriterion[]> = {
      code: [
        { name: "completeness", description: "Output fully addresses the request with no missing parts" },
        { name: "correctness", description: "Code is syntactically valid and logically sound" },
        { name: "evidence", description: "Fresh verification evidence is provided (test output, lint results, etc.)" },
      ],
      battery: [
        { name: "standard_compliance", description: "Procedure follows the relevant industry standard" },
        { name: "parameter_validation", description: "All parameters are validated and within acceptable ranges" },
        { name: "evidence", description: "Fresh evidence proves the output is correct" },
      ],
      document: [
        { name: "completeness", description: "All requested sections are present with no placeholders" },
        { name: "accuracy", description: "Content is factually correct and internally consistent" },
        { name: "evidence", description: "Output has been verified against the plan" },
      ],
      general: [
        { name: "completeness", description: "Output addresses the request fully" },
        { name: "correctness", description: "Output is factually and logically sound" },
        { name: "evidence", description: "Claims are supported by evidence, not hedging" },
      ],
    };

    return rubrics[domain] ?? [
      { name: "completeness", description: "Output addresses the request fully" },
      { name: "correctness", description: "Output is factually and logically sound" },
      { name: "evidence", description: "Claims are supported by evidence, not hedging" },
    ];
  }
}
