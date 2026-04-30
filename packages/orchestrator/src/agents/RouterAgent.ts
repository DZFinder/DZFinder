import type { InferenceProvider, ChatMessage, GenerationConfig } from "@agentix/inference";
import type { AgentIntent, RouteDecision } from "../types";

const ROUTER_SYSTEM_PROMPT = `You are an intent classifier for an AI assistant. Analyze the user's latest message (and recent conversation context if provided) and classify it into exactly one of these intents:

- GENERAL_CHAT: General conversation, questions, explanations, creative writing, advice
- CODE_GENERATION: Writing, refactoring, reviewing, or debugging code
- CODE_EXECUTION: Running code, computing results, or executing scripts
- DOCUMENT_ANALYSIS: Analyzing uploaded files, PDFs, spreadsheets, or structured documents
- SUMMARIZATION: Summarizing text, articles, documents, or conversations
- GITHUB_ANALYSIS: Analyzing GitHub repositories, code structure, or pull requests
- BATTERY_CELL_PROCEDURE: Converting, standardizing, or analyzing battery test procedures, charge/discharge cycles, rest periods, CCCV steps, or any battery testing protocol
- PYBAMM_SIMULATION: Simulating a battery test profile or procedure, generating a battery simulation, running a PyBaMM simulation, visualising simulation results, translating a test procedure into PyBaMM experiment steps, or any request that involves simulating battery behaviour. IMPORTANT: if the user says "run the simulation", "simulate this", "simulate it", "run it", "simulate this test/procedure" — even as a short follow-up — always classify as PYBAMM_SIMULATION.
- MACCOR_SCRIPT: Generating a Maccor cycler script or procedure file (.000 XML or tabular CSV) from a battery test procedure, configuring Maccor step types, end conditions, safety limits, or reporting

Respond ONLY with a valid JSON object in this exact format, nothing else:
{"intent": "<INTENT>", "confidence": <0.0-1.0>, "delegateTo": "<agent-id>"}

Agent IDs:
- GENERAL_CHAT → "general-agent"
- CODE_GENERATION → "code-agent"
- CODE_EXECUTION → "code-agent"
- DOCUMENT_ANALYSIS → "document-agent"
- SUMMARIZATION → "summary-agent"
- GITHUB_ANALYSIS → "github-agent"
- BATTERY_CELL_PROCEDURE → "battery-agent"
- PYBAMM_SIMULATION → "pybamm-agent"
- MACCOR_SCRIPT → "maccor-agent"`;

const INTENT_TO_AGENT: Record<AgentIntent, string> = {
  GENERAL_CHAT: "general-agent",
  CODE_GENERATION: "code-agent",
  CODE_EXECUTION: "code-agent",
  DOCUMENT_ANALYSIS: "document-agent",
  SUMMARIZATION: "summary-agent",
  GITHUB_ANALYSIS: "github-agent",
  BATTERY_CELL_PROCEDURE: "battery-agent",
  PYBAMM_SIMULATION: "pybamm-agent",
  MACCOR_SCRIPT: "maccor-agent",
};

const FALLBACK_DECISION: RouteDecision = {
  intent: "GENERAL_CHAT",
  confidence: 1.0,
  delegateTo: "general-agent",
};

// ── Keyword pre-filters (bypass LLM routing for unambiguous intents) ──────────

const KEYWORD_RULES: Array<{ pattern: RegExp; decision: RouteDecision }> = [
  {
    // Simulation trigger — short imperative phrases about running a simulation
    pattern: /\b(run|execute|start|do|perform)\s+(the\s+)?(pybamm\s+)?sim(ulation)?s?\b|\bsimulate\s+(this|it|the\s+test|the\s+(procedure|protocol)|battery)\b|\brun\s+(it|this)\b/i,
    decision: { intent: "PYBAMM_SIMULATION", confidence: 0.95, delegateTo: "pybamm-agent" },
  },
  {
    // Maccor script generation
    pattern: /\b(generate|create|build|write|export)\s+(a\s+)?(maccor|\.000|cycler)\s+(script|procedure|file)\b/i,
    decision: { intent: "MACCOR_SCRIPT", confidence: 0.95, delegateTo: "maccor-agent" },
  },
  {
    // GitHub analysis
    pattern: /\bgithub\.com\/[^\s]+\b/i,
    decision: { intent: "GITHUB_ANALYSIS", confidence: 0.95, delegateTo: "github-agent" },
  },
];

export class RouterAgent {
  constructor(private provider: InferenceProvider) {}

  async route(
    messages: ChatMessage[],
    config: GenerationConfig,
    signal?: AbortSignal,
  ): Promise<RouteDecision> {
    const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUserMessage) return FALLBACK_DECISION;

    // ── Keyword pre-filter: bypass LLM for unambiguous intents ─────────────
    for (const { pattern, decision } of KEYWORD_RULES) {
      if (pattern.test(lastUserMessage.content)) {
        return decision;
      }
    }

    // Use the document/image context as hints if present
    const contextHints: string[] = [];
    if (lastUserMessage.documentText) contextHints.push("[User uploaded a document]");
    if (lastUserMessage.image) contextHints.push("[User sent an image]");

    // Include up to 3 recent prior turns so the router understands referential
    // follow-ups like "run the simulation for this test" / "simulate it" / "run it"
    const recentHistory = messages
      .filter((m) => m.id !== lastUserMessage.id && m.role !== "system")
      .slice(-3)
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content.slice(0, 400)}`)
      .join("\n");

    const userContent = [
      ...contextHints,
      recentHistory ? `Recent conversation:\n${recentHistory}` : "",
      `User's latest message: ${lastUserMessage.content}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const routingMessages: ChatMessage[] = [
      {
        id: "router-system",
        role: "system",
        content: ROUTER_SYSTEM_PROMPT,
        timestamp: Date.now(),
      },
      {
        id: "router-user",
        role: "user",
        content: userContent,
        timestamp: Date.now(),
      },
    ];

    const routingConfig: GenerationConfig = {
      ...config,
      max_new_tokens: 80,
      temperature: 0.1,
      do_sample: false,
    };

    let rawResponse = "";
    try {
      for await (const token of this.provider.generate({
        messages: routingMessages,
        config: routingConfig,
        signal,
      })) {
        if (!token.isFinal) {
          rawResponse += token.text;
        }
      }

      const jsonMatch = rawResponse.match(/\{[^}]+\}/);
      if (!jsonMatch) return FALLBACK_DECISION;

      const parsed = JSON.parse(jsonMatch[0]) as {
        intent: AgentIntent;
        confidence: number;
        delegateTo: string;
      };

      const intent = parsed.intent in INTENT_TO_AGENT ? parsed.intent : "GENERAL_CHAT";

      return {
        intent,
        confidence: parsed.confidence ?? 0.8,
        delegateTo: INTENT_TO_AGENT[intent],
      };
    } catch {
      return FALLBACK_DECISION;
    }
  }
}
