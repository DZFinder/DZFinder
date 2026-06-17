import type { InferenceProvider, GenerateRequest, Token } from "@agentix/inference";
import type { AgentCard, A2AExecutor } from "@agentix/a2a";
import { buildOrchestratorCard } from "@agentix/a2a";
import { RouterAgent } from "./agents/RouterAgent.ts";
import { GeneralAgent } from "./agents/GeneralAgent.ts";
import { CodeAgent } from "./agents/CodeAgent.ts";
import { SummaryAgent } from "./agents/SummaryAgent.ts";
import { DocumentAgent } from "./agents/DocumentAgent.ts";
import { GitHubAgent } from "./agents/GitHubAgent.ts";
import { BatteryAgent } from "./agents/BatteryAgent.ts";

import { MaccorAgent } from "./agents/MaccorAgent.ts";
import { CellModuleInventoryAgent } from "./agents/CellModuleInventoryAgent.ts";
import { SkillManagerAgent } from "./agents/SkillManagerAgent.ts";
import { ProjectionAgent } from "./agents/ProjectionAgent.ts";
import type { BaseAgent } from "./agents/BaseAgent.ts";
import * as ImportedAgents from "./agents/imported/index.ts";
import { ToolRegistry } from "./tools/ToolRegistry.ts";
import * as ImportedTools from "./tools/imported/index.ts";

import { SkillRegistry } from "./skills/SkillRegistry.ts";

export class Orchestrator {
  private router: RouterAgent;
  private agents: Map<string, BaseAgent>;
  readonly tools: ToolRegistry;
  /** Skill registry for dynamic skill injection */
  readonly skillRegistry: SkillRegistry = new SkillRegistry();

  constructor(private provider: InferenceProvider) {
    // Build the global tool registry from all imported tool definitions
    const allTools = Object.values(ImportedTools).filter(Array.isArray).flat();
    this.tools = new ToolRegistry(allTools as any);
    this.router = new RouterAgent(provider);

    const nativeAgents: BaseAgent[] = [
      new GeneralAgent(provider),
      new CodeAgent(provider),
      new SummaryAgent(provider),
      new DocumentAgent(provider),
      new GitHubAgent(provider),
      new BatteryAgent(provider),
      new MaccorAgent(provider),
      new CellModuleInventoryAgent(provider),
      new SkillManagerAgent(provider),
      new ProjectionAgent(provider),
    ];

    const importedExternalAgents: BaseAgent[] = Object.values(ImportedAgents).map(
      (AgentClass) => new (AgentClass as any)(provider)
    );

    const agentList: BaseAgent[] = [...nativeAgents, ...importedExternalAgents];

    this.agents = new Map(agentList.map((agent) => [agent.capability.id, agent]));
  }

  /**
   * ReAct (Reason + Act).
   *
   * 1. Reason — call ReasonerAgent once to decide which specialist to use.
  /**
   * ReAct — single Reason + Act cycle
   *
   * Reason:  RouterAgent (LLM classification) picks the best agent
   * Act:     The chosen agent is called once
   */
  async *orchestrate(request: GenerateRequest): AsyncGenerator<Token, void, unknown> {
    if (request.signal?.aborted) {
      yield { text: "", isFinal: true };
      return;
    }

    // ── Reason (LLM intent classification) ───────────────────────────────────
    yield {
      text: "",
      isFinal: false,
      step: { index: 0, label: "Analyzing Request Intent...", agentId: "router-agent", event: "start" },
    };

    const decision = await this.router.route(request.messages, request.config, request.signal);
    
    yield {
      text: "",
      isFinal: false,
      step: { index: 0, label: "Analyzing Request Intent...", agentId: "router-agent", event: "done" },
    };

    if (decision.tasks.length === 1) {
      const task = decision.tasks[0];
      if (!task) return;
      const agent = this.agents.get(task.delegateTo) ?? this.agents.get("general-agent")!;
      const label = agent.capability.name;

      yield {
        text: "",
        isFinal: false,
        step: { index: 1, label, agentId: agent.capability.id, event: "start" },
      };

      for await (const token of agent.execute({
        messages: request.messages,
        intent: task.intent,
        config: request.config,
        signal: request.signal,
        tools: this.tools,
      })) {
        if (!token.isFinal) {
          yield token;
        }
      }

      yield {
        text: "",
        isFinal: false,
        step: { index: 1, label, agentId: agent.capability.id, event: "done" },
      };

      yield { text: "", isFinal: true };
      return;
    }

    // Parallel Subtask Delegation
    yield {
      text: "\n\n*Delegating multiple tasks in parallel...*\n",
      isFinal: false,
    };

    // To prevent multiplexing collisions in standard Chat UI, we will wait 
    // for all sub-agents to finish and then yield their combined markdown results.
    // In a fully integrated environment, you'd use delegateTask via the A2AClient,
    // but here we can directly execute the subtasks and capture their outputs in parallel.
    
    const taskPromises = decision.tasks.map(async (task, idx) => {        if (!task) return "";      const agent = this.agents.get(task.delegateTo) ?? this.agents.get("general-agent")!;
      let subResponse = "";
      
      try {
        for await (const token of agent.execute({
          messages: request.messages,
          intent: task.intent,
          config: request.config,
          signal: request.signal,
          tools: this.tools,
        })) {
          if (token.text) subResponse += token.text;
        }
      } catch (err) {
        subResponse = `Error executing task: ${err}`;
      }

      return `\n### Task ${idx + 1}: ${task.goal || task.intent}\n**Agent**: ${agent.capability.name}\n${subResponse}\n`;
    });

    const results = await Promise.all(taskPromises);

    for (const res of results) {
      yield { text: res, isFinal: false };
    }

    yield { text: "", isFinal: true };
  }

  /**
   * Register an additional agent at runtime.
   * Useful for adding custom agents after orchestrator construction.
   */
  registerAgent(agent: BaseAgent): void {
    this.agents.set(agent.capability.id, agent);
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

  /**
   * Start a session for a thread.
   * Stub implementation - can be extended for session management.
   */
  startSession(_threadId: string): void {
    // Stub - can be used for session state management
  }

  /**
   * End a session for a thread.
   * Stub implementation - can be extended for session cleanup.
   */
  endSession(_threadId: string): void {
    // Stub - can be used for session cleanup
  }
}
