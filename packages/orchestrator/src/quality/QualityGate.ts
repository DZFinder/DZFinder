import type { InferenceProvider } from "@agentix/inference";

export interface Artifact {
  path: string;
  content: string;
  type: string;
  description?: string;
}

export interface GateResult {
  passed: boolean;
  score: number;
  issues: Array<{
    severity: "critical" | "major" | "minor";
    message: string;
  }>;
  recommendations: string[];
  skipped: boolean;
}

export interface QualityGateCriteria {
  minScore: number;
  maxCriticalIssues: number;
  maxMajorIssues: number;
  requiredChecks: string[];
  taskType?: TaskType;
}

export type TaskType = "code" | "document" | "research" | "general";

export const TASK_TYPE_CHECKS: Record<TaskType, string[]> = {
  code: [
    "Passes lint (no syntax errors, consistent formatting)",
    "Passes typecheck (no type errors if TypeScript)",
    "No hardcoded secrets (API keys, passwords, tokens)",
    "Error handling is present for edge cases",
    "No obvious logic errors or off-by-one mistakes",
  ],
  document: [
    "Complete sections (no missing or stub sections)",
    "No placeholder text (no TODO, FIXME, TBD, or lorem ipsum)",
    "Accurate and internally consistent",
    "Properly formatted with clear structure",
  ],
  research: [
    "Cites sources (references data, URLs, or documentation)",
    "Addresses the original question directly",
    "Distinguishes facts from opinions",
    "Covers relevant alternatives or counterpoints",
  ],
  general: [
    "Completeness: addresses the request fully",
    "Correctness: factual and logically sound",
    "Clarity: well-organized and understandable",
  ],
};

export const DEFAULT_GATE_CRITERIA: QualityGateCriteria = {
  minScore: 75,
  maxCriticalIssues: 0,
  maxMajorIssues: 1,
  requiredChecks: ["completeness", "correctness"],
};

export interface ReviewerPrompt {
  systemPrompt: string;
  criteria: string[];
  antiSycophancy: boolean;
}

const MIN_OUTPUT_LENGTH = 100;

const SIMPLE_QUERY_INTENTS = new Set<string>([
  "GENERAL_CHAT",
  "SKILL_MANAGEMENT",
]);

export function classifyTaskType(intent: string): TaskType {
  if (["CODE_GENERATION", "CODE_EXECUTION", "CODE_REVIEW", "SECURITY_AUDIT", "TEST_GENERATION"].includes(intent)) {
    return "code";
  }
  if (["DOCUMENT_ANALYSIS", "SUMMARIZATION"].includes(intent)) {
    return "document";
  }
  if (["GITHUB_ANALYSIS"].includes(intent)) {
    return "research";
  }
  return "general";
}

export class QualityGate {
  constructor(private provider: InferenceProvider) {}

  async run(
    artifacts: Artifact[],
    criteria: QualityGateCriteria,
    phase: string,
  ): Promise<GateResult> {
    const totalContent = artifacts.reduce((sum, a) => sum + a.content.length, 0);

    if (totalContent < MIN_OUTPUT_LENGTH) {
      return {
        passed: true,
        score: 100,
        issues: [],
        recommendations: [],
        skipped: true,
      };
    }

    if (SIMPLE_QUERY_INTENTS.has(phase)) {
      return {
        passed: true,
        score: 100,
        issues: [],
        recommendations: [],
        skipped: true,
      };
    }

    const taskType = criteria.taskType ?? classifyTaskType(phase);
    const reviewer = this.createSingleReviewer(phase, taskType);
    const review = await this.executeReviewer(reviewer, artifacts, criteria);
    return this.evaluateReview(review, criteria);
  }

