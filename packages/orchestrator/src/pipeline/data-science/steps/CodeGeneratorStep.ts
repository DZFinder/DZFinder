import { AnalysisStep, type AnalysisStepResult } from "../Step.ts";
import type { AnalysisContext, ExecutionResult } from "../types.ts";
import { generateText, extractPythonCode } from "../llm-utils.ts";
import { execFile } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";

const execFileAsync = promisify(execFile);

/**
 * CodeGeneratorStep generates and executes Python code for the current plan step.
 */
export class CodeGeneratorStep extends AnalysisStep {
  readonly name = "code" as const;
  
  async execute(ctx: AnalysisContext): Promise<AnalysisStepResult> {
    const currentStep = ctx.planSteps[ctx.planSteps.length - 1];
    
    if (!currentStep) {
      return {
        success: false,
        continueLoop: false,
        error: "No plan step to implement",
      };
    }
    
    ctx.log(`[Code] Generating code for step ${currentStep.index + 1}...`);
    
    try {
      const userPrompt = this.buildCodePrompt(ctx, currentStep);
      
      const response = await generateText(ctx.provider, {
        systemPrompt: this.getSystemPrompt(),
        userPrompt,
        temperature: 0.2,
        maxTokens: 4000,
      });
      
      const code = extractPythonCode(response);
      
      if (!code) {
        return {
          success: false,
          continueLoop: true,
          error: "Failed to generate valid Python code",
        };
      }
      
      currentStep.code = code;
      
      ctx.log(`[Code] Executing code (${code.split("\n").length} lines)...`);
      const result = await this.executeCode(code, ctx);
      
      currentStep.executionResult = result;
      currentStep.status = result.exitCode === 0 ? "executed" : "pending";
      
      if (result.exitCode !== 0) {
        ctx.log(`[Code] Execution failed: ${result.error?.substring(0, 200)}`);
        return {
          success: false,
          continueLoop: true,
          error: result.error,
          data: { needsDebug: true, result },
        };
      }
      
      ctx.log(`[Code] Execution successful. Output: ${result.stdout.substring(0, 200)}...`);
      
      return {
        success: true,
        continueLoop: true,
        data: { result },
      };
      
    } catch (err) {
      return {
        success: false,
        continueLoop: true,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
  
  private getSystemPrompt(): string {
    return `You are an expert data analyst and Python programmer.
Generate clean, efficient Python code to implement data analysis tasks.

Rules:
- Use pandas, numpy, scipy, and standard data science libraries
- Print results clearly using print() statements
- Handle missing data appropriately
- Include comments for complex logic
- The code must be self-contained and executable as-is
- Do NOT use try/except blocks - let errors surface for debugging
- All data files are relative to the working directory

Your response should contain ONLY a Python code block.`;
  }
  
  private buildCodePrompt(ctx: AnalysisContext, step: import("../types.ts").PlanStep): string {
    const dataDescriptions = this.formatDataDescriptions(ctx);
    const baseCode = this.getBaseCode(ctx);
    const previousResults = this.formatPreviousResults(ctx);
    
    if (ctx.planSteps.length === 1) {
      return `# Available Data
${dataDescriptions}

# Plan Step to Implement
${step.description}

# Task
Implement the plan step with the available data.
Your response should be a single Python code block.`;
    }
    
    return `# Available Data
${dataDescriptions}

# Base Code (from previous steps)
\`\`\`python
${baseCode}
\`\`\`

# Previous Results
${previousResults}

# Current Plan Step to Implement
${step.description}

# Task
Implement the current plan step, building on the base code.
Your response should be a single Python code block.`;
  }
  
  private formatDataDescriptions(ctx: AnalysisContext): string {
    const parts: string[] = [];
    
    for (const [filePath, desc] of ctx.dataDescriptions) {
      const fileName = filePath.split(/[/\\]/).pop() ?? filePath;
      let summary = `## ${fileName}\n`;
      summary += `Path: ${filePath}\n`;
      
      if (desc.columns?.length) {
        summary += `Columns: ${desc.columns.map(c => `${c.name} (${c.dtype})`).join(", ")}\n`;
      }
      if (desc.rowCount !== undefined) {
        summary += `Rows: ${desc.rowCount}\n`;
      }
      
      parts.push(summary);
    }
    
    return parts.join("\n");
  }
  
  private getBaseCode(ctx: AnalysisContext): string {
    const executedSteps = ctx.planSteps.filter(s => s.status === "executed" && s.code);
    
    if (executedSteps.length === 0) {
      return "# No previous code";
    }
    
    return executedSteps.map(s => s.code).join("\n\n");
  }
  
  private formatPreviousResults(ctx: AnalysisContext): string {
    const executed = ctx.planSteps.filter(s => s.executionResult?.exitCode === 0);
    
    if (executed.length === 0) {
      return "No previous results.";
    }
    
    return executed
      .map(s => `Step ${s.index + 1}: ${s.executionResult!.stdout.substring(0, 1000)}`)
      .join("\n\n");
  }
  
  private async executeCode(code: string, ctx: AnalysisContext): Promise<ExecutionResult> {
    const tempDir = path.join(os.tmpdir(), "agentix-analysis");
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, `analysis_${Date.now()}.py`);
    await fs.writeFile(scriptPath, code, "utf-8");
    
    const startTime = Date.now();
    
    try {
      const { stdout, stderr } = await execFileAsync(
        ctx.config.pythonPath,
        [scriptPath],
        {
          timeout: ctx.config.timeoutMs,
          maxBuffer: 50 * 1024 * 1024,
          cwd: ctx.workDir,
        }
      );
      
      return {
        stdout,
        stderr,
        exitCode: 0,
        durationMs: Date.now() - startTime,
      };
      
    } catch (err: any) {
      return {
        stdout: err.stdout ?? "",
        stderr: err.stderr ?? "",
        exitCode: err.code ?? 1,
        durationMs: Date.now() - startTime,
        error: err.stderr || err.message,
      };
    } finally {
      await fs.unlink(scriptPath).catch(() => {});
    }
  }
}