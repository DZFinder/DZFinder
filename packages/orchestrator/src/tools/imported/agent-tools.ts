import type { AgentiXTool } from './types.ts';
import { StateStore } from '../StateStore.ts';
import type { AgentRecord } from '../StateStore.ts';

function makeAgentId() { return `agent_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`; }

export const spawnAgentTool: AgentiXTool = {
  name: "agent/spawn",
  description: "Spawn a new agent with specified type and configuration",
  inputSchema: {
    type: "object",
    properties: {
      type: { type: "string", description: "Agent type (e.g., researcher, coder, analyst)" },
      metadata: { type: "object", additionalProperties: true },
    },
    required: ["type"],
  },
  handler: async (input: unknown) => {
    const { type, metadata } = input as { type: string; metadata?: Record<string, unknown> };
    const state = await StateStore.load();
    const id = makeAgentId();
    const agent: AgentRecord = { id, type, status: "active", spawnedAt: new Date().toISOString(), metadata };
    state.agents[id] = agent;
    await StateStore.save(state);
    return { spawned: true, agentId: id, type, status: "active" };
  },
  category: "agent", tags: ["agent", "spawn", "orchestration"], version: "1.0.0",
};

export const listAgentsTool: AgentiXTool = {
  name: "agent/list",
  description: "List all active agents and their current status",
  inputSchema: { type: "object", properties: { status: { type: "string", enum: ["active", "idle", "terminated"] } } },
  handler: async (input: unknown) => {
    const { status } = (input ?? {}) as { status?: string };
    const state = await StateStore.load();
    let agents = Object.values(state.agents);
    if (status) agents = agents.filter(a => a.status === status);
    return { agents, count: agents.length };
  },
  category: "agent", tags: ["agent", "list"], version: "1.0.0",
};

export const terminateAgentTool: AgentiXTool = {
  name: "agent/terminate",
  description: "Terminate a running agent",
  inputSchema: { type: "object", properties: { agentId: { type: "string" } }, required: ["agentId"] },
  handler: async (input: unknown) => {
    const { agentId } = input as { agentId: string };
    const state = await StateStore.load();
    const agent = state.agents[agentId];
    if (!agent) return { terminated: false, error: `Agent '${agentId}' not found.` };
    agent.status = "terminated";
    await StateStore.save(state);
    return { terminated: true, agentId };
  },
  category: "agent", tags: ["agent", "terminate"], version: "1.0.0",
};

export const getAgentStatusTool: AgentiXTool = {
  name: "agent/status",
  description: "Get detailed status of a specific agent",
  inputSchema: { type: "object", properties: { agentId: { type: "string" } }, required: ["agentId"] },
  handler: async (input: unknown) => {
    const { agentId } = input as { agentId: string };
    const state = await StateStore.load();
    const agent = state.agents[agentId];
    if (!agent) return { found: false, agentId };
    const assignedTasks = Object.values(state.tasks).filter(t => t.assignedTo === agentId);
    return { found: true, agent, assignedTasks: assignedTasks.length, taskSummary: assignedTasks.map(t => ({ id: t.id, type: t.type, status: t.status })) };
  },
  category: "agent", tags: ["agent", "status"], version: "1.0.0",
};

export const agentTools: AgentiXTool[] = [spawnAgentTool, listAgentsTool, terminateAgentTool, getAgentStatusTool];
export default agentTools;
