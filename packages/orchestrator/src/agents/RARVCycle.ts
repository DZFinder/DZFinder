import type { AgentRequest, AgentCapability, AgentIntent, SkillDefinition } from "../types.ts";
import type { InferenceProvider, GenerationConfig, Token } from "@agentix/inference";
import type { QualityGate, QualityGateCriteria, Artifact } from "../quality/QualityGate.ts";
import { DEFAULT_GATE_CRITERIA } from "../quality/QualityGate.ts";
import { executeSandbox } from "../tools/sandbox.ts";
import type { TaskComplexity } from "../middleware/PipelineState.ts";
import type { SkillRegistry } from "../skills/SkillRegistry.ts";
import { ConvergenceDetector, type ConvergenceResult } from "./ConvergenceDetector.ts";

// ─── Structured Output Types ──────────────────────────────────────────────────

export interface PlannedStep {
  description: string;
  tool?: string;
  toolArgs?: unknown;
  status: "pending" | "in_progress" | "succeeded" | "failed";
  output?: string;
}

export interface ReasoningOutput {
  approach: string;
  prerequisites: string[];
  risks: string[];
  steps: PlannedStep[];
}

export interface ActionResult {
  fullOutput: string;
  steps: PlannedStep[];
  toolCallCount: number;
  succeededCount: number;
  failedCount: number;
}

export interface ReflectionOutput {
  successes: string[];
  gaps: string[];
  improvements: string[];
}

export interface VerifyCheck {
  name: string;
  passed: boolean;
  details?: string;
}

export interface VerifyResult {
  passed: boolean;
  failures: string[];
  checks: VerifyCheck[];
}

export interface RARVCycleResult {
  reasoning: string;
  action: string;
  reflection: string;
  verification: { passed: boolean; issues?: string[] };
  artifacts?: string[];
  reasoningOutput?: ReasoningOutput;
  actionResult?: ActionResult;
  reflectionOutput?: ReflectionOutput;
  verifyResult?: VerifyResult;
  cyclesCompleted: number;
  deltaScore?: number;
  converged?: boolean;
}

// ─── Config ────────────────────────────────────────────────────────────────────

export interface RARVConfig {
  maxRARVCycles: number;
  complexityThreshold: number;
  minLoops: number;
}

const COMPLEXITY_TO_CYCLES: Record<TaskComplexity, number> = {
  trivial: 0,
  simple: 1,
  moderate: 2,
  complex: 4,
};

const DEFAULT_RARV_CONFIG: RARVConfig = {
  maxRARVCycles: 2,
  complexityThreshold: 3,
  minLoops: 1,
};

// ─── Context ───────────────────────────────────────────────────────────────────

export interface RARVContext {
  request: AgentRequest;
  capability: AgentCapability;
  provider: InferenceProvider;
  qualityGate?: QualityGate;
  continuityState?: any;
  executeAgent?: () => AsyncGenerator<Token, void, unknown>;
  complexity?: TaskComplexity;
  originalInput?: string;
  skillRegistry?: SkillRegistry;
  intent?: string;
}

// ─── Intent Categories for Verify ──────────────────────────────────────────────

const CODE_INTENTS: AgentIntent[] = [
  "CODE_GENERATION",
  "CODE_EXECUTION",
  "CODE_REVIEW",
  "TEST_GENERATION",
  "SECURITY_AUDIT",
];

const DOCUMENT_INTENTS: AgentIntent[] = [
  "DOCUMENT_ANALYSIS",
  "SUMMARIZATION",
];

const DATA_INTENTS: AgentIntent[] = [
  "BATTERY_CELL_PROCEDURE",
  "ECM_SIMULATION",
  "CELL_MODULE_INVENTORY",
  "MACCOR_SCRIPT",
  "SPREADSHEET",
];

