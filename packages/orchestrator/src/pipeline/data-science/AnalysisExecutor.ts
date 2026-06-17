import type { InferenceProvider } from "@agentix/inference";
import type {
  AnalysisContext,
  AnalysisConfig,
  AnalysisResult,
  DataFileInfo,
  DataDescription,
  PlanStep,
  VerificationResult,
} from "./types.ts";
import { DEFAULT_ANALYSIS_CONFIG } from "./types.ts";
import {
  DataAnalyzerStep,
  IncrementalPlannerStep,
  CodeGeneratorStep,
  DebuggerStep,
  PlanVerifierStep,
  PlanRouterStep,
  FinalizerStep,
} from "./steps/index.ts";
import { discoverDataFiles } from "./analyzers/index.ts";

/**
 * AnalysisExecutor orchestrates the iterative data analysis pipeline.
 * 
 * Flow:
 * 1. Analyze all data files (deterministic profiling)
 * 2. Loop:
 *    a. Plan next step
 *    b. Generate code
 *    c. Execute (debug if needed)
 *    d. Verify if sufficient
 *    e. If insufficient, route (add/replace step) and repeat
 * 3. Finalize answer
 */
export class AnalysisExecutor {
  private config: AnalysisConfig;
  private provider: InferenceProvider;
  
  // Steps
  private analyzer = new DataAnalyzerStep();
  private planner = new IncrementalPlannerStep();
  private coder = new CodeGeneratorStep();
  private debugger = new DebuggerStep();
  private verifier = new PlanVerifierStep();
  private router = new PlanRouterStep();
  private finalizer = new FinalizerStep();
  
  constructor(provider: InferenceProvider, config?: Partial<AnalysisConfig>) {
    this.provider = provider;
    this.config = { ...DEFAULT_ANALYSIS_CONFIG, ...config };
  }
  
  /**
   * Execute a data analysis query.
   */
  async execute(opts: {
    question: string;
    workDir: string;
    dataFiles?: DataFileInfo[];
    runId?: string;
  }): Promise<AnalysisResult> {
    const runId = opts.runId ?? `analysis-${Date.now()}`;
    const startTime = Date.now();
    
    const logs: string[] = [];
    const log = (msg: string) => {
      logs.push(`[${new Date().toISOString()}] ${msg}`);
      console.log(msg);
    };
    
    log(`[Executor] Starting analysis: ${opts.question.substring(0, 100)}...`);
    
    // Discover data files if not provided
    let dataFiles = opts.dataFiles;
    if (!dataFiles) {
      log(`[Executor] Discovering data files in ${opts.workDir}...`);
      dataFiles = await discoverDataFiles(opts.workDir, this.config.supportedFormats);
      log(`[Executor] Found ${dataFiles.length} data files`);
    }
    
    if (dataFiles.length === 0) {
      return {
        runId,
        status: "failed",
        error: "No data files found",
        planSteps: [],
        iterations: 0,
        totalDurationMs: Date.now() - startTime,
      };
    }
    
    // Build context
    const ctx: AnalysisContext = {
      runId,
      workDir: opts.workDir,
      question: opts.question,
      dataFiles,
      dataDescriptions: new Map(),
      planSteps: [],
      currentIteration: 0,
      maxIterations: this.config.maxIterations,
      verificationHistory: [],
      provider: this.provider,
      config: this.config,
      log,
    };
    
    try {
      // Phase 1: Analyze data files
      log(`[Executor] Phase 1: Analyzing data files...`);
      const analyzeResult = await this.analyzer.execute(ctx);
      
      if (!analyzeResult.success && ctx.dataDescriptions.size === 0) {
        return {
          runId,
          status: "failed",
          error: analyzeResult.error ?? "Failed to analyze any data files",
          planSteps: [],
          iterations: 0,
          totalDurationMs: Date.now() - startTime,
        };
      }
      
      // Phase 2: Iterative planning loop
      log(`[Executor] Phase 2: Iterative planning loop...`);
      let continueLoop = true;
      
      while (continueLoop && ctx.currentIteration < ctx.maxIterations) {
        // Step 2a: Plan
        const planResult = await this.planner.execute(ctx);
        if (!planResult.success) {
          log(`[Executor] Planning failed: ${planResult.error}`);
          break;
        }
        
        // Step 2b: Generate and execute code
        const codeResult = await this.coder.execute(ctx);
        
        // Step 2c: Debug if needed
        if (!codeResult.success && (codeResult.data as any)?.needsDebug) {
          let debugAttempts = 0;
          while (debugAttempts < this.config.maxDebugAttempts) {
            const debugResult = await this.debugger.execute(ctx);
            if (debugResult.success) break;
            debugAttempts++;
          }
        }
        
        // Check if current step executed successfully
        const currentStep = ctx.planSteps[ctx.planSteps.length - 1];
        if (currentStep?.executionResult?.exitCode !== 0) {
          log(`[Executor] Step execution failed after debugging. Routing...`);
          const routeResult = await this.router.execute(ctx);
          continue;
        }
        
        // Step 2d: Verify
        const verifyResult = await this.verifier.execute(ctx);
        continueLoop = verifyResult.continueLoop;
        
        if (!continueLoop) {
          break; // Either sufficient or max iterations
        }
        
        // Step 2e: Route (if insufficient)
        const routeResult = await this.router.execute(ctx);
        if (!routeResult.success) {
          log(`[Executor] Routing failed: ${routeResult.error}`);
          break;
        }
        
        this.debugger.reset(); // Reset debug counter for new step
      }
      
      // Phase 3: Finalize
      log(`[Executor] Phase 3: Finalizing answer...`);
      const finalResult = await this.finalizer.execute(ctx);
      
      if (!finalResult.success) {
        return {
          runId,
          status: "failed",
          error: finalResult.error,
          planSteps: ctx.planSteps,
          iterations: ctx.currentIteration,
          totalDurationMs: Date.now() - startTime,
        };
      }
      
      log(`[Executor] Analysis complete in ${ctx.currentIteration} iterations`);
      
      return {
        runId,
        status: "completed",
        answer: (finalResult.data as any)?.answer,
        planSteps: ctx.planSteps,
        iterations: ctx.currentIteration,
        totalDurationMs: Date.now() - startTime,
      };
      
    } catch (err) {
      log(`[Executor] Error: ${err instanceof Error ? err.message : String(err)}`);
      return {
        runId,
        status: "failed",
        error: err instanceof Error ? err.message : String(err),
        planSteps: ctx.planSteps,
        iterations: ctx.currentIteration,
        totalDurationMs: Date.now() - startTime,
      };
    }
  }
}