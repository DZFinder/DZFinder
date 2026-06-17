import type { InferenceProvider } from "@agentix/inference";
import type { DataDescription, SubQuestion } from "../types.ts";
import { generateText, extractJson } from "../llm-utils.ts";

/**
 * QuestionDecomposer breaks open-ended queries into focused sub-questions.
 */
export class QuestionDecomposer {
  private provider: InferenceProvider;
  
  constructor(provider: InferenceProvider) {
    this.provider = provider;
  }
  
  async decompose(opts: {
    question: string;
    dataDescriptions: Map<string, DataDescription>;
    existingReport?: string;
  }): Promise<SubQuestion[]> {
    const userPrompt = opts.existingReport
      ? this.buildRefinementPrompt(opts)
      : this.buildInitialPrompt(opts);
    
    const response = await generateText(this.provider, {
      systemPrompt: this.getSystemPrompt(),
      userPrompt,
      temperature: 0.4,
      maxTokens: 2000,
    });
    
    return this.parseSubQuestions(response, opts.dataDescriptions);
  }
  
  private getSystemPrompt(): string {
    return `You are an expert data analyst.
Decompose a broad question into specific, focused sub-questions.

Rules:
- Each sub-question should be independently answerable
- Be specific about which data files are relevant
- Generate as many sub-questions as needed

Respond in JSON format:
[{"question": "...", "relevantFiles": ["file1.csv"]}]`;
  }
  
  private buildInitialPrompt(opts: { question: string; dataDescriptions: Map<string, DataDescription> }): string {
    const dataInfo = this.formatDataInfo(opts.dataDescriptions);
    return `# Main Question
${opts.question}

# Available Data
${dataInfo}

# Task
Suggest multiple focused sub-questions that together answer the main question.
Return as JSON array.`;
  }
  
  private buildRefinementPrompt(opts: { question: string; dataDescriptions: Map<string, DataDescription>; existingReport?: string }): string {
    const dataInfo = this.formatDataInfo(opts.dataDescriptions);
    return `# Main Question
${opts.question}

# Available Data
${dataInfo}

# Current Report
${opts.existingReport}

# Task
Suggest additional sub-questions to COMPLEMENT the existing report.
Do NOT repeat questions already answered. Return as JSON array.`;
  }
  
  private formatDataInfo(dataDescriptions: Map<string, DataDescription>): string {
    const parts: string[] = [];
    for (const [filePath, desc] of dataDescriptions) {
      const fileName = filePath.split(/[/\\]/).pop() ?? filePath;
      let info = `## ${fileName}\n`;
      if (desc.columns?.length) info += `Columns: ${desc.columns.map(c => c.name).join(", ")}\n`;
      if (desc.rowCount !== undefined) info += `Rows: ${desc.rowCount}\n`;
      parts.push(info);
    }
    return parts.join("\n");
  }
  
  private parseSubQuestions(text: string, dataDescriptions: Map<string, DataDescription>): SubQuestion[] {
    const parsed = extractJson<Array<{ question: string; relevantFiles?: string[] }>>(text);
    if (!parsed) return [];
    
    const fileNameToPath = new Map<string, string>();
    for (const [path] of dataDescriptions) {
      const name = path.split(/[/\\]/).pop() ?? path;
      fileNameToPath.set(name.toLowerCase(), path);
    }
    
    return parsed.map((item, index) => ({
      id: `sq-${index + 1}`,
      question: item.question,
      relevantFiles: (item.relevantFiles ?? [])
        .map(f => fileNameToPath.get(f.toLowerCase()) ?? f)
        .filter(Boolean),
    }));
  }
}