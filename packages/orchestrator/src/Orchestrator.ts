import type { InferenceProvider, GenerateRequest, Token } from "@agentix/inference";
import type { AgentCard, A2AExecutor } from "@agentix/a2a";
import { buildOrchestratorCard } from "@agentix/a2a";
import { SimpleRouter } from "./agents/SimpleRouter.ts";
import { GeneralAgent } from "./agents/GeneralAgent.ts";
import { CodeAgent } from "./agents/CodeAgent.ts";
import { SummaryAgent } from "./agents/SummaryAgent.ts";
import { DocumentAgent } from "./agents/DocumentAgent.ts";
import { GitHubAgent } from "./agents/GitHubAgent.ts";
import { BatteryAgent } from "./agents/BatteryAgent.ts";
import { PyBaMMAgent } from "./agents/PyBaMMAgent.ts";
import { MaccorAgent } from "./agents/MaccorAgent.ts";
import type { BaseAgent } from "./agents/BaseAgent.ts";

export class Orchestrator {
  private router: SimpleRouter;
  private agents: Map<string, BaseAgent>;

  constructor(private provider: InferenceProvider) {
    this.router = new SimpleRouter();

    const agentList: BaseAgent[] = [
      new GeneralAgent(provider),
      new CodeAgent(provider),
      new SummaryAgent(provider),
      new DocumentAgent(provider),
      new GitHubAgent(provider),
      new BatteryAgent(provider),
      new PyBaMMAgent(provider),
      new MaccorAgent(provider),
    ];

    this.agents = new Map(agentList.map((agent) => [agent.capability.id, agent]));
  }

  /**
   * ReAct (Reason + Act).
   *
   * 1. Reason — call ReasonerAgent once to decide which specialist to use.
  /**
   * ReAct — single Reason + Act cycle, zero extra LLM calls.
   *
   * Reason:  SimpleRouter picks the best agent using keyword/pattern rules
   *          (no LLM call, no quota spent on routing).
   * Act:     The chosen agent is called once — the ONLY LLM call per user turn.
   */
  async *orchestrate(request: GenerateRequest): AsyncGenerator<Token, void, unknown> {
    if (request.signal?.aborted) {
      yield { text: "", isFinal: true };
      return;
    }

    const agentCapabilities = Array.from(this.agents.values()).map((a) => a.capability);

    // ── Reason (rule-based, no LLM) ──────────────────────────────────────────
    const agentId = this.router.route(request.messages, agentCapabilities);
    const agent = this.agents.get(agentId) ?? this.agents.get("general-agent")!;
    const label = agent.capability.name;

    // ── Step start marker ────────────────────────────────────────────────────
    yield {
      text: "",
      isFinal: false,
      step: { index: 0, label, agentId: agent.capability.id, event: "start" },
    };

    // ── Act: single LLM call with the original conversation ──────────────────
    for await (const token of agent.execute({
      messages: request.messages,
      intent: agent.capability.intents[0] ?? "GENERAL_CHAT",
      config: request.config,
      signal: request.signal,
    })) {
      if (!token.isFinal) {
        yield token;
      }
    }

    // ── Step done marker ─────────────────────────────────────────────────────
    yield {
      text: "",
      isFinal: false,
      step: { index: 0, label, agentId: agent.capability.id, event: "done" },
    };

    yield { text: "", isFinal: true };
  }

  /**
   * Returns the IDs of all registered agents.
   * Useful for introspection or building UI dropdowns.
   */
  getAgentIds(): string[] {
    return Array.from(this.agents.keys());
  }

  /**
   * Returns the capabilities of all registered agents.
   */
  getAgentCapabilities() {
    return Array.from(this.agents.values()).map((a) => a.capability);
  }

  // ─── A2A Integration ─────────────────────────────────────────────────────────

  /**
   * Retrieve a single agent by its capability ID.
   * Returns undefined if no agent is registered with that ID.
   */
  getAgent(id: string): BaseAgent | undefined {
    return this.agents.get(id);
  }

  /**
   * Build the A2A AgentCard for a specific agent.
   * @param agentId - The agent's capability ID (e.g. "code-agent")
   * @param baseUrl - Public base URL of the deployment (e.g. "https://example.com")
   */
  getAgentCard(agentId: string, baseUrl: string): AgentCard | undefined {
    return this.agents.get(agentId)?.getAgentCard(baseUrl);
  }

  /**
   * Build the orchestrator-level AgentCard that aggregates all agent skills.
   * Served at /.well-known/agent-card.json
   */
  getOrchestratorCard(baseUrl: string): AgentCard {
    const agentCards = Array.from(this.agents.values()).map((a) => a.getAgentCard(baseUrl));
    return buildOrchestratorCard(baseUrl, agentCards);
  }

  /**
   * Return an A2AExecutor for the given agent ID, ready to be used with A2AHandler.
   */
  getA2AExecutor(agentId: string): A2AExecutor | undefined {
    return this.agents.get(agentId)?.toA2AExecutor();
  }

  /**
   * Return an A2AExecutor for the orchestrator itself.
   * Routes via the RouterAgent then delegates to the selected agent.
   */
  getOrchestratorA2AExecutor(): A2AExecutor {
    const orchestrator = this;
    return {
      async *stream(userText: string, signal?: AbortSignal) {
        yield* orchestrator.orchestrate({
          messages: [
            {
              id: crypto.randomUUID(),
              role: "user",
              content: userText,
              timestamp: Date.now(),
            },
          ],
          config: {
            max_new_tokens: 4096,
            temperature: 0.7,
            top_p: 0.9,
            top_k: 50,
            repetition_penalty: 1.1,
            do_sample: true,
          },
          signal,
        });
      },
    };
  }
}