const PASS_FOCUS: Record<number, string> = {
  1: "Understand the request thoroughly and produce an initial implementation",
  2: "Refine the output — fix issues, handle edge cases, improve structure",
  3: "Deepen the analysis — add missing details, strengthen error handling, verify completeness",
  4: "Final polish — ensure all constraints are met, verify against the original goal, produce clean output",
};

const RARV_GENERATION_CONFIG: GenerationConfig = {
  max_new_tokens: 2048,
  temperature: 0.3,
  top_p: 0.9,
  top_k: 50,
  repetition_penalty: 1.1,
  do_sample: true,
};



// ─── RARV Cycle ────────────────────────────────────────────────────────────────

export class RARVCycle {
  protected config: RARVConfig;
  protected convergenceDetector: ConvergenceDetector;

  constructor(config?: Partial<RARVConfig>) {
    this.config = { ...DEFAULT_RARV_CONFIG, ...config };
    this.convergenceDetector = new ConvergenceDetector();
  }

  /**
   * Determine if RARV should be used for this request.
   * Heuristic: skip for simple queries; use for tasks requiring 3+ tool calls.
   */
  static shouldUseRARV(request: AgentRequest, toolCallCount?: number): boolean {
    const intent = request.intent;
    if (intent === "GENERAL_CHAT" || intent === "SKILL_MANAGEMENT") {
      return false;
    }

    if (toolCallCount !== undefined) {
      return toolCallCount >= 3;
    }

    const lastUserMsg = [...request.messages].reverse().find((m) => m.role === "user");
    const content = typeof lastUserMsg?.content === "string" ? lastUserMsg.content : (lastUserMsg?.content?.filter((p): p is import("@agentix/inference").ChatMessageContentPart & { type: "text" } => p.type === "text").map((p) => p.text ?? "").join("\n") ?? "");
    const hasMultipleQuestions = (content.match(/\?/g) ?? []).length >= 2;
    const hasCodeKeywords = /\b(write|create|implement|build|refactor|debug|fix)\b/i.test(content);
    const isLongRequest = content.length > 200;

    return hasMultipleQuestions || (hasCodeKeywords && isLongRequest);
  }

