import type { InferenceProvider, ChatMessage, GenerationConfig, ChatMessageContentPart } from "@agentix/inference";
import type { AgentIntent, RouteDecision } from "../types";

/** Extract text from ChatMessage content (handles both string and array formats) */
function getTextContent(content: string | ChatMessageContentPart[] | undefined): string {
  if (!content) return "";
  if (typeof content === "string") return content;
  return content.filter(p => p.type === "text").map(p => p.text ?? "").join("\n");
}

const ROUTER_SYSTEM_PROMPT = `You are an intent classifier for an AI assistant. Analyze the user's latest message (and recent conversation context if provided) and classify it into exactly one of these intents:

- GENERAL_CHAT: General conversation, questions, explanations, creative writing, advice
- CODE_GENERATION: Writing, refactoring, reviewing, or debugging code
- CODE_EXECUTION: Running code, computing results, or executing scripts
- DOCUMENT_ANALYSIS: Analyzing uploaded files, PDFs, spreadsheets, or structured documents
- SUMMARIZATION: Summarizing text, articles, documents, or conversations
- GITHUB_ANALYSIS: Analyzing GitHub repositories, code structure, or pull requests
- BATTERY_CELL_PROCEDURE: Converting, standardizing, or analyzing battery test procedures, charge/discharge cycles, rest periods, CCCV steps, or any battery testing protocol
- ECM_SIMULATION: Simulating a battery test profile or procedure using Equivalent Circuit Model (ECM), generating a battery simulation, visualizing simulation results, or any request that involves simulating battery behaviour. IMPORTANT: if the user says "run the simulation", "simulate this", "simulate it", "run it", "simulate this test/procedure" — even as a short follow-up — always classify as ECM_SIMULATION.
- CELL_MODULE_INVENTORY: Questions about hardware, test objects, cell or module specifications. Examples: "what is the nominal capacity of CELLT505?", "who supplies component 1234?", "project details for module X", "search inventory for Y". If the user asks for properties (like size, weight, cell spec, location, nominal capacity) of any specific alphanumeric identifier, route to this!
- MACCOR_SCRIPT: Generating a Maccor cycler script or procedure file (.000 XML or tabular CSV) from a battery test procedure, configuring Maccor step types, end conditions, safety limits, or reporting
- SKILL_MANAGEMENT: Creating, editing, updating, removing, or patching an AI agent skill, workflow, or procedural instruction stored in the workspace knowledge base.

Respond ONLY with a valid JSON object in this exact format, nothing else:
{
  "tasks": [
    {
      "intent": "<INTENT>",
      "confidence": <0.0-1.0>,
      "delegateTo": "<agent-id>",
      "goal": "<what this specific task aims to achieve based on the user's prompt>"
    }
  ]
}
If the user's request contains multiple independent instructions, return multiple tasks. Otherwise, return just one.

Agent IDs:
- GENERAL_CHAT → "general-agent"
- CODE_GENERATION → "code-agent"
- CODE_EXECUTION → "code-agent"
- DOCUMENT_ANALYSIS → "document-agent"
- SUMMARIZATION → "summary-agent"
- GITHUB_ANALYSIS → "github-agent"
- BATTERY_CELL_PROCEDURE → "battery-agent"
- ECM_SIMULATION → "ecm-simulation-agent"
- CELL_MODULE_INVENTORY → "cell-module-inventory-agent"
- MACCOR_SCRIPT → "maccor-agent"
- SKILL_MANAGEMENT → "skill-manager-agent"`;

const INTENT_TO_AGENT: Record<AgentIntent, string> = {
  GENERAL_CHAT: "general-agent",
  CODE_GENERATION: "code-agent",
  CODE_EXECUTION: "code-agent",
  CODE_REVIEW: "code-agent",
  TEST_GENERATION: "code-agent",
  SECURITY_AUDIT: "code-agent",
  DOCUMENT_ANALYSIS: "document-agent",
  SUMMARIZATION: "summary-agent",
  GITHUB_ANALYSIS: "github-agent",
  BATTERY_CELL_PROCEDURE: "battery-agent",
  CELL_MODULE_INVENTORY: "cell-module-inventory-agent",
  MACCOR_SCRIPT: "maccor-agent",
  ECM_SIMULATION: "ecm-simulation-agent",
  SPREADSHEET: "code-agent",
  BROWSER_AUTOMATION: "browser-agent",
  CYBERSECURITY_ANALYSIS: "cybersecurity-agent",
  INCIDENT_RESPONSE: "cybersecurity-agent",
  THREAT_HUNTING: "cybersecurity-agent",
  DIGITAL_FORENSICS: "cybersecurity-agent",
  PENETRATION_TESTING: "cybersecurity-agent",
  MALWARE_ANALYSIS: "cybersecurity-agent",
  SKILL_MANAGEMENT: "skill-manager-agent",
};

const FALLBACK_DECISION: RouteDecision = {
  tasks: [{
    intent: "GENERAL_CHAT",
    confidence: 1.0,
    delegateTo: "general-agent",
    goal: "Handle general request"
  }]
};

// ── Keyword pre-filters (bypass LLM routing for unambiguous intents) ──────────

const KEYWORD_RULES: Array<{ pattern: RegExp; decision: RouteDecision }> = [
  {
    // ECM Simulation trigger — short imperative phrases about running a simulation
    pattern: /\b(run|execute|start|do|perform)\s+(the\s+)?(ecm\s+)?sim(ulation)?s?\b|\bsimulate\s+(this|it|the\s+test|the\s+(procedure|protocol)|battery)\b|\brun\s+(it|this)\b/i,
    decision: { tasks: [{ intent: "ECM_SIMULATION", confidence: 0.95, delegateTo: "ecm-simulation-agent", goal: "Run ECM battery simulation" }] },
  },
  {
    // Maccor script generation
    pattern: /\b(generate|create|build|write|export)\s+(a\s+)?(maccor|\.000|cycler)\s+(script|procedure|file)\b/i,
    decision: { tasks: [{ intent: "MACCOR_SCRIPT", confidence: 0.95, delegateTo: "maccor-agent", goal: "Generate Maccor script" }] },
  },
  {
    // GitHub analysis
    pattern: /\bgithub\.com\/[^\s]+\b/i,
    decision: { tasks: [{ intent: "GITHUB_ANALYSIS", confidence: 0.95, delegateTo: "github-agent", goal: "Analyze GitHub repository" }] },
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
    const textContent = getTextContent(lastUserMessage.content);
    for (const { pattern, decision } of KEYWORD_RULES) {
      if (pattern.test(textContent)) {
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

      const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return FALLBACK_DECISION;

      const parsed = JSON.parse(jsonMatch[0]);
      
      if (parsed.tasks && Array.isArray(parsed.tasks)) {
        return {
          tasks: parsed.tasks.map((t: any) => {
            const intent = t.intent in INTENT_TO_AGENT ? (t.intent as AgentIntent) : ("GENERAL_CHAT" as AgentIntent);
            return {
              intent,
              confidence: t.confidence ?? 0.8,
              delegateTo: INTENT_TO_AGENT[intent],
              goal: t.goal
            };
          })
        };
      } else if (parsed.intent) {
        // Fallback for single-intent response
        const intent = parsed.intent in INTENT_TO_AGENT ? (parsed.intent as AgentIntent) : ("GENERAL_CHAT" as AgentIntent);
        return {
          tasks: [{
            intent,
            confidence: parsed.confidence ?? 0.8,
            delegateTo: INTENT_TO_AGENT[intent]
          }]
        };
      }

      return FALLBACK_DECISION;
    } catch {
      return FALLBACK_DECISION;
    }
  }
}
