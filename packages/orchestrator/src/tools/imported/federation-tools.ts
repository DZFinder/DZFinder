import type { AgentiXTool } from './types.ts';
import { StateStore } from '../StateStore.ts';

// Federation = lightweight peer coordination. Swarms can register themselves
// and broadcast messages to each other in-process.
interface SwarmRegistration { swarmId: string; name: string; endpoint?: string; capabilities?: string[]; registeredAt: string; }
interface EphemeralAgent { id: string; type: string; parentSwarmId?: string; spawnedAt: string; }
interface Proposal { id: string; topic: string; proposedBy: string; data: unknown; votes: { agentId: string; vote: "yes" | "no"; }[]; createdAt: string; }

const registeredSwarms = new Map<string, SwarmRegistration>();
const ephemeralAgents = new Map<string, EphemeralAgent>();
const proposals = new Map<string, Proposal>();
const broadcastLog: { topic: string; message: unknown; sentAt: string }[] = [];

function makeFedId(prefix: string) { return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }

export const getFederationStatusTool: AgentiXTool = {
  name: "federation/status",
  description: "Get the current federation status including registered swarms and ephemeral agents",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => ({
    registeredSwarms: registeredSwarms.size,
    ephemeralAgents: ephemeralAgents.size,
    swarms: Array.from(registeredSwarms.values()).map(s => ({ swarmId: s.swarmId, name: s.name, registeredAt: s.registeredAt })),
    status: "operational",
  }),
  category: "federation", tags: ["federation", "status"], version: "1.0.0",
};

export const spawnEphemeralTool: AgentiXTool = {
  name: "federation/spawn-ephemeral",
  description: "Spawn a short-lived ephemeral agent for a specific task",
  inputSchema: { type: "object", properties: { type: { type: "string" }, parentSwarmId: { type: "string" } }, required: ["type"] },
  handler: async (input: unknown) => {
    const { type, parentSwarmId } = input as { type: string; parentSwarmId?: string };
    const state = await StateStore.load();
    const id = makeFedId("ephemeral");
    const agent: EphemeralAgent = { id, type, parentSwarmId, spawnedAt: new Date().toISOString() };
    ephemeralAgents.set(id, agent);
    state.agents[id] = { id, type, status: "active", spawnedAt: agent.spawnedAt, metadata: { ephemeral: true, parentSwarmId } };
    await StateStore.save(state);
    return { spawned: true, agentId: id, type, ephemeral: true };
  },
  category: "federation", tags: ["federation", "ephemeral"], version: "1.0.0",
};

export const terminateEphemeralTool: AgentiXTool = {
  name: "federation/terminate-ephemeral",
  description: "Terminate an ephemeral agent",
  inputSchema: { type: "object", properties: { agentId: { type: "string" } }, required: ["agentId"] },
  handler: async (input: unknown) => {
    const { agentId } = input as { agentId: string };
    const agent = ephemeralAgents.get(agentId);
    if (!agent) return { terminated: false, error: `Ephemeral agent '${agentId}' not found.` };
    ephemeralAgents.delete(agentId);
    const state = await StateStore.load();
    if (state.agents[agentId]) { state.agents[agentId].status = "terminated"; await StateStore.save(state); }
    return { terminated: true, agentId };
  },
  category: "federation", tags: ["federation", "ephemeral"], version: "1.0.0",
};

export const listEphemeralTool: AgentiXTool = {
  name: "federation/list-ephemeral",
  description: "List all active ephemeral agents",
  inputSchema: { type: "object", properties: { parentSwarmId: { type: "string" } } },
  handler: async (input: unknown) => {
    const { parentSwarmId } = (input ?? {}) as { parentSwarmId?: string };
    let agents = Array.from(ephemeralAgents.values());
    if (parentSwarmId) agents = agents.filter(a => a.parentSwarmId === parentSwarmId);
    return { ephemeralAgents: agents, count: agents.length };
  },
  category: "federation", tags: ["federation", "ephemeral", "list"], version: "1.0.0",
};

export const registerSwarmTool: AgentiXTool = {
  name: "federation/register-swarm",
  description: "Register a swarm with the federation for coordination",
  inputSchema: { type: "object", properties: { swarmId: { type: "string" }, name: { type: "string" }, endpoint: { type: "string" }, capabilities: { type: "array", items: { type: "string" } } }, required: ["swarmId", "name"] },
  handler: async (input: unknown) => {
    const { swarmId, name, endpoint, capabilities } = input as { swarmId: string; name: string; endpoint?: string; capabilities?: string[] };
    registeredSwarms.set(swarmId, { swarmId, name, endpoint, capabilities, registeredAt: new Date().toISOString() });
    return { registered: true, swarmId, name };
  },
  category: "federation", tags: ["federation", "register"], version: "1.0.0",
};

export const broadcastTool: AgentiXTool = {
  name: "federation/broadcast",
  description: "Broadcast a message to all registered swarms",
  inputSchema: { type: "object", properties: { topic: { type: "string" }, message: {} }, required: ["topic", "message"] },
  handler: async (input: unknown) => {
    const { topic, message } = input as { topic: string; message: unknown };
    broadcastLog.push({ topic, message, sentAt: new Date().toISOString() });
    return { broadcast: true, topic, recipients: registeredSwarms.size };
  },
  category: "federation", tags: ["federation", "broadcast"], version: "1.0.0",
};

export const proposeTool: AgentiXTool = {
  name: "federation/propose",
  description: "Create a proposal for federated decision-making",
  inputSchema: { type: "object", properties: { topic: { type: "string" }, proposedBy: { type: "string" }, data: {} }, required: ["topic", "proposedBy", "data"] },
  handler: async (input: unknown) => {
    const { topic, proposedBy, data } = input as { topic: string; proposedBy: string; data: unknown };
    const id = makeFedId("proposal");
    proposals.set(id, { id, topic, proposedBy, data, votes: [], createdAt: new Date().toISOString() });
    return { created: true, proposalId: id, topic };
  },
  category: "federation", tags: ["federation", "propose"], version: "1.0.0",
};

export const voteTool: AgentiXTool = {
  name: "federation/vote",
  description: "Vote on a federation proposal",
  inputSchema: { type: "object", properties: { proposalId: { type: "string" }, agentId: { type: "string" }, vote: { type: "string", enum: ["yes", "no"] } }, required: ["proposalId", "agentId", "vote"] },
  handler: async (input: unknown) => {
    const { proposalId, agentId, vote } = input as { proposalId: string; agentId: string; vote: "yes" | "no" };
    const proposal = proposals.get(proposalId);
    if (!proposal) return { voted: false, error: `Proposal '${proposalId}' not found.` };
    proposal.votes = proposal.votes.filter(v => v.agentId !== agentId);
    proposal.votes.push({ agentId, vote });
    const yes = proposal.votes.filter(v => v.vote === "yes").length;
    const no = proposal.votes.filter(v => v.vote === "no").length;
    return { voted: true, proposalId, tally: { yes, no, total: proposal.votes.length }, passed: yes > no };
  },
  category: "federation", tags: ["federation", "vote"], version: "1.0.0",
};

export const federationTools: AgentiXTool[] = [
  getFederationStatusTool, spawnEphemeralTool, terminateEphemeralTool, listEphemeralTool,
  registerSwarmTool, broadcastTool, proposeTool, voteTool,
];
export default federationTools;
