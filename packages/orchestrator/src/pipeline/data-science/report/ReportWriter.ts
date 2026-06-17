import type { InferenceProvider } from "@agentix/inference";
import type { SubQuestion, AnalysisReport, ReportSection } from "../types.ts";
import { generateText } from "../llm-utils.ts";

/**
 * ReportWriter synthesizes sub-question answers into a structured report.
 */
export class ReportWriter {
  private provider: InferenceProvider;
  
  constructor(provider: InferenceProvider) {
    this.provider = provider;
  }
  
  async writeReport(opts: { question: string; subQuestions: SubQuestion[] }): Promise<AnalysisReport> {
    const response = await generateText(this.provider, {
      systemPrompt: this.getWriteSystemPrompt(),
      userPrompt: this.buildWritePrompt(opts),
      temperature: 0.4,
      maxTokens: 6000,
    });
    
    return this.parseReport(response, opts.subQuestions);
  }
  
  async refineReport(opts: { question: string; existingReport: AnalysisReport; newSubQuestions: SubQuestion[] }): Promise<AnalysisReport> {
    const response = await generateText(this.provider, {
      systemPrompt: this.getRefineSystemPrompt(),
      userPrompt: this.buildRefinePrompt(opts),
      temperature: 0.4,
      maxTokens: 6000,
    });
    
    const allSubQuestions = [...opts.existingReport.subQuestions, ...opts.newSubQuestions];
    return this.parseReport(response, allSubQuestions, opts.existingReport.iterations + 1);
  }
  
  private getWriteSystemPrompt(): string {
    return `You are an expert data analyst writing comprehensive reports.

Format:
# [Title]
## Executive Summary
[Overview]
## Section 1: [Topic]
[Analysis with citations like [1], [2]]
## Conclusions
[Key takeaways]

Rules:
- Ground every claim in the provided findings
- Use citations referencing sub-question numbers
- Be professional and objective`;
  }
  
  private getRefineSystemPrompt(): string {
    return `You are an expert data analyst refining a report.

Rules:
- Do NOT rewrite existing content
- ADD new sections with new findings
- Use citations [a], [b] for new sub-questions
- Maintain professional tone`;
  }
  
  private buildWritePrompt(opts: { question: string; subQuestions: SubQuestion[] }): string {
    const findings = opts.subQuestions
      .map((sq, i) => `### [${i + 1}] ${sq.question}\n${sq.answer ?? "No answer"}`)
      .join("\n\n");
    
    return `# Main Question
${opts.question}

# Analysis Findings
${findings}

# Task
Write a comprehensive report using citations [1], [2], etc.`;
  }
  
  private buildRefinePrompt(opts: { question: string; existingReport: AnalysisReport; newSubQuestions: SubQuestion[] }): string {
    const existingContent = `# ${opts.existingReport.title}\n\n## Executive Summary\n${opts.existingReport.summary}\n\n${opts.existingReport.sections.map(s => `## ${s.title}\n${s.content}`).join("\n\n")}`;
    const newFindings = opts.newSubQuestions
      .map((sq, i) => `### [${String.fromCharCode(97 + i)}] ${sq.question}\n${sq.answer ?? "No answer"}`)
      .join("\n\n");
    
    return `# Main Question
${opts.question}

# Existing Report
${existingContent}

# New Findings
${newFindings}

# Task
Refine the report with new findings using citations [a], [b], etc.`;
  }
  
  private parseReport(text: string, subQuestions: SubQuestion[], iteration = 1): AnalysisReport {
    const titleMatch = text.match(/^#\s+(.+)$/m);
    const title = titleMatch?.[1]?.trim() ?? "Data Analysis Report";
    
    const summaryMatch = text.match(/##\s*Executive Summary\s*\n([\s\S]*?)(?=\n##|$)/i);
    const summary = summaryMatch?.[1]?.trim() ?? "";
    
    const sections: ReportSection[] = [];
    const sectionRegex = /##\s+(?!Executive Summary)(.+)\n([\s\S]*?)(?=\n##|$)/gi;
    let match;
    
    while ((match = sectionRegex.exec(text)) !== null) {
      const sectionTitle = match[1]?.trim() ?? "";
      const content = match[2]?.trim() ?? "";
      const citations: string[] = [];
      
      const citationMatches = content.matchAll(/\[(\d+|[a-z])\]/gi);
      for (const cm of citationMatches) {
        const ref = cm[1];
        if (ref) {
          const sqId = /\d+/.test(ref) ? `sq-${ref}` : `sq-${ref.charCodeAt(0) - 96}`;
          if (!citations.includes(sqId)) citations.push(sqId);
        }
      }
      
      sections.push({ title: sectionTitle, content, citations });
    }
    
    return {
      title,
      summary,
      sections,
      subQuestions,
      iterations: iteration,
      generatedAt: new Date().toISOString(),
    };
  }
}