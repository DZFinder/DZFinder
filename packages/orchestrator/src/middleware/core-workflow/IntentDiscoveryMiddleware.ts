import { CoreWorkflowMiddleware, type BeforeAgentResult } from "../CoreWorkflowMiddleware.ts";
import type { MiddlewareContext } from "../AgentMiddleware.ts";
import { PipelineState } from "../PipelineState.ts";

const SKIP_INTENTS = new Set(["SKILL_MANAGEMENT", "GENERAL_CHAT"]);

export class IntentDiscoveryMiddleware extends CoreWorkflowMiddleware {
  readonly name = "core-intent-discovery";
  readonly phaseName = "intent-discovery";
  readonly hook = "before_agent" as const;

  async beforeAgent(ctx: MiddlewareContext, state: PipelineState): Promise<BeforeAgentResult> {
    if (state.isPhaseComplete("intent-discovery")) {
      return { directives: [], blocked: false };
    }

    if (!state.shouldRunIntentDiscovery()) {
      state.markPhase("intent-discovery", true, true, "Not applicable for this complexity or rationale not complete");
      return { directives: [], blocked: false };
    }

    if (ctx.intent && SKIP_INTENTS.has(ctx.intent) && state.complexity === "simple") {
      state.markPhase("intent-discovery", true, true, "Intent does not require discovery");
      return { directives: [], blocked: false };
    }

    if (!state.rationaleComplete) {
      return { directives: [], blocked: true, blockReason: "Intent discovery requires rationale to be completed first. Complete the rationale analysis (five-point analysis with A/B/C/D options) before proceeding." };
    }

    if (!state.planValidated) {
      const directive = this.buildDiscoveryDirective(state);
      return { directives: [directive], blocked: true, blockReason: "No validated plan exists. Ask clarifying questions ONE AT A TIME, present 2-3 approaches, and obtain user approval before any implementation." };
    }

    state.markPhase("intent-discovery", true);
    return { directives: [], blocked: false };
  }

  private buildDiscoveryDirective(state: PipelineState): string {
    const domain = state.domain ?? "general";
    const yoloNote = state.yoloMode
      ? "\nYOLO MODE: Present the full plan in one pass without per-section confirmation, but still present A/B/C approach options for the user to choose."
      : "";

    return `MANDATORY INTENT DISCOVERY${yoloNote}

NO IMPLEMENTATION WITHOUT A VALIDATED PLAN. This is non-negotiable.

Follow this protocol:

1. SURVEY — Examine existing files, data, and recent changes relevant to the task.
2. ASK — Ask ONE question at a time (prefer multiple choice). Focus on:
   - Purpose: What problem does this solve?
   - Constraints: What are the hard limits?
   - Success criteria: How will you know this worked?
   - Scope: One-time or repeatable? Who else needs this?
3. PRESENT APPROACHES — After gathering context, present 2-3 labeled approaches:
   A) [Approach Name] (mark recommended with ⭐)
      - Pros: [list]
      - Cons: [list]
      - Effort: [classification]
   B) [Approach Name]
      - Pros/Cons/Effort
   C) [Approach Name] (if applicable)
      - Pros/Cons/Effort
4. PRESENT PLAN — After the user selects an approach, present the execution plan.
5. GET APPROVAL — Wait for explicit user sign-off before implementing.

DOMAIN-SPECIFIC GUIDANCE (${domain.toUpperCase()}):
${this.getDomainGuidance(domain)}

PROHIBITED:
- Implementing anything before the plan is approved
- Asking multiple questions in one message
- Presenting only one approach (always 2-3 with trade-offs)
- Treating user approval as a rubber stamp`;
  }

  private getDomainGuidance(domain: string): string {
    const guides: Record<string, string> = {
      code: "Check existing codebase patterns, testing strategy, and performance requirements.",
      document: "Identify target audience, format requirements, and existing templates.",
      battery: "Verify cell chemistry, test protocol standards, equipment availability, and acceptance criteria.",
      devops: "Confirm infrastructure, deployment target, monitoring, and rollback procedures.",
      research: "Clarify research question, source requirements, and rigor level.",
      platform: "Verify current configuration and integration requirements.",
      general: "Clarify the core objective and constraints.",
    };
    return guides[domain] ?? "Clarify the core objective and constraints.";
  }
}