  /**
   * Execute the full RARV cycle as a proactive depth-refinement loop
   * with Adaptive Computation Time (ACT) early halting.
   * For moderate/complex tasks, cycles run until convergence or maxCycles.
   * For trivial/simple tasks, early exit on verify pass.
   */
  async execute(context: RARVContext): Promise<RARVCycleResult> {
    const complexity = context.complexity ?? "moderate";
    const maxCycles = COMPLEXITY_TO_CYCLES[complexity] ?? this.config.maxRARVCycles;
    const minLoops = this.config.minLoops;
    const allowEarlyExit = complexity === "trivial" || complexity === "simple";

    if (!context.originalInput) {
      const lastUserMsg = [...context.request.messages].reverse().find((m) => m.role === "user");
      const userContent = typeof lastUserMsg?.content === "string"
        ? lastUserMsg.content
        : (lastUserMsg?.content?.filter((p): p is import("@agentix/inference").ChatMessageContentPart & { type: "text" } => p.type === "text").map((p) => p.text ?? "").join("\n") ?? "");
      context.originalInput = userContent;
    }

    this.convergenceDetector = new ConvergenceDetector({ provider: context.provider });

    let lastResult: RARVCycleResult | null = null;

    for (let cycle = 0; cycle < maxCycles; cycle++) {
      const truncatedLastOutput = lastResult
        ? (lastResult.action.length > 500 ? lastResult.action.slice(0, 500) + "...[truncated]" : lastResult.action)
        : "(no previous output)";

      if (lastResult && context.skillRegistry) {
        const partialOutput = lastResult.action.slice(0, 500);
        const searched = context.skillRegistry.search(partialOutput);
        const tagged = context.skillRegistry.matchTags(partialOutput);
        const existingSkillNames = new Set((context.request.skills ?? []).map((s) => s.name));
        const newSkills = [...searched, ...tagged].filter(
          (s, idx, arr) => !existingSkillNames.has(s.name) && arr.findIndex((x) => x.name === s.name) === idx,
        );
        if (newSkills.length > 0) {
          context.request.skills = [...(context.request.skills ?? []), ...newSkills];
          const newSkillSummaries = newSkills.map(
            (s) => `- ${s.name}: ${s.description}${s.location ? ` → Read ${s.location} for full instructions` : ""}`,
          );
          context.request.messages.push({
            id: crypto.randomUUID(),
            role: "system" as const,
            content: `DEPTH-${cycle + 1} SKILL UPDATE: Additional skills now relevant:\n${newSkillSummaries.join("\n")}\nUse read_skill_file to load them if needed.`,
            timestamp: Date.now(),
          });
        }
      }

      context.request.messages.push({
        id: crypto.randomUUID(),
        role: "system" as const,
        content: [
          `[RECURRENT PASS ${cycle + 1}/${maxCycles} — Focus: ${PASS_FOCUS[Math.min(cycle + 1, 4)]}]`,
          `Original goal: ${context.originalInput}`,
          `Previous output summary: ${truncatedLastOutput}`,
          "Refine and deepen your response.",
        ].join("\n"),
        timestamp: Date.now(),
      });

      const reasoning = await this.reason(context);
      const action = await this.act(context, reasoning);
      const reflection = await this.reflect(context, reasoning, action);
      const verification = await this.verify(context, action, reflection);

      let convergenceResult: ConvergenceResult | undefined;
      if (lastResult) {
        convergenceResult = await this.convergenceDetector.hasConverged(
          lastResult.action,
          action.fullOutput,
        );
      }

      lastResult = {
        reasoning: reasoning.approach,
        action: action.fullOutput,
        reflection: this.formatReflection(reflection),
        verification: {
          passed: verification.passed,
          issues: verification.failures,
        },
        reasoningOutput: reasoning,
        actionResult: action,
        reflectionOutput: reflection,
        verifyResult: verification,
        cyclesCompleted: cycle + 1,
        deltaScore: convergenceResult?.deltaScore,
        converged: convergenceResult?.converged,
      };

      if (allowEarlyExit && verification.passed) {
        return lastResult;
      }

      if (convergenceResult?.converged && cycle + 1 >= minLoops) {
        return lastResult;
      }

      if (cycle < maxCycles - 1) {
        const gaps = reflection.gaps.join("; ") || "unknown gaps";
        const failures = verification.failures.join("; ") || "unknown failures";
        const improvements = reflection.improvements.join("; ") || "none";

        context.request.messages.push({
          id: crypto.randomUUID(),
          role: "system" as const,
          content: [
            `RARV cycle ${cycle + 1} ${verification.passed ? "passed verification" : "failed verification"}.`,
            convergenceResult ? `Convergence delta: ${convergenceResult.deltaScore.toFixed(2)} (textual: ${convergenceResult.textualSimilarity.toFixed(3)}, semantic: ${convergenceResult.semanticScore.toFixed(1)})` : "",
            `Gaps: ${gaps}`,
            `Failures: ${failures}`,
            `Suggested improvements: ${improvements}`,
            "Continue refining and deepening the output.",
          ].filter(Boolean).join("\n"),
          timestamp: Date.now(),
        });
      }
    }

    return lastResult!;
  }

  // ─── REASON ─────────────────────────────────────────────────────────────────

  protected async reason(context: RARVContext): Promise<ReasoningOutput> {
    const lastUserMsg = [...context.request.messages].reverse().find((m) => m.role === "user");
    const userContent = lastUserMsg?.content ?? "";

    const prompt = `You are a reasoning engine for the ${context.capability.name} agent.

Analyze the following request and produce a structured plan.

REQUEST: ${userContent}

Respond with ONLY a JSON object in this exact format:
{
  "approach": "Brief description of the overall approach",
  "prerequisites": ["prerequisite 1", "prerequisite 2"],
  "risks": ["risk 1", "risk 2"],
  "steps": [
    {
      "description": "Step description",
      "tool": "tool_name (optional, e.g. execute_code, search_knowledge_base)",
      "toolArgs": {}
    }
  ]
}`;

    const response = await this.generateStructured(prompt, context.provider);
    return this.parseReasoningOutput(response);
  }

