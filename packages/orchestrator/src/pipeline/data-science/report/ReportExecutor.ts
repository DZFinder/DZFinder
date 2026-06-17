import type { InferenceProvider } from "@agentix/inference";
import type {
  AnalysisConfig,
  AnalysisReport,
  DataFileInfo,
  DataDescription,
  SubQuestion,
  ReportContext,
} from "../types.ts";
import { DEFAULT_ANALYSIS_CONFIG } from "../types.ts";
import { AnalysisExecutor } from "../AnalysisExecutor.ts";
import { QuestionDecomposer } from "./QuestionDecomposer.ts";
import { ReportWriter } from "./ReportWriter.ts";
import { discoverDataFiles } from "../analyzers/index.ts";
import { DataAnalyzerStep } from "../steps/index.ts";

/**
 * ReportExecutor generates comprehensive reports for open-ended queries.
 * 
 * Flow:
 * 1. Analyze data files
 * 2. Decompose query into sub-questions
 * 3. Run analysis pipeline on each sub-question
 * 4. Synthesize answers into report
 * 5. Refinement loop: identify gaps, generate more sub-questions, repeat
 */
export class ReportExecutor {
  private provider: InferenceProvider;
  private config: AnalysisConfig;
  
  // Components
  private analyzer = new DataAnalyzerStep();
  private decomposer: QuestionDecomposer;
  private writer: ReportWriter;
  private analysisExecutor: AnalysisExecutor;
  
  constructor(provider: InferenceProvider, config?: Partial<AnalysisConfig>) {
    this.provider = provider;
    this.config = { ...DEFAULT_ANALYSIS_CONFIG, ...config };
    
    this.decomposer = new QuestionDecomposer(provider);
    this.writer = new ReportWriter(provider);
    this.analysisExecutor = new AnalysisExecutor(provider, config);
  }
  
  /**
   * Generate a comprehensive report for an open-ended query.
   */
  async generateReport(opts: {
    question: string;
    workDir: string;
    dataFiles?: DataFileInfo[];
    maxRefinements?: number;
  }): Promise<AnalysisReport> {
    const maxRefinements = opts.maxRefinements ?? this.config.maxRefinements;
    
    console.log(`[ReportExecutor] Starting report generation: ${opts.question.substring(0, 80)}...`);
    
    // Discover and analyze data files
    let dataFiles = opts.dataFiles;
    if (!dataFiles) {
      console.log(`[ReportExecutor] Discovering data files...`);
      dataFiles = await discoverDataFiles(opts.workDir, this.config.supportedFormats);
      console.log(`[ReportExecutor] Found ${dataFiles.length} data files`);
    }
    
    if (dataFiles.length === 0) {
      throw new Error("No data files found for analysis");
    }
    
    // Analyze data files
    console.log(`[ReportExecutor] Analyzing data files...`);
    const dataDescriptions = await this.analyzeDataFiles(dataFiles, opts.workDir);
    
    // Initial decomposition
    console.log(`[ReportExecutor] Decomposing query into sub-questions...`);
    let subQuestions = await this.decomposer.decompose({
      question: opts.question,
      dataDescriptions,
    });
    console.log(`[ReportExecutor] Generated ${subQuestions.length} sub-questions`);
    
    // Answer sub-questions
    console.log(`[ReportExecutor] Answering sub-questions...`);
    subQuestions = await this.answerSubQuestions(subQuestions, opts.workDir, dataDescriptions);
    
    // Generate initial report
    console.log(`[ReportExecutor] Writing initial report...`);
    let report = await this.writer.writeReport({
      question: opts.question,
      subQuestions,
    });
    
    // Refinement loop
    for (let r = 0; r < maxRefinements; r++) {
      console.log(`[ReportExecutor] Refinement round ${r + 1}/${maxRefinements}...`);
      
      // Generate follow-up questions
      const followUpQuestions = await this.decomposer.decompose({
        question: opts.question,
        dataDescriptions,
        existingReport: this.reportToText(report),
      });
      
      if (followUpQuestions.length === 0) {
        console.log(`[ReportExecutor] No more follow-up questions. Report complete.`);
        break;
      }
      
      console.log(`[ReportExecutor] Generated ${followUpQuestions.length} follow-up questions`);
      
      // Answer follow-up questions
      const answeredFollowUps = await this.answerSubQuestions(
        followUpQuestions,
        opts.workDir,
        dataDescriptions
      );
      
      // Refine report
      report = await this.writer.refineReport({
        question: opts.question,
        existingReport: report,
        newSubQuestions: answeredFollowUps,
      });
    }
    
    console.log(`[ReportExecutor] Report generation complete (${report.iterations} iterations)`);
    
    return report;
  }
  
  private async analyzeDataFiles(
    dataFiles: DataFileInfo[],
    workDir: string
  ): Promise<Map<string, DataDescription>> {
    const descriptions = new Map<string, DataDescription>();
    
    const ctx = {
      runId: "profile",
      workDir,
      question: "",
      dataFiles,
      dataDescriptions: descriptions,
      planSteps: [],
      currentIteration: 0,
      maxIterations: 1,
      verificationHistory: [],
      provider: this.provider,
      config: this.config,
      log: (msg: string) => console.log(msg),
    };
    
    await this.analyzer.execute(ctx);
    
    return ctx.dataDescriptions;
  }
  
  private async answerSubQuestions(
    subQuestions: SubQuestion[],
    workDir: string,
    dataDescriptions: Map<string, DataDescription>
  ): Promise<SubQuestion[]> {
    const answered: SubQuestion[] = [];
    
    for (const sq of subQuestions) {
      console.log(`[ReportExecutor] Answering: ${sq.question.substring(0, 60)}...`);
      
      try {
        // Filter to relevant files
        const relevantFiles = sq.relevantFiles.length > 0
          ? Array.from(dataDescriptions.entries())
              .filter(([path]) => sq.relevantFiles.some(rf => path.includes(rf)))
              .map(([_, desc]) => desc.fileInfo)
          : Array.from(dataDescriptions.values()).map(d => d.fileInfo);
        
        const result = await this.analysisExecutor.execute({
          question: sq.question,
          workDir,
          dataFiles: relevantFiles,
          runId: sq.id,
        });
        
        answered.push({
          ...sq,
          answer: result.answer ?? result.error ?? "Analysis failed",
          confidence: result.status === "completed" ? 0.9 : 0.3,
        });
        
      } catch (err) {
        console.warn(`[ReportExecutor] Failed to answer ${sq.id}:`, err);
        answered.push({
          ...sq,
          answer: `Analysis failed: ${err instanceof Error ? err.message : String(err)}`,
          confidence: 0.1,
        });
      }
    }
    
    return answered;
  }
  
  private reportToText(report: AnalysisReport): string {
    const parts = [
      `# ${report.title}`,
      "",
      `## Executive Summary`,
      report.summary,
      "",
    ];
    
    for (const section of report.sections) {
      parts.push(`## ${section.title}`);
      parts.push(section.content);
      parts.push("");
    }
    
    return parts.join("\n");
  }
}