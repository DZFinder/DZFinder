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
 * DebuggerStep fixes code execution errors.
 */
export class DebuggerStep extends AnalysisStep {
  readonly name = "debug" as const;
  
  private attemptCount = 0;
  
  async execute(ctx: AnalysisContext): Promise<AnalysisStepResult> {
    const currentStep = ctx.planSteps[ctx.planSteps.length - 1];
    
    if (!currentStep?.code || !currentStep.executionResult?.error) {
      return {
        success: true,
        continueLoop: true,
        data: { noDebugNeeded: true },
      };
    }
    
    this.attemptCount++;
    
    if (this.attemptCount > ctx.config.maxDebugAttempts) {
      ctx.log(`[Debug] Max attempts (${ctx.config.maxDebugAttempts}) reached.`);
      return {
        success: false,
        continueLoop: false,
        error: `Failed to fix code after ${ctx.config.maxDebugAttempts} attempts`,
      };
    }
    
    ctx.log(`[Debug] Attempt ${this.attemptCount}/${ctx.config.maxDebugAttempts}...`);
    
    try {
      const summarizedError = await this.summarizeError(currentStep.executionResult.error, ctx);
      const fixedCode = await this.generateFix(currentStep.code, summarizedError, ctx);
      
      if (!fixedCode) {
        return {
          success: false,
          continueLoop: true,
          error: "Failed to generate fix",
        };
      }
      
      ctx.log(`[Debug] Executing fixed code...`);
      currentStep.code = fixedCode;
      const result = await this.executeCode(fixedCode, ctx);
      currentStep.executionResult = result;
      
      if (result.exitCode !== 0) {
        ctx.log(`[Debug] Fix failed: ${result.error?.substring(0, 100)}`);
        return {
          success: false,
          continueLoop: true,
          error: result.error,
        };
      }
      
      ctx.log(`[Debug] Fix successful!`);
      currentStep.status = "executed";
      this.attemptCount = 0;
      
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
  
  private async summarizeError(error: string, ctx: AnalysisContext): Promise<string> {
    if (error.length < 500) {
      return error;
    }
    
    const response = await generateText(ctx.provider, {
      userPrompt: `Summarize this Python error, keeping the key information (error type, line number, message):

${error}

Provide a concise summary (max 300 chars).`,
      temperature: 0,
      maxTokens: 200,
    });
    
    return response || error.substring(0, 500);
  }
  
  private async generateFix(code: string, error: string, ctx: AnalysisContext): Promise<string | null> {
    const response = await generateText(ctx.provider, {
      systemPrompt: `You are an expert Python debugger.
Fix the code error and return the corrected code.

Rules:
- Return ONLY the corrected Python code in a code block
- Do NOT use try/except to suppress errors
- Fix the root cause, not the symptom
- Preserve the original intent of the code`,
      userPrompt: `# Code with error:
\`\`\`python
${code}
\`\`\`

# Error:
${error}

# Task
Fix the error and provide the corrected code.`,
      temperature: 0.1,
      maxTokens: 4000,
    });
    
    return extractPythonCode(response);
  }
  
  private async executeCode(code: string, ctx: AnalysisContext): Promise<ExecutionResult> {
    const tempDir = path.join(os.tmpdir(), "agentix-analysis");
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, `debug_${Date.now()}.py`);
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
  
  reset(): void {
    this.attemptCount = 0;
  }
}