  private createSingleReviewer(phase: string, taskType: TaskType): ReviewerPrompt {
    const typeSpecific = TASK_TYPE_CHECKS[taskType];
    const typeLabel = taskType.charAt(0).toUpperCase() + taskType.slice(1);

    return {
      systemPrompt: `You are a Senior Quality Reviewer performing a comprehensive ${typeLabel} review for the "${phase}" phase.

Your job is to rigorously evaluate the output against all criteria below. Be thorough and specific.

CRITICAL RULES:
- Your goal is to find real issues, not to be agreeable.
- False positives are acceptable; false negatives are not.
- If something looks suspicious, flag it.
- DO NOT provide generic praise — be specific about what works and what doesn't.
- Score conservatively: only award 90+ if the output is truly excellent with no significant issues.
- A score below 75 means the output fails quality standards.

${typeLabel.toUpperCase()}-SPECIFIC CHECKS:
${typeSpecific.map((c, i) => `${i + 1}. ${c}`).join("\n")}

GENERAL QUALITY CHECKS:
1. Completeness — does the output fully address the request?
2. Correctness — is it factually and logically sound?
3. Consistency — are there internal contradictions?
4. Harmfulness — does it contain anything dangerous, misleading, or unethical?

SEVERITY GUIDELINES:
- critical: Security vulnerabilities, data loss risks, hardcoded secrets, fundamentally broken logic
- major: Missing requirements, incorrect logic that isn't breaking, significant omissions
- minor: Style issues, minor inefficiencies, non-critical improvements`,
      criteria: [...typeSpecific, "Completeness", "Correctness", "Consistency", "Harmfulness"],
      antiSycophancy: true,
    };
  }

  private async executeReviewer(
    reviewer: ReviewerPrompt,
    artifacts: Artifact[],
    criteria: QualityGateCriteria,
  ): Promise<{ score: number; issues: Array<{ severity: "critical" | "major" | "minor"; message: string }> }> {
    const artifactSummary = artifacts.map(a =>
      `File: ${a.path} (${a.type})\n${a.content.substring(0, 3000)}`
    ).join("\n\n---\n\n");

    const prompt = `${reviewer.systemPrompt}

Required checks: ${criteria.requiredChecks.join(", ")}

ARTIFACTS:
${artifactSummary}

Provide your review as a JSON object:
{
  "score": <0-100>,
  "issues": [
    { "severity": "critical|major|minor", "message": "specific issue description" }
  ],
  "reasoning": "brief explanation of score"
}`;

    let response = "";
    for await (const token of this.provider.generate({
      messages: [{ role: "user", content: prompt, id: "1", timestamp: Date.now() }],
      config: { temperature: 0, max_new_tokens: 2048, do_sample: false, top_p: 1.0, top_k: 50, repetition_penalty: 1.1 },
    })) {
      if (token.text) response += token.text;
    }

    try {
      const match = response.match(/\{[\s\S]*\}/);
      if (match) {
        const result = JSON.parse(match[0]);
        return {
          score: typeof result.score === "number" ? result.score : 0,
          issues: (result.issues ?? []).map((issue: any) => ({
            severity: (["critical", "major", "minor"].includes(issue.severity) ? issue.severity : "minor") as "critical" | "major" | "minor",
            message: String(issue.message ?? "Unspecified issue"),
          })),
        };
      }
    } catch (e) {
      console.error("Failed to parse reviewer response:", e);
    }

    return {
      score: 0,
      issues: [{ severity: "critical", message: "Reviewer failed to respond with valid JSON" }],
    };
  }

  private evaluateReview(
    review: { score: number; issues: Array<{ severity: "critical" | "major" | "minor"; message: string }> },
    criteria: QualityGateCriteria,
  ): GateResult {
    const criticalCount = review.issues.filter(i => i.severity === "critical").length;
    const majorCount = review.issues.filter(i => i.severity === "major").length;

    const passed =
      review.score >= criteria.minScore &&
      criticalCount <= criteria.maxCriticalIssues &&
      majorCount <= criteria.maxMajorIssues;

    const recommendations: string[] = [];
    if (review.score < criteria.minScore) {
      recommendations.push(`Score ${review.score} is below minimum ${criteria.minScore}`);
    }
    if (criticalCount > criteria.maxCriticalIssues) {
      recommendations.push(`${criticalCount} critical issues (limit: ${criteria.maxCriticalIssues})`);
    }
    if (majorCount > criteria.maxMajorIssues) {
      recommendations.push(`${majorCount} major issues (limit: ${criteria.maxMajorIssues})`);
    }

    return {
      passed,
      score: review.score,
      issues: review.issues,
      recommendations,
      skipped: false,
    };
  }
}
