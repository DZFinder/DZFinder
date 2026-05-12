/**
 * V2 compatibility tools — deprecated aliases for the v3 tool API.
 * These delegate to the corresponding v3 tools.
 */
import type { AgentiXTool } from './types.ts';
import { StateStore } from '../StateStore.ts';
import { MemoryManager } from '../../MemoryManager.ts';
import * as os from 'os';
import * as process from 'process';

// swarm_init → swarm/init (flat topology map)
export const swarmInitTool: AgentiXTool = {
  name: "swarm_init",
  description: "Initialize swarm with topology (V2 compatible). Use swarm/init instead.",
  inputSchema: { type: "object", properties: { topology: { type: "string", enum: ["mesh","hierarchical","ring","star","adaptive","collective","hierarchical-mesh"] }, maxAgents: { type: "number", minimum: 1, maximum: 100, default: 5 }, strategy: { type: "string" } }, required: ["topology"] },
  handler: async (input: unknown) => {
    const { topology, maxAgents = 5, strategy = "balanced" } = input as { topology: string; maxAgents?: number; strategy?: string };
    const state = await StateStore.load();
    const swarmId = `swarm_${topology}_${Date.now()}`;
    const agentIds: string[] = [];
    for (let i = 0; i < maxAgents; i++) {
      const id = `agent_${swarmId}_${i}`;
      state.agents[id] = { id, type: strategy, status: "active", spawnedAt: new Date().toISOString(), metadata: { swarmId, topology } };
      agentIds.push(id);
    }
    await StateStore.save(state);
    return { swarmId, topology, strategy, agentCount: agentIds.length, status: "initialized" };
  },
  category: "v2-compat", tags: ["v2","swarm","initialization"], version: "2.0.0",
};

export const swarmStatusV2Tool: AgentiXTool = {
  name: "swarm_status",
  description: "Get swarm status and metrics (V2 compatible). Use swarm/status instead.",
  inputSchema: { type: "object", properties: { detailed: { type: "boolean", default: false } } },
  handler: async (input: unknown) => {
    const { detailed = false } = (input ?? {}) as { detailed?: boolean };
    const state = await StateStore.load();
    const agents = Object.values(state.agents);
    const tasks = Object.values(state.tasks);
    const result: Record<string, unknown> = {
      totalAgents: agents.length, activeAgents: agents.filter(a => a.status === "active").length,
      totalTasks: tasks.length, pendingTasks: tasks.filter(t => t.status === "pending").length,
    };
    if (detailed) result.agents = agents.map(a => ({ id: a.id, type: a.type, status: a.status }));
    return result;
  },
  category: "v2-compat", tags: ["v2","swarm","status"], version: "2.0.0",
};

export const swarmMonitorTool: AgentiXTool = {
  name: "swarm_monitor",
  description: "Monitor swarm activities in real-time (V2 compatible)",
  inputSchema: { type: "object", properties: { interval: { type: "number", default: 5000 } } },
  handler: async (_input: unknown) => {
    const state = await StateStore.load();
    const mem = process.memoryUsage();
    return {
      timestamp: new Date().toISOString(),
      agents: { total: Object.keys(state.agents).length, active: Object.values(state.agents).filter(a => a.status === "active").length },
      tasks: { total: Object.keys(state.tasks).length, running: Object.values(state.tasks).filter(t => t.status === "running").length },
      memory: { heapUsedMB: +(mem.heapUsed / 1024 / 1024).toFixed(1) },
    };
  },
  category: "v2-compat", tags: ["v2","swarm","monitor"], version: "2.0.0",
};

export const agentSpawnV2Tool: AgentiXTool = {
  name: "agent_spawn",
  description: "Spawn a new AI agent in the swarm (V2 compatible). Use agent/spawn instead.",
  inputSchema: { type: "object", properties: { type: { type: "string" }, name: { type: "string" }, capabilities: { type: "array", items: { type: "string" } } }, required: ["type"] },
  handler: async (input: unknown) => {
    const { type, name, capabilities } = input as { type: string; name?: string; capabilities?: string[] };
    const state = await StateStore.load();
    const id = `agent_${Date.now()}_${Math.random().toString(36).slice(2,5)}`;
    state.agents[id] = { id, type, status: "active", spawnedAt: new Date().toISOString(), metadata: { name, capabilities } };
    await StateStore.save(state);
    return { agentId: id, type, name: name ?? id, status: "active" };
  },
  category: "v2-compat", tags: ["v2","agent","spawn"], version: "2.0.0",
};

