import type { AgentiXTool } from './types.ts';
import { StateStore } from '../StateStore.ts';

// Swarm = a named group of agents collaborating on a goal
interface SwarmState { id: string; name: string; goal: string; agentIds: string[]; status: string; createdAt: string; }
const activeSwarms = new Map<string, SwarmState>();

export const initSwarmTool: AgentiXTool = {
  name: "swarm/init",
  description: "Initialize a new swarm of agents for a collaborative task",
  inputSchema: {
    type: "object",
    properties: {
      name: { type: "string" }, goal: { type: "string" },
      agentTypes: { type: "array", items: { type: "string" }, description: "Types of agents to spawn in the swarm" },
      size: { type: "number", description: "Number of agents in swarm (default 3)", minimum: 1, maximum: 20 },
    },
    required: ["name", "goal"],
  },
  handler: async (input: unknown) => {
    const { name, goal, agentTypes = ["researcher", "analyst", "executor"], size = 3 } = input as { name: string; goal: string; agentTypes?: string[]; size?: number };
    const state = await StateStore.load();
    const swarmId = `swarm_${Date.now()}`;
    const agentIds: string[] = [];
    for (let i = 0; i < Math.min(size, 20); i++) {
      const type = agentTypes[i % agentTypes.length] ?? "generic";
      const agentId = `agent_${Date.now()}_${i}`;
      state.agents[agentId] = { id: agentId, type, status: "active", spawnedAt: new Date().toISOString(), metadata: { swarmId } };
      agentIds.push(agentId);
    }
    await StateStore.save(state);
    const swarm: SwarmState = { id: swarmId, name, goal, agentIds, status: "running", createdAt: new Date().toISOString() };
    activeSwarms.set(swarmId, swarm);
    return { initialized: true, swarmId, name, agentCount: agentIds.length, agentIds };
  },
  category: "swarm", tags: ["swarm", "init", "coordination"], version: "1.0.0",
};

export const getSwarmStatusTool: AgentiXTool = {
  name: "swarm/status",
  description: "Get the current status of a swarm",
  inputSchema: { type: "object", properties: { swarmId: { type: "string" } }, required: ["swarmId"] },
  handler: async (input: unknown) => {
    const { swarmId } = input as { swarmId: string };
    const swarm = activeSwarms.get(swarmId);
    if (!swarm) return { found: false, swarmId };
    const state = await StateStore.load();
    const agents = swarm.agentIds.map(id => state.agents[id]).filter((a): a is NonNullable<typeof a> => a != null);
    const tasks = Object.values(state.tasks).filter(t => swarm.agentIds.includes(t.assignedTo ?? ""));
    return { found: true, swarm: { ...swarm, agentStatuses: agents.map(a => ({ id: a.id, status: a.status })), taskCount: tasks.length } };
  },
  category: "swarm", tags: ["swarm", "status"], version: "1.0.0",
};

export const scaleSwarmTool: AgentiXTool = {
  name: "swarm/scale",
  description: "Scale a swarm up or down by adding or removing agents",
  inputSchema: {
    type: "object",
    properties: { swarmId: { type: "string" }, targetSize: { type: "number", minimum: 1, maximum: 50 } },
    required: ["swarmId", "targetSize"],
  },
  handler: async (input: unknown) => {
    const { swarmId, targetSize } = input as { swarmId: string; targetSize: number };
    const swarm = activeSwarms.get(swarmId);
    if (!swarm) return { scaled: false, error: `Swarm '${swarmId}' not found.` };
    const state = await StateStore.load();
    const current = swarm.agentIds.length;
    if (targetSize > current) {
      for (let i = current; i < targetSize; i++) {
        const agentId = `agent_${Date.now()}_${i}`;
        state.agents[agentId] = { id: agentId, type: "generic", status: "active", spawnedAt: new Date().toISOString(), metadata: { swarmId } };
        swarm.agentIds.push(agentId);
      }
      await StateStore.save(state);
    } else if (targetSize < current) {
      const removed = swarm.agentIds.splice(targetSize);
      for (const id of removed) { if (state.agents[id]) state.agents[id].status = "terminated"; }
      await StateStore.save(state);
    }
    return { scaled: true, swarmId, previousSize: current, newSize: swarm.agentIds.length };
  },
  category: "swarm", tags: ["swarm", "scale"], version: "1.0.0",
};

export const swarmTools: AgentiXTool[] = [initSwarmTool, getSwarmStatusTool, scaleSwarmTool];
export default swarmTools;
