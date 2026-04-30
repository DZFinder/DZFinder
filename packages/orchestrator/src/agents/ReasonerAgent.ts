import type { InferenceProvider, ChatMessage, GenerationConfig } from "@agentix/inference";
import type { AgentCapability, Observation, ReActDecision } from "../types.ts";

// Truncate long observations so they don't flood the Reasoner's context
const MAX_OBS_CHARS = 2_000;

// ─── Prompt builders ──────────────────────────────────────────────────────────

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

  return `You are the Reasoning engine of a ReAct (Reason + Act) multi-agent system. \
You control a set of specialist agents and decide — one step at a time — which agent to call next, or when the task is fully complete.

Available agents:
${agentList}

── ReAct Decision Rules ─────────────────────────────────────────────────────────
1. In "thought", reason step-by-step: what has been done, what is still missing, and what the next best action is.
2. If ALL parts of the user's request are already fully answered by the observations, output action "done". \
   The last observation will be shown to the user as the final answer.
3. To call an agent, output action "run_agent" with a precise agentId and a specific instruction.
4. Only call "ask_user" if the request is genuinely ambiguous and you cannot proceed without clarification. \
   Always prefer making a reasonable assumption over asking.
5. Respect data-format dependencies: if an agent's skill says it "accepts: standardized procedure", \
   it REQUIRES output from the agent that produces that format. Never feed raw user text directly to a \
   downstream-only agent — always insert the standardization step first.
6. MODIFICATION AWARENESS: If the conversation history or the user's current message shows that the input \
   has changed (different numbers, rates, voltages, new steps, explicit corrections like "change", "update", \
   "actually", "instead of"), you MUST re-run the full upstream pipeline even if a prior standardization or \
   simulation result already exists in the observations or conversation history.
7. Do not repeat an agent call with the identical instruction if it already produced a valid observation. \
   If the output was incorrect, adjust the instruction or try a different approach.
8. Be efficient: never add a step that is not required to satisfy the user's request. \
   If the task is done, say "done" immediately.

Respond ONLY with valid JSON — no markdown, no extra text:
{
  "thought": "<your step-by-step reasoning>",
  "action": "run_agent" | "done" | "ask_user",
  "agentId": "<id>",            // required for run_agent
  "label": "<short UI label>",  // required for run_agent (e.g. "Standardise procedure")
  "instruction": "<task>",      // required for run_agent (specific sub-task for the chosen agent)
  "question": "<text>"          // required for ask_user
}`;
}

function buildUserPrompt(messages: ChatMessage[], observations: Observation[]): string {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const userRequest = lastUser?.content ?? "";

  // Include recent conversation so the Reasoner can detect follow-ups and modifications
  const history = messages
    .filter((m) => m.role !== "system" && m.id !== lastUser?.id)
    .slice(-6)
    .map((m) => `[${m.role === "user" ? "User" : "Assistant"}]: ${m.content.slice(0, 700)}`)
    .join("\n");

  const obsText =
    observations.length === 0
      ? "None yet — this is the first action in this turn."
      : observations
          .map((o, i) => {
            const body = o.output.slice(0, MAX_OBS_CHARS);
            const truncated = o.output.length > MAX_OBS_CHARS ? "\n…(truncated)" : "";
            return `--- Observation ${i + 1} [${o.agentId} / "${o.label}"] ---\n${body}${truncated}`;
          })
          .join("\n\n");

  return [
    history ? `Conversation history (oldest first — use this to detect any input changes):\n${history}` : "",
    `User's current request: ${userRequest}`,
    `\nObservations collected so far this turn:\n${obsText}`,
    `\nWhat is the next action?`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ─── ReasonerAgent ────────────────────────────────────────────────────────────

export class ReasonerAgent {
  constructor(private provider: InferenceProvider) {}

  /**
   * Core ReAct reasoning call. Given the full conversation, all observations
   * collected so far, and the list of available agents, returns the next decision.
   */
  async decide(
    messages: ChatMessage[],
    observations: Observation[],
    agents: AgentCapability[],
    config: GenerationConfig,
    signal?: AbortSignal,
  ): Promise<ReActDecision> {
    const planMessages: ChatMessage[] = [
      {
        id: "reasoner-system",
        role: "system",
        content: buildSystemPrompt(agents),
        timestamp: Date.now(),
      },
      {
        id: "reasoner-user",
        role: "user",
        content: buildUserPrompt(messages, observations),
        timestamp: Date.now(),
      },
    ];

    const reasonerConfig: GenerationConfig = {
      ...config,
      max_new_tokens: 600,
      temperature: 0.1,
      do_sample: false,
    };

    let raw = "";
    try {
      for await (const token of this.provider.generate({
        messages: planMessages,
        config: reasonerConfig,
        signal,
      })) {
        if (token.isFinal) break;
        raw += token.text;
      }
      return this.parse(raw.trim());
    } catch {
      return { thought: "Reasoning failed — marking task as done.", action: "done" };
    }
  }

  // ── JSON parsing ─────────────────────────────────────────────────────────────

  private parse(raw: string): ReActDecision {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return { thought: raw.slice(0, 300), action: "done" };

    try {
      const parsed = JSON.parse(match[0]) as Partial<ReActDecision>;
      const action =
        parsed.action === "run_agent" || parsed.action === "ask_user"
          ? parsed.action
          : "done";

      return {
        thought: typeof parsed.thought === "string" ? parsed.thought : "",
        action,
        agentId: typeof parsed.agentId === "string" ? parsed.agentId : undefined,
        label: typeof parsed.label === "string" ? parsed.label : undefined,
        instruction: typeof parsed.instruction === "string" ? parsed.instruction : undefined,
        question: typeof parsed.question === "string" ? parsed.question : undefined,
      };
    } catch {
      return { thought: raw.slice(0, 300), action: "done" };
    }
  }
}
