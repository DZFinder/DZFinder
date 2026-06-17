import { AnalysisStep, type AnalysisStepResult } from "../Step.ts";
import type { AnalysisContext, RouteDecision } from "../types.ts";
import { generateText } from "../llm-utils.ts";

/**
 * PlanRouterStep decides how to refine the plan when verification fails.
 */
export class PlanRouterStep extends AnalysisStep {
  readonly name = "route" as const;
  
  async execute(ctx: AnalysisContext): Promise<AnalysisStepResult> {
    ctx.log(`[Route] Deciding how to refine plan...`);
    
    try {
      const response = await generateText(ctx.provider, {
        systemPrompt: this.getSystemPrompt(),
        userPrompt: this.buildRoutingPrompt(ctx),
        temperature: 0.2,
        maxTokens: 300,
      });
      
      const decision = this.parseDecision(response, ctx);
      
      if (decision.action === "add_step") {
        ctx.log(`[Route] Decision: Add new step`);
      } else {
        ctx.log(`[Route] Decision: Replace step ${decision.stepIndex + 1}`);
        this.removeStepsFrom(ctx, decision.stepIndex);
      }
      
      ctx.currentIteration++;
      
      return {
        success: true,
        continueLoop: true,
        data: { decision },
      };
      
    } catch (err) {
      return {
        success: false,
        continueLoop: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
  
  private getSystemPrompt(): string {
    return `You are an expert data analyst deciding how to refine an analysis plan.

Respond in this exact format:
DECISION: [Add Step / Replace Step N]
REASON: [Brief explanation]

Rules:
- Choose "Replace Step N" if a specific step produced wrong results
- Choose "Add Step" if the plan is correct but incomplete`;
  }
  
  private buildRoutingPrompt(ctx: AnalysisContext): string {
    const planHistory = ctx.planSteps.map((s, i) => `${i + 1}. [${s.status}] ${s.description}`).join("\n");
    const results = ctx.planSteps
      .map(s => {
        if (!s.executionResult) return `Step ${s.index + 1}: Not executed`;
        if (s.executionResult.exitCode !== 0) return `Step ${s.index + 1}: ERROR`;
        return `Step ${s.index + 1}: ${s.executionResult.stdout.substring(0, 500)}`;
      })
      .join("\n\n");
    const lastVerification = ctx.verificationHistory[ctx.verificationHistory.length - 1];
    
    return `# Original Question
${ctx.question}

# Current Plan
${planHistory}

# Execution Results
${results}

# Why Plan is Insufficient
${lastVerification?.reasoning ?? "Unknown"}

# Task
Decide whether to ADD a new step or REPLACE an existing step (1 to ${ctx.planSteps.length}).`;
  }
  
  private parseDecision(text: string, ctx: AnalysisContext): RouteDecision {
    const replaceMatch = text.match(/Replace\s+Step\s+(\d+)/i);
    
    if (replaceMatch && replaceMatch[1]) {
      const stepIndex = parseInt(replaceMatch[1], 10) - 1;
      if (stepIndex >= 0 && stepIndex < ctx.planSteps.length) {
        const reasonMatch = text.match(/REASON:\s*(.+)/is);
        return {
          action: "replace_step",
          stepIndex,
          reason: reasonMatch?.[1]?.trim() ?? "Step needs correction",
        };
      }
    }
    
    return { action: "add_step" };
  }
  
  private removeStepsFrom(ctx: AnalysisContext, fromIndex: number): void {
    for (let i = fromIndex; i < ctx.planSteps.length; i++) {
      const step = ctx.planSteps[i];
      if (step) step.status = "replaced";
    }
    ctx.planSteps.length = fromIndex;
    ctx.log(`[Route] Removed steps from ${fromIndex + 1}. Plan now has ${ctx.planSteps.length} steps.`);
  }
}