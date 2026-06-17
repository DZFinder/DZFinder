import { CoreWorkflowMiddleware, type BeforeAgentResult } from "../CoreWorkflowMiddleware.ts";
import type { MiddlewareContext } from "../AgentMiddleware.ts";
import { PipelineState } from "../PipelineState.ts";

const RATIONALE_SKIP_INTENTS = new Set(["SKILL_MANAGEMENT"]);

export class RationaleMiddleware extends CoreWorkflowMiddleware {
  readonly name = "core-rationale";
  readonly phaseName = "rationale";
  readonly hook = "before_agent" as const;

  async beforeAgent(ctx: MiddlewareContext, state: PipelineState): Promise<BeforeAgentResult> {
    if (state.isPhaseComplete("rationale")) {
      return { directives: [], blocked: false };
    }

    if (!state.shouldRunRationale()) {
      state.markPhase("rationale", true, true, "Complexity too low or rationale not applicable");
      return { directives: [], blocked: false };
    }

    if (ctx.intent && RATIONALE_SKIP_INTENTS.has(ctx.intent)) {
      state.markPhase("rationale", true, true, "Intent does not require rationale");
      return { directives: [], blocked: false };
    }

    if (state.complexity === "simple") {
      const directive = this.buildQuickRationaleDirective();
      return { directives: [directive], blocked: false };
    }

    if (!state.rationaleComplete) {
      const directive = this.buildFullRationaleDirective(state.yoloMode);
      return { directives: [directive], blocked: true, blockReason: "Rationale analysis has not been completed. Present the five-point analysis with A/B/C/D options before proceeding with any implementation." };
    }

    state.markPhase("rationale", true);
    return { directives: [], blocked: false };
  }

  private buildQuickRationaleDirective(): string {
    return `QUICK RATIONALE CHECK (simple task):
Before proceeding, briefly assess:
1. Is this the right thing to do?
2. Are there simpler alternatives?
If confident, proceed. If uncertain, present options A) Do it B) Simplify C) Skip.`;
  }

  private buildFullRationaleDirective(yoloMode: boolean): string {
    const yoloNote = yoloMode
      ? "\nYOLO MODE: Compress the analysis but still present A/B/C/D options. The user must choose."
      : "";

    return `MANDATORY RATIONALE ANALYSIS${yoloNote}

You MUST complete a five-point rationale analysis BEFORE taking any implementation action:

1. REALITY CHECK — What specific problem does this solve? Is this a real pain point or hypothetical?
2. EFFORT ANALYSIS — Classify as: Trivial (minutes), Moderate (hours), Substantial (days), Massive (weeks). Include verification, documentation, and review time. Multiply initial estimate by 2.5.
3. ALTERNATIVE PATHS — Search for existing tools, libraries, services, or patterns that already solve this. Is there a 10% effort path that delivers 80% of the value?
4. SENIOR PRACTITIONER PERSPECTIVE — What hidden costs exist? What will bite in 6 months? Is this solving a symptom or root cause?
5. DECISION POINT — Present these options:
   A) Do as requested — [effort], [trade-off]
   B) Simplified version — [what you keep, what you cut]
   C) Existing alternative — [name, coverage, trade-off]
   D) Skip or defer — [why this might be the right call]

After presenting options, recommend ONE with clear reasoning. Wait for the user to select before proceeding.

PROHIBITED: Proceeding with implementation before the user selects an option.`;
  }
}
