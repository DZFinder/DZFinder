import type { InferenceProvider, Token } from "@agentix/inference";
import type { RouteDecision, AgentIntent, SkillDefinition, RuleFile, SkillDomain } from "../types.ts";
import type { BaseAgent } from "../agents/BaseAgent.ts";
import type { RouterAgent } from "../agents/RouterAgent.ts";
import { SkillRegistry } from "../skills/SkillRegistry.ts";
import type {
  ThreadState,
  GraphNode,
  GraphExecutionContext,
  Artifact,
  TodoItem,
  NodeName,
} from "./types.ts";

const SKILL_RELEVANCE: Record<string, string[]> = {
  GENERAL_CHAT: ["orchestration", "research"],
  CODE_GENERATION: ["code", "framework", "optimization"],
  CODE_EXECUTION: ["code", "devops"],
  DOCUMENT_ANALYSIS: ["documentation", "research"],
  SUMMARIZATION: ["documentation"],
  GITHUB_ANALYSIS: ["devops", "code"],
  BATTERY_CELL_PROCEDURE: ["battery"],
  ECM_SIMULATION: ["battery", "data-ml"],
  CELL_MODULE_INVENTORY: ["battery", "data-ml"],
  MACCOR_SCRIPT: ["battery"],
  SKILL_MANAGEMENT: ["orchestration"],
  SECURITY_AUDIT: ["security"],
  CODE_REVIEW: ["code", "security"],
  TEST_GENERATION: ["code"],
  SPREADSHEET: ["data-processing"],
  CYBERSECURITY_ANALYSIS: ["security"],
  INCIDENT_RESPONSE: ["security"],
  THREAT_HUNTING: ["security"],
  DIGITAL_FORENSICS: ["security"],
  PENETRATION_TESTING: ["security"],
  MALWARE_ANALYSIS: ["security"],
};

// ─── Route Node ───────────────────────────────────────────────────────────────

