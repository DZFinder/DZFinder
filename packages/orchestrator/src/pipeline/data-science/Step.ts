import type { AnalysisStepName, AnalysisContext, ReportStepName, ReportContext } from "./types.ts";

/**
 * Base class for analysis pipeline steps.
 */
export abstract class AnalysisStep {
  abstract readonly name: AnalysisStepName;
  
  abstract execute(ctx: AnalysisContext): Promise<AnalysisStepResult>;
}

/**
 * Base class for report generation steps.
 */
export abstract class ReportStep {
  abstract readonly name: ReportStepName;
  
  abstract execute(ctx: ReportContext): Promise<ReportStepResult>;
}

export interface AnalysisStepResult {
  success: boolean;
  continueLoop: boolean;  // Should the iterative loop continue?
  error?: string;
  data?: unknown;
}

export interface ReportStepResult {
  success: boolean;
  continueRefinement: boolean;
  error?: string;
  data?: unknown;
}