export const agentListV2Tool: AgentiXTool = {
  name: "agent_list",
  description: "List all agents in the swarm (V2 compatible). Use agent/list instead.",
  inputSchema: { type: "object", properties: { filter: { type: "string", enum: ["all","active","idle","terminated"], default: "all" } } },
  handler: async (input: unknown) => {
    const { filter = "all" } = (input ?? {}) as { filter?: string };
    const state = await StateStore.load();
    let agents = Object.values(state.agents);
    if (filter !== "all") agents = agents.filter(a => a.status === filter);
    return { agents: agents.map(a => ({ id: a.id, type: a.type, status: a.status, spawnedAt: a.spawnedAt })), count: agents.length };
  },
  category: "v2-compat", tags: ["v2","agent","list"], version: "2.0.0",
};

export const agentMetricsTool: AgentiXTool = {
  name: "agent_metrics",
  description: "Get metrics for a specific agent (V2 compatible)",
  inputSchema: { type: "object", properties: { agentId: { type: "string" } }, required: ["agentId"] },
  handler: async (input: unknown) => {
    const { agentId } = input as { agentId: string };
    const state = await StateStore.load();
    const agent = state.agents[agentId];
    if (!agent) return { found: false, agentId };
    const tasks = Object.values(state.tasks).filter(t => t.assignedTo === agentId);
    return { agentId, type: agent.type, status: agent.status, totalTasks: tasks.length, completedTasks: tasks.filter(t => t.status === "completed").length };
  },
  category: "v2-compat", tags: ["v2","agent","metrics"], version: "2.0.0",
};

export const taskOrchestrateTool: AgentiXTool = {
  name: "task_orchestrate",
  description: "Orchestrate a complex task across multiple agents (V2 compatible). Use tasks/create instead.",
  inputSchema: { type: "object", properties: { task: { type: "string" }, strategy: { type: "string", enum: ["sequential","parallel","adaptive"], default: "adaptive" }, agents: { type: "array", items: { type: "string" } } }, required: ["task"] },
  handler: async (input: unknown) => {
    const { task, strategy = "adaptive", agents } = input as { task: string; strategy?: string; agents?: string[] };
    const state = await StateStore.load();
    const id = `task_${Date.now()}`;
    const now = new Date().toISOString();
    state.tasks[id] = { id, type: "orchestrated", description: task, status: "pending", priority: 5, assignedTo: agents?.[0], createdAt: now, updatedAt: now, metadata: { strategy, agents } };
    await StateStore.save(state);
    return { taskId: id, task, strategy, assignedAgents: agents?.length ?? 0, status: "pending" };
  },
  category: "v2-compat", tags: ["v2","task","orchestration"], version: "2.0.0",
};

export const taskStatusV2Tool: AgentiXTool = {
  name: "task_status",
  description: "Get task status (V2 compatible). Use tasks/status instead.",
  inputSchema: { type: "object", properties: { taskId: { type: "string" } }, required: ["taskId"] },
  handler: async (input: unknown) => {
    const { taskId } = input as { taskId: string };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { found: false, taskId };
    return { taskId, type: task.type, status: task.status, priority: task.priority, assignedTo: task.assignedTo };
  },
  category: "v2-compat", tags: ["v2","task","status"], version: "2.0.0",
};

export const taskResultsV2Tool: AgentiXTool = {
  name: "task_results",
  description: "Get task results (V2 compatible). Use tasks/results instead.",
  inputSchema: { type: "object", properties: { taskId: { type: "string" } }, required: ["taskId"] },
  handler: async (input: unknown) => {
    const { taskId } = input as { taskId: string };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { found: false, taskId };
    return { taskId, status: task.status, result: task.result ?? null, updatedAt: task.updatedAt };
  },
  category: "v2-compat", tags: ["v2","task","results"], version: "2.0.0",
};

