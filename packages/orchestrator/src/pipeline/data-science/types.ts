/**
 * Data Science Pipeline Types
 * 
 * Supports iterative analysis with incremental planning, verification,
 * and comprehensive report generation for open-ended queries.
 */

// ─── Step Names ────────────────────────────────────────────────────────────────

export type AnalysisStepName =
  | "analyze"      // Profile data files
  | "plan"         // Generate ONE plan step
  | "code"         // Generate Python code for plan step
  | "debug"        // Fix execution errors
  | "verify"       // Check if plan is sufficient
  | "route"        // Decide: add step or replace step K
  | "finalize";    // Synthesize final answer

export type ReportStepName =
  | "decompose"    // Break open query into sub-questions
  | "write"        // Synthesize answers into report
  | "refine";      // Generate follow-up questions for gaps

// ─── Data File Types ───────────────────────────────────────────────────────────

export type DataFileFormat =
  | "csv"
  | "json"
  | "parquet"
  | "excel"
  | "mat"          // MATLAB .mat files
  | "mf4"          // MDF4 measurement data
  | "sql"          // SQL database
  | "postgres"     // PostgreSQL connection
  | "image"        // PNG, JPG, etc.
  | "pdf"
  | "unknown";

export interface DataFileInfo {
  path: string;
  format: DataFileFormat;
  sizeBytes: number;
  lastModified: string;
}

export interface DataDescription {
  fileInfo: DataFileInfo;
  columns?: ColumnInfo[];
  rowCount?: number;
  sampleData?: Record<string, unknown>[];
  statistics?: Record<string, ColumnStats>;
  schema?: string;
  textContent?: string;       // For PDFs/images (extracted text)
  imageDescription?: string;  // For images (LLM description)
  errors?: string[];
}

export interface ColumnInfo {
  name: string;
  dtype: string;
  nullable: boolean;
  uniqueCount?: number;
  sampleValues?: unknown[];
}

export interface ColumnStats {
  count: number;
  mean?: number;
  std?: number;
  min?: number;
  max?: number;
  median?: number;
  missing: number;
  missingPercent: number;
}

// ─── Plan Types ────────────────────────────────────────────────────────────────

export interface PlanStep {
  index: number;
  description: string;
  code?: string;
  executionResult?: ExecutionResult;
  status: "pending" | "executed" | "replaced";
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
  error?: string;
}

// ─── Verification Types ────────────────────────────────────────────────────────

export type VerificationDecision = "sufficient" | "insufficient";

export interface VerificationResult {
  decision: VerificationDecision;
  reasoning: string;
  confidence: number;  // 0-1
}

// ─── Routing Types ─────────────────────────────────────────────────────────────

export type RouteDecision =
  | { action: "add_step" }
  | { action: "replace_step"; stepIndex: number; reason: string };

// ─── Report Types ──────────────────────────────────────────────────────────────

export interface SubQuestion {
  id: string;
  question: string;
  relevantFiles: string[];
  answer?: string;
  confidence?: number;
}

export interface ReportSection {
  title: string;
  content: string;
  citations: string[];  // Sub-question IDs
}

export interface AnalysisReport {
  title: string;
  summary: string;
  sections: ReportSection[];
  subQuestions: SubQuestion[];
  iterations: number;
  generatedAt: string;
}

// ─── Context Types ─────────────────────────────────────────────────────────────

export interface AnalysisContext {
  runId: string;
  workDir: string;
  question: string;
  dataFiles: DataFileInfo[];
  dataDescriptions: Map<string, DataDescription>;
  planSteps: PlanStep[];
  currentIteration: number;
  maxIterations: number;
  verificationHistory: VerificationResult[];
  provider: import("@agentix/inference").InferenceProvider;
  config: AnalysisConfig;
  log: (msg: string) => void;
}

export interface ReportContext extends AnalysisContext {
  subQuestions: SubQuestion[];
  currentReport?: AnalysisReport;
  refinementRound: number;
  maxRefinements: number;
}

// ─── Configuration ─────────────────────────────────────────────────────────────

export interface AnalysisConfig {
  maxIterations: number;
  maxDebugAttempts: number;
  maxRefinements: number;
  timeoutMs: number;
  pythonPath: string;
  supportedFormats: DataFileFormat[];
  databaseConnections?: DatabaseConnection[];
}

export interface DatabaseConnection {
  name: string;
  type: "postgres" | "mysql" | "sqlite";
  connectionString: string;
}

export const DEFAULT_ANALYSIS_CONFIG: AnalysisConfig = {
  maxIterations: 10,
  maxDebugAttempts: 3,
  maxRefinements: 3,
  timeoutMs: 5 * 60 * 1000,  // 5 minutes per step
  pythonPath: "python",
  supportedFormats: ["csv", "json", "parquet", "excel", "mat", "mf4", "image", "pdf"],
};

// ─── Result Types ──────────────────────────────────────────────────────────────

export type AnalysisStatus =
  | "pending"
  | "analyzing"
  | "planning"
  | "executing"
  | "verifying"
  | "completed"
  | "failed";

export interface AnalysisResult {
  runId: string;
  status: AnalysisStatus;
  answer?: string;
  report?: AnalysisReport;
  planSteps: PlanStep[];
  iterations: number;
  totalDurationMs: number;
  error?: string;
}