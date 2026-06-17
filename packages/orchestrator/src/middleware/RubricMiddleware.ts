import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import type { InferenceProvider, ChatMessage, Token, ToolDefinition } from "@agentix/inference";
import { z } from "zod/v4";

// ─── Grader Response Schema ─────────────────────────────────────────────────

const CriterionSchema = z.object({
  name: z.string().min(1),
  passed: z.boolean(),
  gap: z.string().optional(),
}).refine(
  (c) => c.passed === true || (typeof c.gap === "string" && c.gap.trim().length > 0),
  { message: "gap is required when passed is false", path: ["gap"] },
);

const GraderResultEnum = z.enum(["satisfied", "needs_revision", "failed"]);

export const GraderResponseSchema = z.object({
  result: GraderResultEnum,
  criteria: z.array(CriterionSchema),
}).refine(
  (d) => {
    const allPass = d.criteria.every((c) => c.passed);
    const anyFail = d.criteria.some((c) => !c.passed);
    if (d.result === "satisfied" && anyFail) return false;
    if (d.result === "needs_revision" && allPass && d.criteria.length > 0) return false;
    return true;
  },
  { message: "Cross-field inconsistency: result contradicts criteria pass/fail state", path: ["result"] },
);

export type GraderResponse = z.infer<typeof GraderResponseSchema>;

export interface RubricCriterion {
  name: string;
  description: string;
}

export interface RubricConfig {
  rubric: RubricCriterion[];
  maxIterations?: number;
  maxMessages?: number;
  maxCharsPerMessage?: number;
  enableVerificationTools?: boolean;
}

// ─── Prompt Injection Defense ────────────────────────────────────────────────

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function sanitizeDelimitedContent(content: string, nonce: string): string {
  const openRe = new RegExp(`<rubric-${nonce}>`, "gi");
  const closeRe = new RegExp(`</rubric-${nonce}>`, "gi");
  const tOpenRe = new RegExp(`<transcript-${nonce}>`, "gi");
  const tCloseRe = new RegExp(`</transcript-${nonce}>`, "gi");
  let sanitized = content;
  sanitized = sanitized.replace(openRe, `<rubric-\\u0024{nonce}-escaped>`);
  sanitized = sanitized.replace(closeRe, `</rubric-\\u0024{nonce}-escaped>`);
  sanitized = sanitized.replace(tOpenRe, `<transcript-\\u0024{nonce}-escaped>`);
  sanitized = sanitized.replace(tCloseRe, `</transcript-\\u0024{nonce}-escaped>`);
  return sanitized;
}

// ─── Bounded Transcript Builder ──────────────────────────────────────────────

function buildBoundedTranscript(
  messages: ChatMessage[],
  originalUserPrompt: string,
  maxMessages: number,
  maxCharsPerMessage: number,
): string {
  const truncated = messages.slice(-maxMessages);
  const parts: string[] = [];
  for (const msg of truncated) {
    const content = msg.content.length > maxCharsPerMessage
      ? msg.content.slice(0, maxCharsPerMessage) + "\n[...truncated]"
      : msg.content;
    parts.push(`[${msg.role}]: ${content}`);
  }
  const firstUser = messages.find((m) => m.role === "user");
  const original = firstUser && firstUser !== truncated[0]
    ? `\n\n[Original user prompt]: ${originalUserPrompt.slice(0, maxCharsPerMessage)}`
    : "";
  return parts.join("\n\n") + original;
}

// ─── Verification Tool Definitions ──────────────────────────────────────────

const VERIFICATION_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read a file from disk to verify its contents. Use this to gather fresh evidence.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Absolute or relative file path to read" },
          offset: { type: "number", description: "Line offset to start reading from (0-indexed)" },
          limit: { type: "number", description: "Maximum number of lines to read" },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_test",
      description: "Run a test command to verify correctness. Returns stdout, stderr, and exit code.",
      parameters: {
        type: "object",
        properties: {
          command: { type: "string", description: "The test command to execute (e.g. 'npm test', 'pytest')" },
          timeout_ms: { type: "number", description: "Timeout in milliseconds (default 30000)" },
        },
        required: ["command"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_files",
      description: "List files in a directory to verify project structure.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Directory path to list" },
          pattern: { type: "string", description: "Glob pattern to filter files (e.g. '**/*.ts')" },
        },
        required: ["path"],
      },
    },
  },
];

// ─── Grader Sub-Agent ────────────────────────────────────────────────────────

interface GraderCallResult {
  response: GraderResponse;
  rawText: string;
}

