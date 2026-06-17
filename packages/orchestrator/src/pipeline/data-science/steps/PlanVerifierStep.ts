import { AnalysisStep, type AnalysisStepResult } from "../Step.ts";
import type { AnalysisContext, VerificationResult } from "../types.ts";
import { generateText } from "../llm-utils.ts";

/**
 * PlanVerifierStep determines if the current plan is sufficient to answer the question.
 */
export class PlanVerifierStep extends AnalysisStep {
  readonly name = "verify" as const;
  
  async execute(ctx: AnalysisContext): Promise<AnalysisStepResult> {
    ctx.log(`[Verify] Checking if plan is sufficient (iteration ${ctx.currentIteration})...`);
    
    try {
      const response = await generateText(ctx.provider, {
        systemPrompt: this.getSystemPrompt(),
        userPrompt: this.buildVerificationPrompt(ctx),
        temperature: 0.1,
        maxTokens: 500,
      });
      
      const verification = this.parseVerification(response);
      ctx.verificationHistory.push(verification);
      
      ctx.log(`[Verify] Decision: ${verification.decision} (confidence: ${verification.confidence})`);
      
      if (verification.decision === "sufficient") {
        return {
          success: true,
          continueLoop: false,
          data: { verification },
        };
      }
      
      if (ctx.currentIteration >= ctx.maxIterations) {
        ctx.log(`[Verify] Max iterations reached. Forcing completion.`);
        return {
          success: true,
          continueLoop: false,
          data: { verification, forcedStop: true },
        };
      }
      
      return {
        success: true,
        continueLoop: true,
        data: { verification },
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
    return `You are an expert data analyst evaluating whether an analysis plan is complete.

Respond in this exact format:
DECISION: [Yes/No]
CONFIDENCE: [0.0-1.0]
REASONING: [Brief explanation]

Rules:
- Answer "Yes" ONLY if the question can be fully answered from the execution results
- Answer "No" if more analysis is needed
- Be strict - partial answers are not sufficient`;
  }
  
  private buildVerificationPrompt(ctx: AnalysisContext): string {
    const planHistory = ctx.planSteps.map((s, i) => `${i + 1}. [${s.status}] ${s.description}`).join("\n");
    const results = ctx.planSteps
      .filter(s => s.executionResult?.exitCode === 0)
      .map(s => `Step ${s.index + 1}:\n${s.executionResult!.stdout.substring(0, 2000)}`)
      .join("\n\n");
    
    return `# Original Question
${ctx.question}

# Executed Plan
${planHistory}

# Execution Results
${results || "No results yet."}

# Task
Verify whether the current plan and its execution results are SUFFICIENT to answer the original question.`;
  }
  
  private parseVerification(text: string): VerificationResult {
    const decisionMatch = text.match(/DECISION:\s*(Yes|No)/i);
    const decision = decisionMatch?.[1]?.toLowerCase() === "yes" ? "sufficient" : "insufficient";
    
    const confidenceMatch = text.match(/CONFIDENCE:\s*([\d.]+)/i);
    const confidenceValue = confidenceMatch?.[1];
    const confidence = confidenceValue ? Math.min(1, Math.max(0, parseFloat(confidenceValue))) : 0.5;
    
    const reasoningMatch = text.match(/REASONING:\s*(.+)/is);
    const reasoning = reasoningMatch?.[1]?.trim() ?? text;
    
    return { decision, confidence, reasoning };
  }
}