export function createRouteNode(
  router: RouterAgent,
  skillRegistry: SkillRegistry,
): GraphNode {
  return {
    name: "route",
    async execute(state: ThreadState, ctx: GraphExecutionContext): Promise<Partial<ThreadState>> {
      const decision = await router.route(
        state.messages,
        { max_new_tokens: 4096, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
        ctx.signal,
      );

      const task = decision.tasks[0];
      const intent = (task?.intent ?? "GENERAL_CHAT") as AgentIntent;
      const agentId = task?.delegateTo ?? "general-agent";

      const domains = (SKILL_RELEVANCE[intent] ?? []) as SkillDomain[];
      const skills: SkillDefinition[] = [];
      for (const dom of domains) {
        skills.push(...skillRegistry.getByDomain(dom));
      }
      const unique = new Map<string, SkillDefinition>();
      for (const s of skills) unique.set(s.name, s);
      const allSkills = Array.from(unique.values());

      return {
        threadData: {
          ...state.threadData,
          routeDecision: decision,
          activeAgentId: agentId,
          activeIntent: intent,
          status: "routing",
        },
        skills: allSkills,
      };
    },
  };
}

// ─── Execute Node ─────────────────────────────────────────────────────────────

export function createExecuteNode(): GraphNode {
  return {
    name: "execute",
    async execute(state: ThreadState, ctx: GraphExecutionContext): Promise<Partial<ThreadState>> {
      const agentId = state.threadData.activeAgentId ?? "general-agent";
      const agent = ctx.agents.get(agentId);
      if (!agent) {
        return {
          threadData: {
            ...state.threadData,
            status: "error",
            error: `Agent "${agentId}" not found`,
          },
        };
      }

      let output = "";
      try {
        for await (const token of agent.execute({
          messages: state.messages,
          intent: state.threadData.activeIntent ?? "GENERAL_CHAT",
          config: { max_new_tokens: 4096, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
          signal: ctx.signal,
          tools: state.tools ?? undefined,
          skills: state.skills,
          rules: state.rules,
        })) {
          if (token.text) {
            output += token.text;
            ctx.onToken?.(token);
          }
        }
      } catch (err) {
        return {
          threadData: {
            ...state.threadData,
            status: "error",
            error: String(err),
          },
          output: `Error: ${err}`,
        };
      }

      const artifact: Artifact = {
        path: `output-${agentId}-${Date.now()}`,
        content: output,
        type: "text",
        timestamp: Date.now(),
      };

      return {
        output,
        artifacts: [artifact],
        threadData: {
          ...state.threadData,
          status: "executing",
        },
      };
    },
  };
}

// ─── Summarize Node ───────────────────────────────────────────────────────────

export function createSummarizeNode(provider: InferenceProvider): GraphNode {
  return {
    name: "summarize",
    async execute(state: ThreadState, _ctx: GraphExecutionContext): Promise<Partial<ThreadState>> {
      if (state.messages.length <= 4) {
        return { threadData: { ...state.threadData, status: "summarizing" } };
      }

      const summaryPrompt = `Summarize the following conversation concisely, preserving key facts, decisions, and context needed for continuation:\n\n${
        state.messages.map((m) => `${m.role}: ${m.content.slice(0, 500)}`).join("\n")
      }`;

      let summary = "";
      try {
        for await (const token of provider.generate({
          messages: [
            { id: "summarize-system", role: "system", content: "You are a conversation summarizer. Produce concise, fact-preserving summaries.", timestamp: Date.now() },
            { id: "summarize-user", role: "user", content: summaryPrompt, timestamp: Date.now() },
          ],
          config: { max_new_tokens: 512, temperature: 0.3, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
          signal: _ctx.signal,
        })) {
          if (token.text) summary += token.text;
        }
      } catch {
        summary = state.messages.slice(-2).map((m) => m.content).join("\n");
      }

      const lastTwo = state.messages.slice(-2);
      const compressed: ThreadState["messages"] = [
        { id: "summary", role: "system" as const, content: `[Conversation Summary]\n${summary}`, timestamp: Date.now() },
        ...lastTwo,
      ];

      return {
        messages: compressed,
        threadData: { ...state.threadData, status: "summarizing" },
      };
    },
  };
}

// ─── Delegate Node ────────────────────────────────────────────────────────────

export function createDelegateNode(): GraphNode {
  return {
    name: "delegate",
    async execute(state: ThreadState, ctx: GraphExecutionContext): Promise<Partial<ThreadState>> {
      const decision = state.threadData.routeDecision;
      if (!decision || decision.tasks.length <= 1) {
        return {
          threadData: { ...state.threadData, status: "executing" },
        };
      }

      const results: string[] = [];
      const newArtifacts: Artifact[] = [];
      const newTodos: TodoItem[] = [];

      const taskPromises = decision.tasks.map(async (task, idx) => {
        const agent = ctx.agents.get(task.delegateTo);
        if (!agent) return `Task ${idx + 1}: Agent "${task.delegateTo}" not found`;

        const todoId = `todo-${state.threadData.threadId}-${idx}`;
        newTodos.push({
          id: todoId,
          text: task.goal ?? task.intent,
          status: "in_progress",
          agentId: task.delegateTo,
        });

        let output = "";
        try {
          for await (const token of agent.execute({
            messages: state.messages,
            intent: task.intent,
            config: { max_new_tokens: 4096, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
            signal: ctx.signal,
            tools: state.tools ?? undefined,
            skills: state.skills,
            rules: state.rules,
          })) {
            if (token.text) output += token.text;
          }
        } catch (err) {
          output = `Error: ${err}`;
        }

        newTodos.push({ id: todoId, text: task.goal ?? task.intent, status: "completed", agentId: task.delegateTo, result: output });
        newArtifacts.push({
          path: `delegate-${task.delegateTo}-${idx}`,
          content: output,
          type: "text",
          timestamp: Date.now(),
        });

        return `### Task ${idx + 1}: ${task.goal ?? task.intent}\n**Agent**: ${agent.capability.name}\n${output}\n`;
      });

      const taskResults = await Promise.all(taskPromises);
      results.push(...taskResults);

      return {
        output: results.join("\n"),
        artifacts: newArtifacts,
        todos: newTodos,
        threadData: { ...state.threadData, status: "delegating" },
      };
    },
  };
}

// ─── Synthesize Node ──────────────────────────────────────────────────────────

export function createSynthesizeNode(provider: InferenceProvider): GraphNode {
  return {
    name: "synthesize",
    async execute(state: ThreadState, _ctx: GraphExecutionContext): Promise<Partial<ThreadState>> {
      if (state.artifacts.length <= 1) {
        return {
          threadData: { ...state.threadData, status: "completed" },
        };
      }

      const artifactContents = state.artifacts
        .map((a, i) => `--- Artifact ${i + 1}: ${a.path} ---\n${a.content.slice(0, 2000)}`)
        .join("\n\n");

      let synthesized = "";
      try {
        for await (const token of provider.generate({
          messages: [
            { id: "synth-system", role: "system" as const, content: "You synthesize multiple agent outputs into a coherent, unified response. Remove redundancy, resolve conflicts, and present a clear final answer.", timestamp: Date.now() },
            { id: "synth-user", role: "user" as const, content: `Synthesize these outputs into a single coherent response:\n\n${artifactContents}`, timestamp: Date.now() },
          ],
          config: { max_new_tokens: 4096, temperature: 0.5, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
          signal: _ctx.signal,
        })) {
          if (token.text) synthesized += token.text;
        }
      } catch {
        synthesized = artifactContents;
      }

      return {
        output: synthesized,
        threadData: { ...state.threadData, status: "completed" },
      };
    },
  };
}

// ─── Edge Conditions ──────────────────────────────────────────────────────────

export function routeAfterRoute(state: ThreadState): NodeName {
  const decision = state.threadData.routeDecision;
  if (decision && decision.tasks.length > 1) return "delegate";
  if (state.threadData.status === "error") return "__end__";
  return "execute";
}

export function afterExecute(state: ThreadState): NodeName {
  if (state.threadData.status === "error") return "__end__";
  const msgCount = state.messages.length;
  if (msgCount > 20) return "summarize";
  return "__end__";
}

export function afterSummarize(state: ThreadState): NodeName {
  if (state.threadData.status === "error") return "__end__";
  return "__end__";
}

export function afterDelegate(state: ThreadState): NodeName {
  if (state.threadData.status === "error") return "__end__";
  return "synthesize";
}

export function afterSynthesize(_state: ThreadState): NodeName {
  return "__end__";
}


