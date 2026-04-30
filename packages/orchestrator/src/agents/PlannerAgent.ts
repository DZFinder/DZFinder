import type { InferenceProvider, ChatMessage, GenerationConfig } from "@agentix/inference";
import type { AgentCapability, ExecutionPlan, PlanStep } from "../types.ts";

// ─── System prompt ────────────────────────────────────────────────────────────

function buildSystemPrompt(agents: AgentCapability[]): string {
  const agentList = agents
    .map((a) => {
      const skillLines = (a.skills ?? [])
        .map((s) => {
          const parts: string[] = [];
          if (s.inputModes?.length) parts.push(`accepts: ${s.inputModes.join(", ")}`);
          if (s.outputModes?.length) parts.push(`produces: ${s.outputModes.join(", ")}`);
          if (s.tags?.length) parts.push(`tags: ${s.tags.join(", ")}`);
          return `    └─ "${s.name}": ${s.description}${parts.length ? ` [${parts.join(" | ")}]` : ""}`;
        })
        .join("\n");
      return `- "${a.id}": ${a.description}${skillLines ? "\n" + skillLines : ""}`;
    })
    .join("\n\n");

  return `You are a planning agent for a multi-agent AI system. Your job is to decide whether a user request needs ONE agent or a SEQUENCE of agents working in order.

Available agents:
${agentList}

── Planning Rules ───────────────────────────────────────────────────────────────
1. If the request is clearly a single task, return a plan with ONE step.
2. If the request spans multiple distinct tasks that must be done in sequence — where one agent's output feeds the next — return MULTIPLE steps.
3. Respect data format dependencies: if an agent says it "accepts: standardized procedure", it REQUIRES output from the agent that produces that format. Never route raw input to a downstream-only agent.
4. Only include agents that are actually needed. Do not add steps for the sake of it.
5. The "instruction" field must be specific. For steps after the first, include "Use the previous step's output as context." — the system injects prior results automatically.

── Context & Modification Rules ────────────────────────────────────────────────
6. Read the conversation history carefully. It is labelled [User] / [Assistant] with oldest first.
7. If a prior [Assistant] message already contains completed work for an intermediate step, you MAY skip that step — BUT ONLY if the user's current message does NOT change the input in any way.
8. MODIFICATION DETECTION — If the user's message contains ANY of the following signals, the input has changed. Re-run the full pipeline from the first step that is affected:
     • Explicit edits  : "change", "update", "modify", "replace", "fix", "correct", "set X to Y", "instead of"
     • Corrections     : "actually", "wait,", "no,", "I meant", "not X but Y"
     • New values      : different numbers, rates, voltages, durations, temperatures, SOC levels, step counts
     • Additions/removals: "add a step", "remove step N", "skip the rest step", "include X", "without X"
     • Any procedure content that differs from what appears in the conversation history
9. When in doubt about whether the user modified the input — ASSUME THEY DID and re-run. Running a step unnecessarily is harmless; silently using stale data produces wrong results.
10. The user may refer to prior outputs with pronouns ("it", "this", "the procedure"). Look at the conversation history to resolve what they mean, then apply rules 7–9.

Respond ONLY with valid JSON in this exact shape, nothing else:
{
  "isSingleAgent": true | false,
  "steps": [
    { "index": 0, "agentId": "<agent-id>", "label": "<short UI label>", "instruction": "<task for this agent>" }
  ]
}`;
}

// ─── PlannerAgent ─────────────────────────────────────────────────────────────

export class PlannerAgent {
  constructor(private provider: InferenceProvider) {}

  async plan(
    messages: ChatMessage[],
    agents: AgentCapability[],
    config: GenerationConfig,
    signal?: AbortSignal,
  ): Promise<ExecutionPlan> {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return this.singleFallback();

    // Include recent context so the planner understands follow-ups and can
    // detect whether the user is modifying previously processed input.
    const recentHistory = messages
      .filter((m) => m.id !== lastUser.id && m.role !== "system")
      .slice(-6)
      .map((m) => `[${m.role === "user" ? "User" : "Assistant"}]: ${m.content.slice(0, 900)}`)
      .join("\n");

    const userContent = [
      recentHistory
        ? `Conversation history (oldest first):\n${recentHistory}`
        : "",
      `Current user request: ${lastUser.content}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const planMessages: ChatMessage[] = [
      {
        id: "planner-system",
        role: "system",
        content: buildSystemPrompt(agents),
        timestamp: Date.now(),
      },
      {
        id: "planner-user",
        role: "user",
        content: userContent,
        timestamp: Date.now(),
      },
    ];

    const planConfig: GenerationConfig = {
      ...config,
      max_new_tokens: 512,
      temperature: 0.1,
      do_sample: false,
    };

    let raw = "";
    try {
      for await (const token of this.provider.generate({
        messages: planMessages,
        config: planConfig,
        signal,
      })) {
        if (token.isFinal) break;
        raw += token.text;
      }

      return this.parse(raw.trim());
    } catch {
      return this.singleFallback();
    }
  }

  // ── Parsing ─────────────────────────────────────────────────────────────────

  private parse(raw: string): ExecutionPlan {
    // Extract JSON block (model may wrap it in markdown)
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return this.singleFallback();

    try {
      const parsed = JSON.parse(jsonMatch[0]) as {
        isSingleAgent?: boolean;
        steps?: Array<{
          index?: number;
          agentId?: string;
          label?: string;
          instruction?: string;
        }>;
      };

      const steps: PlanStep[] = (parsed.steps ?? [])
        .filter((s) => typeof s.agentId === "string" && s.agentId.length > 0)
        .map((s, i) => ({
          index: typeof s.index === "number" ? s.index : i,
          agentId: s.agentId as string,
          label: typeof s.label === "string" ? s.label : `Step ${i + 1}`,
          instruction: typeof s.instruction === "string" ? s.instruction : "",
        }));

      if (steps.length === 0) return this.singleFallback();

      return {
        steps,
        isSingleAgent: steps.length === 1 || parsed.isSingleAgent === true,
      };
    } catch {
      return this.singleFallback();
    }
  }

  // Fallback used when planning fails — caller will route via RouterAgent instead
  private singleFallback(): ExecutionPlan {
    return { steps: [], isSingleAgent: true };
  }
}