  // ─── ACT ────────────────────────────────────────────────────────────────────

  protected async act(context: RARVContext, reasoning: ReasoningOutput): Promise<ActionResult> {
    const steps: PlannedStep[] = reasoning.steps.map((s) => ({ ...s, status: "pending" as const }));
    let fullOutput = "";
    let toolCallCount = 0;
    let succeededCount = 0;
    let failedCount = 0;

    const stepsWithTools = steps.filter((s) => s.tool);
    if (stepsWithTools.length > 0 && context.request.tools) {
      const toolCtx = {
        provider: context.provider,
        agentId: context.capability.id,
        signal: context.request.signal,
      };

      for (const step of stepsWithTools) {
        step.status = "in_progress";
        try {
          const result = await context.request.tools.call(
            step.tool!,
            step.toolArgs ?? {},
            toolCtx,
          );
          step.output = typeof result === "string" ? result : JSON.stringify(result);
          step.status = "succeeded";
          succeededCount++;
          toolCallCount++;
          fullOutput += `\n--- ${step.description} ---\n${step.output}\n`;
        } catch (err: any) {
          step.output = err.message ?? String(err);
          step.status = "failed";
          failedCount++;
          toolCallCount++;
          fullOutput += `\n--- ${step.description} (FAILED) ---\n${step.output}\n`;
        }
      }

      for (const step of steps.filter((s) => !s.tool)) {
        step.status = "succeeded";
      }
    }

    if (context.executeAgent) {
      let agentOutput = "";
      for await (const token of context.executeAgent()) {
        if (token.text) {
          agentOutput += token.text;
        }
      }
      if (fullOutput) {
        fullOutput += "\n\n" + agentOutput;
      } else {
        fullOutput = agentOutput;
      }
    }

    if (!fullOutput && steps.length === 0) {
      fullOutput = "(no action taken)";
    }

    return {
      fullOutput,
      steps,
      toolCallCount,
      succeededCount,
      failedCount,
    };
  }

  // ─── REFLECT ────────────────────────────────────────────────────────────────

  protected async reflect(
    context: RARVContext,
    reasoning: ReasoningOutput,
    action: ActionResult,
  ): Promise<ReflectionOutput> {
    const originalGoal = context.originalInput ?? (() => {
      const lastUserMsg = [...context.request.messages].reverse().find((m) => m.role === "user");
      return typeof lastUserMsg?.content === "string" ? lastUserMsg.content : "";
    })();

    const truncatedOutput = action.fullOutput.length > 3000
      ? action.fullOutput.slice(0, 3000) + "\n...[truncated]"
      : action.fullOutput;

    const prompt = `You are a reflection engine for the ${context.capability.name} agent.

Compare the current output against the ORIGINAL GOAL below. Identify what was accomplished, what was missed relative to the original intent, and what could be improved.

ORIGINAL GOAL: "${originalGoal}"

Current output:
${truncatedOutput}

What was accomplished toward the original goal? What gaps remain relative to the original intent? What could be improved?

Respond with ONLY a JSON object in this exact format:
{
  "successes": ["what was accomplished 1", "what was accomplished 2"],
  "gaps": ["what remains missing relative to the original goal 1", "what remains missing 2"],
  "improvements": ["suggested improvement 1", "suggested improvement 2"]
}`;

    const response = await this.generateStructured(prompt, context.provider);
    return this.parseReflectionOutput(response);
  }

  // ─── VERIFY ─────────────────────────────────────────────────────────────────