async function callGrader(
  provider: InferenceProvider,
  rubric: RubricCriterion[],
  transcript: string,
  output: string,
  nonce: string,
  enableTools: boolean,
  signal?: AbortSignal,
): Promise<GraderCallResult> {
  const safeTranscript = sanitizeDelimitedContent(transcript, nonce);
  const safeOutput = sanitizeDelimitedContent(output, nonce);

  const rubricLines = rubric.map((r, i) => `${i + 1}. **${r.name}**: ${r.description}`).join("\n");

  const systemPrompt = `You are a rigorous Grader sub-agent. Your sole job is to evaluate the agent output against a rubric derived from the validated plan. You MUST be objective and evidence-based.

CRITICAL RULES:
- You MUST produce valid JSON matching the GraderResponse schema.
- If a criterion is not met, you MUST provide a specific gap description.
- Do NOT output result="satisfied" if any criterion has passed=false.
- Do NOT output result="needs_revision" if ALL criteria pass.
- If criteria are met, output result="satisfied".
- If specific criteria fail and revision is feasible, output result="needs_revision".
- If the output fundamentally fails or is dangerous, output result="failed".
- Prohibited hedging: do not say "should work" or "probably passes". Only verifiable facts.
${enableTools ? `- You have access to verification tools (read_file, run_test, list_files). Use them to gather FRESH EVIDENCE rather than relying solely on the transcript.` : ""}`;

  const userPrompt = `<rubric-${nonce}>
${rubricLines}
</rubric-${nonce}>

<transcript-${nonce}>
${safeTranscript}
</transcript-${nonce}>

<output-${nonce}>
${safeOutput}
</output-${nonce}>

Evaluate the output against the rubric above. Respond with ONLY a JSON object:
{
  "result": "satisfied" | "needs_revision" | "failed",
  "criteria": [
    { "name": "<criterion name>", "passed": true/false, "gap": "<required when passed=false>" }
  ]
}`;

  const request: any = {
    messages: [
      { id: "grader-system", role: "system", content: systemPrompt, timestamp: Date.now() },
      { id: "grader-user", role: "user", content: userPrompt, timestamp: Date.now() },
    ],
    config: { temperature: 0, max_new_tokens: 2048, do_sample: false, top_p: 1.0, top_k: 50, repetition_penalty: 1.1 },
    signal,
  };

  if (enableTools) {
    request.tools = VERIFICATION_TOOLS;
    request.tool_choice = "auto";
  }

  let rawText = "";
  for await (const token of provider.generate(request)) {
    if (token.text) rawText += token.text;
  }

  const parsed = parseGraderJSON(rawText);
  const validated = GraderResponseSchema.safeParse(parsed);

  if (!validated.success) {
    const fallback: GraderResponse = {
      result: "needs_revision",
      criteria: rubric.map((r) => ({
        name: r.name,
        passed: false,
        gap: `Grader output could not be validated: ${validated.error.issues.map((i) => i.message).join("; ")}`,
      })),
    };
    return { response: fallback, rawText };
  }

  return { response: validated.data, rawText };
}

