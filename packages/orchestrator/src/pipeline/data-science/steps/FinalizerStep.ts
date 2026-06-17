import { AnalysisStep, type AnalysisStepResult } from "../Step.ts";
import type { AnalysisContext } from "../types.ts";
import { generateText } from "../llm-utils.ts";

/**
 * FinalizerStep synthesizes all execution results into the final answer.
 */
export class FinalizerStep extends AnalysisStep {
  readonly name = "finalize" as const;
  
  async execute(ctx: AnalysisContext): Promise<AnalysisStepResult> {
    ctx.log(`[Finalize] Synthesizing final answer...`);
    
    try {
      const answer = await generateText(ctx.provider, {
        systemPrompt: this.getSystemPrompt(),
        userPrompt: this.buildFinalizationPrompt(ctx),
        temperature: 0.3,
        maxTokens: 4000,
      });
      
      if (!answer) {
        return {
          success: false,
          continueLoop: false,
          error: "Failed to generate final answer",
        };
      }
      
      ctx.log(`[Finalize] Answer generated (${answer.length} chars)`);
      
      return {
        success: true,
        continueLoop: false,
        data: { answer },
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
    return `You are an expert data analyst providing final answers to data analysis questions.

Rules:
- Base your answer ONLY on the execution results provided
- Include relevant statistics, numbers, and findings
- Be precise and avoid vague statements
- If the data reveals limitations, mention them
- Format appropriately (tables, lists, prose as needed)`;
  }
  
  private buildFinalizationPrompt(ctx: AnalysisContext): string {
    const dataInfo = Array.from(ctx.dataDescriptions.entries())
      .map(([p, d]) => `- ${p.split(/[/\\]/).pop()} (${d.rowCount ?? "?"} rows)`)
      .join("\n");
    
    const planHistory = ctx.planSteps
      .filter(s => s.status === "executed")
      .map((s, i) => `${i + 1}. ${s.description}`)
      .join("\n");
    
    const results = ctx.planSteps
      .filter(s => s.executionResult?.exitCode === 0)
      .map(s => `### Step ${s.index + 1}:\n\`\`\`\n${s.executionResult!.stdout}\n\`\`\``)
      .join("\n\n");
    
    return `# Original Question
${ctx.question}

# Data Analyzed
${dataInfo}

# Analysis Plan
${planHistory}

# Execution Results
${results || "No results."}

# Task
Synthesize the execution results into a comprehensive answer.`;
  }
}