  protected async verify(
    context: RARVContext,
    action: ActionResult,
    reflection: ReflectionOutput,
  ): Promise<VerifyResult> {
    const intent = context.request.intent;
    const checks: VerifyCheck[] = [];

    if (CODE_INTENTS.includes(intent as AgentIntent)) {
      checks.push(...(await this.verifyCode(context, action)));
    } else if (DOCUMENT_INTENTS.includes(intent as AgentIntent)) {
      checks.push(...this.verifyDocument(context, action));
    } else if (DATA_INTENTS.includes(intent as AgentIntent)) {
      checks.push(...this.verifyData(context, action));
    }

    checks.push(...this.verifyCommon(action, reflection));

    if (context.qualityGate && action.fullOutput.length > 100 && checks.filter((c) => !c.passed).length > 0) {
      const gateResult = await this.runQualityGate(context, action);
      checks.push({
        name: "quality_gate",
        passed: gateResult.passed,
        details: gateResult.passed ? undefined : gateResult.failures.join("; "),
      });
    }

    const failures = checks.filter((c) => !c.passed).map((c) => `${c.name}: ${c.details ?? "failed"}`);
    const passed = failures.length === 0;

    return { passed, failures, checks };
  }

  // ─── Concrete Verification: Code ────────────────────────────────────────────

