import { AnalysisStep, type AnalysisStepResult } from "../Step.ts";
import type { AnalysisContext, PlanStep } from "../types.ts";
import { generateText } from "../llm-utils.ts";

/**
 * IncrementalPlannerStep generates ONE plan step at a time.
 * 
 * Key insight: Planning one step, executing it, then deciding the next step
 * prevents compounding errors across a broken multi-step plan.
 */
export class IncrementalPlannerStep extends AnalysisStep {
  readonly name = "plan" as const;
  
  async execute(ctx: AnalysisContext): Promise<AnalysisStepResult> {
    const isFirstStep = ctx.planSteps.length === 0;
    
    ctx.log(`[Plan] Generating ${isFirstStep ? "initial" : "next"} plan step...`);
    
    try {
      const userPrompt = isFirstStep
        ? this.buildInitialPlanPrompt(ctx)
        : this.buildNextPlanPrompt(ctx);
      
      const response = await generateText(ctx.provider, {
        systemPrompt: this.getSystemPrompt(),
        userPrompt,
        temperature: 0.3,
        maxTokens: 1000,
      });
      
      const planDescription = this.extractPlanText(response);
      
      if (!planDescription) {
        return {
          success: false,
          continueLoop: false,
          error: "Failed to generate plan step",
        };
      }
      
      const newStep: PlanStep = {
        index: ctx.planSteps.length,
        description: planDescription,
        status: "pending",
      };
      
      ctx.planSteps.push(newStep);
      
      ctx.log(`[Plan] Step ${newStep.index + 1}: ${planDescription.substring(0, 100)}...`);
      
      return {
        success: true,
        continueLoop: true,
        data: { step: newStep },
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
    return `You are an expert data analyst.
Your task is to plan data analysis steps to answer questions about the given data.

Rules:
- Suggest ONE simple, focused step at a time
- Each step should be independently executable
- Be specific about which data files and columns to use
- Consider data quality issues in your planning
- Your response should contain ONLY the step description, no explanations`;
  }
  
  private buildInitialPlanPrompt(ctx: AnalysisContext): string {
    const dataDescriptions = this.formatDataDescriptions(ctx);
    
    return `# Question
${ctx.question}

# Available Data
${dataDescriptions}

# Task
Suggest your very first step to answer the question above.
Your first step does not need to fully answer the question.
Propose a simple initial step that acts as a good starting point.

Respond with ONLY the step description.`;
  }
  
  private buildNextPlanPrompt(ctx: AnalysisContext): string {
    const dataDescriptions = this.formatDataDescriptions(ctx);
    const planHistory = this.formatPlanHistory(ctx);
    const results = this.formatExecutionResults(ctx);
    
    return `# Question
${ctx.question}

# Available Data
${dataDescriptions}

# Current Plan
${planHistory}

# Results from Current Plan
${results}

# Task
Suggest the next step to answer the question above.
Your next step does not need to fully answer the question, but if only a final simple step remains, you may suggest it.
Propose a simple next step that builds on what we have learned.

Respond with ONLY the step description.`;
  }
  
  private formatDataDescriptions(ctx: AnalysisContext): string {
    const parts: string[] = [];
    
    for (const [filePath, desc] of ctx.dataDescriptions) {
      const fileName = filePath.split(/[/\\]/).pop() ?? filePath;
      let summary = `## ${fileName}\n`;
      
      if (desc.columns?.length) {
        summary += `Columns (${desc.columns.length}): ${desc.columns.map(c => c.name).join(", ")}\n`;
      }
      if (desc.rowCount !== undefined) {
        summary += `Rows: ${desc.rowCount}\n`;
      }
      if (desc.statistics) {
        const stats = desc.statistics;
        const numericCols = Object.keys(stats).filter(
          k => stats[k]?.mean !== undefined
        );
        if (numericCols.length > 0) {
          summary += `Numeric columns: ${numericCols.join(", ")}\n`;
        }
      }
      if (desc.schema) {
        summary += `Schema: ${desc.schema.substring(0, 500)}\n`;
      }
      if (desc.errors?.length) {
        summary += `Errors: ${desc.errors.join("; ")}\n`;
      }
      
      parts.push(summary);
    }
    
    return parts.join("\n");
  }
  
  private formatPlanHistory(ctx: AnalysisContext): string {
    return ctx.planSteps
      .map((step, i) => `${i + 1}. ${step.description}`)
      .join("\n");
  }
  
  private formatExecutionResults(ctx: AnalysisContext): string {
    const executedSteps = ctx.planSteps.filter(s => s.executionResult);
    
    if (executedSteps.length === 0) {
      return "No results yet.";
    }
    
    return executedSteps
      .map(step => {
        const result = step.executionResult!;
        if (result.error) {
          return `Step ${step.index + 1} Error: ${result.error}`;
        }
        return `Step ${step.index + 1} Output:\n${result.stdout.substring(0, 2000)}`;
      })
      .join("\n\n");
  }
  
  private extractPlanText(text: string): string {
    // Remove any markdown formatting or numbering
    return text
      .replace(/^#+\s*/gm, "")
      .replace(/^\d+\.\s*/gm, "")
      .replace(/^-\s*/gm, "")
      .trim();
  }
}