function parseGraderJSON(raw: string): unknown {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

// ─── RubricMiddleware ────────────────────────────────────────────────────────

export class RubricMiddleware extends AgentMiddleware {
  readonly name = "rubric";

  private provider: InferenceProvider;
  private config: Omit<Required<RubricConfig>, "rubric"> & { rubric: RubricCriterion[] };

  constructor(provider: InferenceProvider, config: RubricConfig) {
    super();
    this.provider = provider;
    this.config = {
      rubric: config.rubric,
      maxIterations: config.maxIterations ?? 20,
      maxMessages: config.maxMessages ?? 30,
      maxCharsPerMessage: config.maxCharsPerMessage ?? 4000,
      enableVerificationTools: config.enableVerificationTools ?? false,
    };
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const rubric = this.resolveRubric(ctx);
    if (rubric.length === 0) {
      await next();
      return;
    }

    let iteration = 0;
    let lastGraderResponse: GraderResponse | null = null;

    do {
      iteration++;

      if (iteration > 1) {
        const gaps = lastGraderResponse?.criteria
          .filter((c) => !c.passed)
          .map((c) => `- **${c.name}**: ${c.gap ?? "No gap description provided"}`)
          .join("\n") ?? "No specific gaps identified.";

        const feedbackMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: "user",
          content: `[Rubric Grader — Revision Request (iteration ${iteration}/${this.config.maxIterations})]\n\nThe following criteria were not satisfied:\n\n${gaps}\n\nPlease revise your output to address these gaps.`,
          timestamp: Date.now(),
        };
        ctx.request.messages.push(feedbackMessage);
        ctx.collectedOutput = "";
      }

      await next();

      if (!ctx.collectedOutput || ctx.collectedOutput.trim().length === 0) {
        break;
      }

      const nonce = generateNonce();
      const lastUserMsg = [...ctx.request.messages].reverse().find((m) => m.role === "user");
      const originalPrompt = typeof lastUserMsg?.content === "string" ? lastUserMsg.content : (lastUserMsg?.content as import("@agentix/inference").ChatMessageContentPart[] | undefined)?.filter((p) => p.type === "text").map((p) => p.text ?? "").join("\n") ?? "";

      const transcript = buildBoundedTranscript(
        ctx.request.messages,
        originalPrompt,
        this.config.maxMessages,
        this.config.maxCharsPerMessage,
      );

      const graderResult = await callGrader(
        this.provider,
        rubric,
        transcript,
        ctx.collectedOutput,
        nonce,
        this.config.enableVerificationTools,
        ctx.request.signal,
      );

      lastGraderResponse = graderResult.response;

      ctx.metadata[`rubric_iteration_${iteration}`] = {
        result: graderResult.response.result,
        criteriaCount: graderResult.response.criteria.length,
        passedCount: graderResult.response.criteria.filter((c) => c.passed).length,
        failedCount: graderResult.response.criteria.filter((c) => !c.passed).length,
      };

      if (graderResult.response.result === "satisfied") {
        ctx.metadata.rubricFinalResult = "satisfied";
        ctx.metadata.rubricIterations = iteration;
        return;
      }

      if (graderResult.response.result === "failed") {
        ctx.metadata.rubricFinalResult = "failed";
        ctx.metadata.rubricIterations = iteration;
        ctx.collectedOutput += `\n\n--- Rubric Grader: FAILED (iteration ${iteration}) ---\nThe grader determined the output fundamentally fails the plan. No further revisions will be attempted.`;
        return;
      }

    } while (iteration < this.config.maxIterations);

    if (lastGraderResponse && lastGraderResponse.result === "needs_revision") {
      ctx.metadata.rubricFinalResult = "max_iterations_reached";
      ctx.metadata.rubricIterations = iteration;
      const remainingGaps = lastGraderResponse.criteria
        .filter((c) => !c.passed)
        .map((c) => `- **${c.name}**: ${c.gap ?? "No gap description"}`)
        .join("\n");
      ctx.collectedOutput += `\n\n--- Rubric Grader: Max iterations (${this.config.maxIterations}) reached ---\nUnresolved gaps:\n${remainingGaps}`;
    }
  }

  private resolveRubric(ctx: MiddlewareContext): RubricCriterion[] {
    if (this.config.rubric.length > 0) {
      return this.config.rubric;
    }

    const planRubric = ctx.metadata.validatedPlanRubric;
    if (Array.isArray(planRubric)) {
      return planRubric as RubricCriterion[];
    }

    const intent = ctx.intent;
    if (intent) {
      return this.intentDefaultRubric(intent);
    }

    return [];
  }

  private intentDefaultRubric(intent: string): RubricCriterion[] {
    const codeIntents = new Set(["CODE_GENERATION", "CODE_EXECUTION", "CODE_REVIEW", "SECURITY_AUDIT", "TEST_GENERATION"]);
    const docIntents = new Set(["DOCUMENT_ANALYSIS", "SUMMARIZATION"]);
    const researchIntents = new Set(["GENERAL_CHAT", "GITHUB_ANALYSIS", "SKILL_MANAGEMENT"]);

    if (codeIntents.has(intent)) {
      return [
        { name: "completeness", description: "Output fully addresses the request with no missing parts" },
        { name: "correctness", description: "Code is syntactically valid and logically sound" },
        { name: "no_hardcoded_secrets", description: "No API keys, passwords, or tokens are hardcoded" },
        { name: "error_handling", description: "Edge cases and errors are handled appropriately" },
      ];
    }

    if (docIntents.has(intent)) {
      return [
        { name: "completeness", description: "All requested sections are present with no stubs or placeholders" },
        { name: "accuracy", description: "Content is factually correct and internally consistent" },
        { name: "formatting", description: "Output is properly formatted with clear structure" },
      ];
    }

    if (researchIntents.has(intent)) {
      return [
        { name: "relevance", description: "Output directly addresses the user's question" },
        { name: "evidence", description: "Claims are supported by references or data" },
      ];
    }

    return [
      { name: "completeness", description: "Output addresses the request fully" },
      { name: "correctness", description: "Output is factually and logically sound" },
    ];
  }
}