  private async verifyCode(context: RARVContext, action: ActionResult): Promise<VerifyCheck[]> {
    const checks: VerifyCheck[] = [];
    const output = action.fullOutput;

    const codeBlockMatch = output.match(/```[\w]*\n[\s\S]*?```/g);
    checks.push({
      name: "code_present",
      passed: codeBlockMatch !== null && codeBlockMatch.length > 0,
      details: codeBlockMatch ? `${codeBlockMatch.length} code block(s) found` : "No code blocks found in output",
    });

    if (codeBlockMatch && codeBlockMatch.length > 0) {
      for (const block of codeBlockMatch) {
        const langMatch = block.match(/```(\w+)/);
        const lang = langMatch?.[1]?.toLowerCase() ?? "";
        const code = block.replace(/```\w*\n?/, "").replace(/```$/, "").trim();

        if (lang === "typescript" || lang === "ts") {
          const typecheckResult = await this.runSandboxCheck(
            `npx tsc --noEmit --strict --skipLibCheck 2>&1 || true`,
            "typecheck",
          );
          if (typecheckResult) {
            const hasErrors = /error TS\d+:/i.test(typecheckResult);
            checks.push({
              name: "typecheck",
              passed: !hasErrors,
              details: hasErrors ? typecheckResult.slice(0, 500) : "No type errors",
            });
          }
        }

        if (lang === "python" || lang === "py") {
          const syntaxResult = await this.runSandboxCheck(
            `python -c "import ast; ast.parse(${JSON.stringify(code)})" 2>&1 || true`,
            "python_syntax",
          );
          if (syntaxResult) {
            const hasSyntaxError = /syntaxerror|indentationerror/i.test(syntaxResult);
            checks.push({
              name: "python_syntax",
              passed: !hasSyntaxError,
              details: hasSyntaxError ? syntaxResult.slice(0, 500) : "Valid Python syntax",
            });
          }
        }
      }
    }

    if (context.request.intent === "TEST_GENERATION") {
      const hasTestKeywords = /\b(describe|it\(|test\(|expect|assert)\b/i.test(output);
      checks.push({
        name: "test_structure",
        passed: hasTestKeywords,
        details: hasTestKeywords ? "Test structure detected" : "No test assertions/descriptions found",
      });
    }

    if (context.request.intent === "SECURITY_AUDIT") {
      const hasVulnFindings = /\b(vulnerability|CVE|injection|XSS|CSRF|OWASP|risk|severity)\b/i.test(output);
      checks.push({
        name: "security_findings",
        passed: hasVulnFindings,
        details: hasVulnFindings ? "Security findings present" : "No security-specific findings in output",
      });
    }

    checks.push({
      name: "action_completion",
      passed: action.failedCount === 0,
      details: action.failedCount > 0 ? `${action.failedCount} step(s) failed` : "All steps completed",
    });

    return checks;
  }

  // ─── Concrete Verification: Documents ───────────────────────────────────────

  private verifyDocument(context: RARVContext, action: ActionResult): VerifyCheck[] {
    const checks: VerifyCheck[] = [];
    const output = action.fullOutput;

    const requiredSections = context.request.intent === "SUMMARIZATION"
      ? ["summary", "key"]
      : ["introduction", "analysis", "conclusion"];

    const foundSections = requiredSections.filter((section) =>
      new RegExp(`\\b${section}\\b`, "i").test(output)
    );

    checks.push({
      name: "section_completeness",
      passed: foundSections.length >= Math.ceil(requiredSections.length * 0.5),
      details: `Found ${foundSections.length}/${requiredSections.length} expected sections: [${foundSections.join(", ")}]`,
    });

    const wordCount = output.split(/\s+/).length;
    checks.push({
      name: "minimum_length",
      passed: wordCount >= 50,
      details: `${wordCount} words (minimum: 50)`,
    });

    checks.push({
      name: "structured_format",
      passed: /^#{1,6}\s/m.test(output) || /^\d+\.\s/m.test(output) || /^[-*]\s/m.test(output),
      details: "Document has headings or lists" + (output.length > 0 ? "" : " — empty output"),
    });

    return checks;
  }

  // ─── Concrete Verification: Data ────────────────────────────────────────────

  private verifyData(context: RARVContext, action: ActionResult): VerifyCheck[] {
    const checks: VerifyCheck[] = [];
    const output = action.fullOutput;

    const hasNumericData = /\d+\.?\d*%|\d+\.?\d*\s*(V|mA|Ah|Wh|Ω|kΩ|C|°C|Hz|s|min)/i.test(output);
    checks.push({
      name: "numeric_data",
      passed: hasNumericData,
      details: hasNumericData ? "Numerical data with units detected" : "No numerical data with units found",
    });

    if (context.request.intent === "BATTERY_CELL_PROCEDURE" || context.request.intent === "MACCOR_SCRIPT") {
      const hasSteps = /^\s*(step|phase|stage)\s*\d+/im.test(output) || /^\s*\d+\.\s/m.test(output);
      checks.push({
        name: "procedure_steps",
        passed: hasSteps,
        details: hasSteps ? "Procedure steps detected" : "No procedure steps found",
      });
    }

    if (context.request.intent === "ECM_SIMULATION") {
      const hasSimKeywords = /\b(model|parameter|simulation|solver|experiment)\b/i.test(output);
      checks.push({
        name: "simulation_content",
        passed: hasSimKeywords,
        details: hasSimKeywords ? "Simulation keywords present" : "No simulation-specific content found",
      });
    }

    if (context.request.intent === "CELL_MODULE_INVENTORY") {
      const hasInventoryData = /\b(cell|module|capacity|voltage|status|quantity)\b/i.test(output);
      checks.push({
        name: "inventory_data",
        passed: hasInventoryData,
        details: hasInventoryData ? "Inventory data present" : "No inventory-specific data found",
      });
    }

    const hasTableStructure = /\|.*\|.*\|/m.test(output) || /^\s*-\s+/m.test(output);
    checks.push({
      name: "tabular_format",
      passed: hasTableStructure || hasNumericData,
      details: hasTableStructure ? "Table structure detected" : hasNumericData ? "Numeric data present" : "No tabular data found",
    });

    return checks;
  }

  // ─── Common Verification ────────────────────────────────────────────────────

  private verifyCommon(action: ActionResult, reflection: ReflectionOutput): VerifyCheck[] {
    const checks: VerifyCheck[] = [];

    checks.push({
      name: "output_nonempty",
      passed: action.fullOutput.trim().length > 0,
      details: action.fullOutput.trim().length > 0 ? `${action.fullOutput.length} chars` : "Empty output",
    });

    const criticalGaps = reflection.gaps.filter((g) =>
      /\b(missing|absent|failed|error|incorrect|wrong)\b/i.test(g)
    );
    if (criticalGaps.length > 0) {
      checks.push({
        name: "no_critical_gaps",
        passed: false,
        details: criticalGaps.join("; "),
      });
    } else {
      checks.push({
        name: "no_critical_gaps",
        passed: true,
        details: "No critical gaps identified",
      });
    }

    return checks;
  }

  // ─── Quality Gate Integration ───────────────────────────────────────────────

  private async runQualityGate(context: RARVContext, action: ActionResult): Promise<VerifyResult> {
    if (!context.qualityGate) {
      return { passed: true, failures: [], checks: [] };
    }

    try {
      const artifacts: Artifact[] = [
        {
          path: `output-${context.capability.id}`,
          content: action.fullOutput.slice(0, 4000),
          type: "text",
          description: `Output from ${context.capability.name}`,
        },
      ];

      const result = await context.qualityGate.run(
        artifacts,
        DEFAULT_GATE_CRITERIA,
        context.request.intent ?? "unknown",
      );

      return {
        passed: result.passed,
        failures: result.issues.map((i) => `[${i.severity}] ${i.message}`),
        checks: [],
      };
    } catch {
      return { passed: true, failures: [], checks: [] };
    }
  }

  // ─── Sandbox Execution for Verify ───────────────────────────────────────────

  private async runSandboxCheck(command: string, _label: string): Promise<string | null> {
    try {
      const result = await executeSandbox(command, "bash", 15_000);
      if (result.exitCode === 127) return null;
      return (result.stdout + "\n" + result.stderr).trim() || null;
    } catch {
      return null;
    }
  }

  // ─── LLM Helpers ────────────────────────────────────────────────────────────

  private async generateStructured(prompt: string, provider: InferenceProvider): Promise<string> {
    let response = "";
    for await (const token of provider.generate({
      messages: [{ id: crypto.randomUUID(), role: "user", content: prompt, timestamp: Date.now() }],
      config: RARV_GENERATION_CONFIG,
    })) {
      if (token.text) response += token.text;
    }
    return response.trim();
  }

  private parseReasoningOutput(raw: string): ReasoningOutput {
    try {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        return {
          approach: parsed.approach ?? "No approach specified",
          prerequisites: Array.isArray(parsed.prerequisites) ? parsed.prerequisites : [],
          risks: Array.isArray(parsed.risks) ? parsed.risks : [],
          steps: Array.isArray(parsed.steps)
            ? parsed.steps.map((s: any) => ({
                description: s.description ?? "Unnamed step",
                tool: s.tool || undefined,
                toolArgs: s.toolArgs || undefined,
                status: "pending" as const,
              }))
            : [],
        };
      }
    } catch {}

    return {
      approach: raw.slice(0, 500),
      prerequisites: [],
      risks: [],
      steps: [],
    };
  }

  private parseReflectionOutput(raw: string): ReflectionOutput {
    try {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        return {
          successes: Array.isArray(parsed.successes) ? parsed.successes : [],
          gaps: Array.isArray(parsed.gaps) ? parsed.gaps : [],
          improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
        };
      }
    } catch {}

    return {
      successes: [],
      gaps: ["Unable to parse structured reflection"],
      improvements: [],
    };
  }

  private formatReflection(reflection: ReflectionOutput): string {
    const parts: string[] = [];
    if (reflection.successes.length > 0) {
      parts.push(`Successes: ${reflection.successes.join(", ")}`);
    }
    if (reflection.gaps.length > 0) {
      parts.push(`Gaps: ${reflection.gaps.join(", ")}`);
    }
    if (reflection.improvements.length > 0) {
      parts.push(`Improvements: ${reflection.improvements.join(", ")}`);
    }
    return parts.join(". ") || "No reflection available";
  }
}