export const memoryUsageTool: AgentiXTool = {
  name: "memory_usage",
  description: "Get memory usage statistics (V2 compatible). Use system/metrics instead.",
  inputSchema: { type: "object", properties: { detailed: { type: "boolean", default: false } } },
  handler: async (input: unknown) => {
    const { detailed = false } = (input ?? {}) as { detailed?: boolean };
    const mem = process.memoryUsage();
    const base = { heapUsedMB: +(mem.heapUsed / 1024 / 1024).toFixed(1), heapTotalMB: +(mem.heapTotal / 1024 / 1024).toFixed(1), rssMB: +(mem.rss / 1024 / 1024).toFixed(1) };
    if (!detailed) return base;
    const graphContext = await MemoryManager.getGraphContext();
    return { ...base, graphNodeChars: graphContext.length, hostTotalMB: +(os.totalmem() / 1024 / 1024).toFixed(0), hostFreeMB: +(os.freemem() / 1024 / 1024).toFixed(0) };
  },
  category: "v2-compat", tags: ["v2","memory","usage"], version: "2.0.0",
};

export const neuralStatusTool: AgentiXTool = {
  name: "neural_status",
  description: "Get neural processing status (V2 compatible)",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => ({
    status: "operational",
    inferenceProvider: process.env.INFERENCE_PROVIDER ?? "configured",
    contextWindowTokens: 8192,
    features: ["function-calling", "streaming", "multi-turn"],
    timestamp: new Date().toISOString(),
  }),
  category: "v2-compat", tags: ["v2","neural","status"], version: "2.0.0",
};

export const neuralTrainTool: AgentiXTool = {
  name: "neural_train",
  description: "Record a training signal for behavioral adaptation (V2 compatible)",
  inputSchema: { type: "object", properties: { examples: { type: "array", items: { type: "object", additionalProperties: true } }, topic: { type: "string" } }, required: ["examples", "topic"] },
  handler: async (input: unknown) => {
    const { examples, topic } = input as { examples: unknown[]; topic: string };
    await MemoryManager.recordFact(`neural_train_${topic}`, JSON.stringify(examples, null, 2));
    return { recorded: true, topic, exampleCount: examples.length };
  },
  category: "v2-compat", tags: ["v2","neural","train"], version: "2.0.0",
};

export const neuralPatternsTool: AgentiXTool = {
  name: "neural_patterns",
  description: "Get learned neural patterns and behavioral insights (V2 compatible)",
  inputSchema: { type: "object", properties: { topic: { type: "string" } } },
  handler: async (input: unknown) => {
    const { topic } = (input ?? {}) as { topic?: string };
    const graphContext = await MemoryManager.getGraphContext();
    const filtered = topic ? graphContext.split("\n").filter(l => l.toLowerCase().includes(topic.toLowerCase())).join("\n") : graphContext;
    return { patterns: filtered || "No patterns found.", topic };
  },
  category: "v2-compat", tags: ["v2","neural","patterns"], version: "2.0.0",
};

export const benchmarkRunTool: AgentiXTool = {
  name: "benchmark_run",
  description: "Run performance benchmarks on the system (V2 compatible)",
  inputSchema: { type: "object", properties: { suite: { type: "string", default: "full" }, iterations: { type: "number", minimum: 1, maximum: 100, default: 10 } } },
  handler: async (input: unknown) => {
    const { suite = "full", iterations = 10 } = (input ?? {}) as { suite?: string; iterations?: number };
    const start = Date.now();
    // Lightweight in-process benchmark
    let ops = 0;
    for (let i = 0; i < iterations * 1000; i++) ops++;
    const elapsed = Date.now() - start;
    return { suite, iterations, opsPerMs: +(ops / elapsed).toFixed(0), elapsedMs: elapsed, memory: +(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1) + "MB" };
  },
  category: "v2-compat", tags: ["v2","benchmark"], version: "2.0.0",
};

export const featuresDetectTool: AgentiXTool = {
  name: "features_detect",
  description: "Detect available system features and capabilities (V2 compatible)",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => ({
    features: {
      agentOrchestration: true, taskQueue: true, memoryGraph: true,
      knowledgeSearch: true, sessionManagement: true, hookSystem: true,
      federatedSwarms: true, adaptiveLearning: true, configPersistence: true,
    },
    version: "3.0.0",
    nodeVersion: process.version,
    platform: process.platform,
  }),
  category: "v2-compat", tags: ["v2","features"], version: "2.0.0",
};

export const v2CompatTools: AgentiXTool[] = [
  swarmInitTool, swarmStatusV2Tool, swarmMonitorTool, agentSpawnV2Tool, agentListV2Tool, agentMetricsTool,
  taskOrchestrateTool, taskStatusV2Tool, taskResultsV2Tool, memoryUsageTool,
  neuralStatusTool, neuralTrainTool, neuralPatternsTool, benchmarkRunTool, featuresDetectTool,
];
export default v2CompatTools;
