import { AnalysisStep, type AnalysisStepResult } from "../Step.ts";
import type { AnalysisContext, DataDescription } from "../types.ts";
import { AnalyzerRegistry, getFileInfo } from "../analyzers/index.ts";
import { execFile } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";

const execFileAsync = promisify(execFile);

/**
 * DataAnalyzerStep profiles all data files before any planning begins.
 * 
 * This is the most critical step - it creates a grounded understanding of
 * the data that all subsequent planning is based on.
 */
export class DataAnalyzerStep extends AnalysisStep {
  readonly name = "analyze" as const;
  
  private registry = new AnalyzerRegistry();
  
  async execute(ctx: AnalysisContext): Promise<AnalysisStepResult> {
    ctx.log(`[Analyze] Profiling ${ctx.dataFiles.length} data files...`);
    
    const descriptions = new Map<string, DataDescription>();
    const errors: string[] = [];
    
    for (const fileInfo of ctx.dataFiles) {
      try {
        ctx.log(`[Analyze] Processing: ${path.basename(fileInfo.path)}`);
        
        const analyzer = this.registry.get(fileInfo.format);
        if (!analyzer) {
          ctx.log(`[Analyze] No analyzer for format: ${fileInfo.format}`);
          descriptions.set(fileInfo.path, {
            fileInfo,
            errors: [`Unsupported format: ${fileInfo.format}`],
          });
          continue;
        }
        
        // Generate and execute profile script
        const script = analyzer.generateProfileScript(fileInfo.path);
        const description = await this.executeProfileScript(script, fileInfo, ctx);
        
        descriptions.set(fileInfo.path, description);
        
        if (description.errors?.length) {
          ctx.log(`[Analyze] Errors for ${path.basename(fileInfo.path)}: ${description.errors.join(", ")}`);
        } else {
          const summary = this.summarizeDescription(description);
          ctx.log(`[Analyze] ${path.basename(fileInfo.path)}: ${summary}`);
        }
        
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        errors.push(`${fileInfo.path}: ${errorMsg}`);
        descriptions.set(fileInfo.path, {
          fileInfo,
          errors: [errorMsg],
        });
      }
    }
    
    // Update context with descriptions
    for (const [path, desc] of descriptions) {
      ctx.dataDescriptions.set(path, desc);
    }
    
    ctx.log(`[Analyze] Completed. ${descriptions.size} files profiled, ${errors.length} errors.`);
    
    return {
      success: errors.length < ctx.dataFiles.length, // Success if at least one file profiled
      continueLoop: true,
      data: { descriptions: Object.fromEntries(descriptions) },
    };
  }
  
  private async executeProfileScript(
    script: string,
    fileInfo: import("../types.ts").DataFileInfo,
    ctx: AnalysisContext
  ): Promise<DataDescription> {
    // Write script to temp file
    const tempDir = path.join(os.tmpdir(), "agentix-analysis");
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, `profile_${Date.now()}.py`);
    await fs.writeFile(scriptPath, script, "utf-8");
    
    try {
      const { stdout, stderr } = await execFileAsync(
        ctx.config.pythonPath,
        [scriptPath],
        {
          timeout: ctx.config.timeoutMs,
          maxBuffer: 50 * 1024 * 1024, // 50MB
          cwd: ctx.workDir,
        }
      );
      
      // Parse output using analyzer
      const analyzer = this.registry.get(fileInfo.format);
      if (!analyzer) {
        return { fileInfo, errors: ["No analyzer available"] };
      }
      
      return analyzer.parseOutput(stdout, fileInfo);
      
    } catch (err: any) {
      return {
        fileInfo,
        errors: [err.stderr || err.message || String(err)],
      };
    } finally {
      // Cleanup temp script
      await fs.unlink(scriptPath).catch(() => {});
    }
  }
  
  private summarizeDescription(desc: DataDescription): string {
    const parts: string[] = [];
    
    if (desc.rowCount !== undefined) {
      parts.push(`${desc.rowCount} rows`);
    }
    if (desc.columns?.length) {
      parts.push(`${desc.columns.length} columns`);
    }
    if (desc.textContent) {
      parts.push(`${desc.textContent.length} chars text`);
    }
    
    return parts.join(", ") || "profiled";
  }
}