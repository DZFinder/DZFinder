/**
 * Sona tools — adaptive learning / trajectory tracking.
 * These tools record agent behavior trajectories and patterns
 * to enable reflection and self-improvement.
 */
import type { AgentiXTool } from './types.ts';
import { MemoryManager } from '../../MemoryManager.ts';
import * as fs from 'fs/promises';
import * as path from 'path';

const SONA_DIR = path.join(process.cwd(), '.agentix_memory', 'sona');
async function ensureSonaDir() { await fs.mkdir(SONA_DIR, { recursive: true }); }

interface TrajectoryStep { step: number; action: string; observation?: string; reward?: number; timestamp: string; }
interface Trajectory { id: string; goal: string; steps: TrajectoryStep[]; status: 'active' | 'completed' | 'abandoned'; startedAt: string; endedAt?: string; }

const trajectories = new Map<string, Trajectory>();

export const trajectoryBeginTool: AgentiXTool = {
  name: "sona/trajectory/begin",
  description: "Begin recording a new agent trajectory for a goal",
  inputSchema: { type: "object", properties: { goal: { type: "string" }, id: { type: "string" } }, required: ["goal"] },
  handler: async (input: unknown) => {
    const { goal, id = `traj_${Date.now()}` } = input as { goal: string; id?: string };
    trajectories.set(id, { id, goal, steps: [], status: "active", startedAt: new Date().toISOString() });
    return { started: true, trajectoryId: id, goal };
  },
  category: "sona", tags: ["sona", "trajectory", "learning"], version: "1.0.0",
};

export const trajectoryStepTool: AgentiXTool = {
  name: "sona/trajectory/step",
  description: "Record a step in an active trajectory",
  inputSchema: { type: "object", properties: { trajectoryId: { type: "string" }, action: { type: "string" }, observation: { type: "string" }, reward: { type: "number" } }, required: ["trajectoryId", "action"] },
  handler: async (input: unknown) => {
    const { trajectoryId, action, observation, reward } = input as { trajectoryId: string; action: string; observation?: string; reward?: number };
    const traj = trajectories.get(trajectoryId);
    if (!traj) return { recorded: false, error: `Trajectory '${trajectoryId}' not found.` };
    const step: TrajectoryStep = { step: traj.steps.length + 1, action, observation, reward, timestamp: new Date().toISOString() };
    traj.steps.push(step);
    return { recorded: true, trajectoryId, stepNumber: step.step };
  },
  category: "sona", tags: ["sona", "trajectory"], version: "1.0.0",
};

export const trajectoryContextTool: AgentiXTool = {
  name: "sona/trajectory/context",
  description: "Get the current context and history of a trajectory",
  inputSchema: { type: "object", properties: { trajectoryId: { type: "string" } }, required: ["trajectoryId"] },
  handler: async (input: unknown) => {
    const { trajectoryId } = input as { trajectoryId: string };
    const traj = trajectories.get(trajectoryId);
    if (!traj) return { found: false, trajectoryId };
    return { found: true, trajectory: traj };
  },
  category: "sona", tags: ["sona", "trajectory", "context"], version: "1.0.0",
};

export const trajectoryEndTool: AgentiXTool = {
  name: "sona/trajectory/end",
  description: "End a trajectory and persist it for future learning",
  inputSchema: { type: "object", properties: { trajectoryId: { type: "string" }, outcome: { type: "string", enum: ["completed", "abandoned"] } }, required: ["trajectoryId", "outcome"] },
  handler: async (input: unknown) => {
    const { trajectoryId, outcome } = input as { trajectoryId: string; outcome: "completed" | "abandoned" };
    const traj = trajectories.get(trajectoryId);
    if (!traj) return { ended: false, error: `Trajectory '${trajectoryId}' not found.` };
    traj.status = outcome;
    traj.endedAt = new Date().toISOString();
    await ensureSonaDir();
    await fs.writeFile(path.join(SONA_DIR, `${trajectoryId}.json`), JSON.stringify(traj, null, 2), "utf8");
    await MemoryManager.recordFact("sona_trajectory", `Trajectory ${trajectoryId}: goal="${traj.goal}", steps=${traj.steps.length}, outcome=${outcome}`);
    trajectories.delete(trajectoryId);
    return { ended: true, trajectoryId, outcome, steps: traj.steps.length };
  },
  category: "sona", tags: ["sona", "trajectory"], version: "1.0.0",
};

export const trajectoryListTool: AgentiXTool = {
  name: "sona/trajectory/list",
  description: "List all saved trajectories",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => {
    await ensureSonaDir();
    const files = await fs.readdir(SONA_DIR).catch(() => [] as string[]);
    const saved = files.filter(f => f.endsWith(".json"));
    const active = Array.from(trajectories.values()).map(t => ({ id: t.id, goal: t.goal, status: t.status, steps: t.steps.length }));
    return { active, savedCount: saved.length, savedFiles: saved };
  },
  category: "sona", tags: ["sona", "trajectory", "list"], version: "1.0.0",
};

export const patternFindTool: AgentiXTool = {
  name: "sona/pattern/find",
  description: "Find recurring patterns across saved trajectories",
  inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
  handler: async (input: unknown) => {
    const { query } = input as { query: string };
    await ensureSonaDir();
    const files = await fs.readdir(SONA_DIR).catch(() => [] as string[]);
    const matches: { trajectoryId: string; goal: string; matchingSteps: number }[] = [];
    for (const file of files.filter(f => f.endsWith(".json"))) {
      const raw = await fs.readFile(path.join(SONA_DIR, file), "utf8").catch(() => null);
      if (!raw) continue;
      const traj = JSON.parse(raw) as Trajectory;
      const matching = traj.steps.filter(s => s.action.toLowerCase().includes(query.toLowerCase()) || (s.observation ?? "").toLowerCase().includes(query.toLowerCase())).length;
      if (matching > 0) matches.push({ trajectoryId: traj.id, goal: traj.goal, matchingSteps: matching });
    }
    return { query, patterns: matches, count: matches.length };
  },
  category: "sona", tags: ["sona", "pattern"], version: "1.0.0",
};

export const loraApplyMicroTool: AgentiXTool = {
  name: "sona/lora/apply-micro",
  description: "Record a micro LoRA-style adaptation signal from recent trajectory feedback",
  inputSchema: { type: "object", properties: { trajectoryId: { type: "string" }, signal: { type: "string" } }, required: ["trajectoryId", "signal"] },
  handler: async (input: unknown) => {
    const { trajectoryId, signal } = input as { trajectoryId: string; signal: string };
    await MemoryManager.recordFact("sona_lora", `micro-adapt traj=${trajectoryId}: ${signal}`);
    return { recorded: true, trajectoryId, adaptationType: "micro" };
  },
  category: "sona", tags: ["sona", "lora", "adaptation"], version: "1.0.0",
};

export const loraApplyBaseTool: AgentiXTool = {
  name: "sona/lora/apply-base",
  description: "Record a base LoRA-style adaptation signal for long-term behavior adjustment",
  inputSchema: { type: "object", properties: { domain: { type: "string" }, signal: { type: "string" }, weight: { type: "number" } }, required: ["domain", "signal"] },
  handler: async (input: unknown) => {
    const { domain, signal, weight = 1.0 } = input as { domain: string; signal: string; weight?: number };
    await MemoryManager.recordFact("sona_lora_base", `base-adapt domain=${domain} weight=${weight}: ${signal}`);
    return { recorded: true, domain, adaptationType: "base", weight };
  },
  category: "sona", tags: ["sona", "lora", "adaptation"], version: "1.0.0",
};

export const forceLearnTool: AgentiXTool = {
  name: "sona/force-learn",
  description: "Force immediate learning from a specific experience",
  inputSchema: { type: "object", properties: { topic: { type: "string" }, lesson: { type: "string" } }, required: ["topic", "lesson"] },
  handler: async (input: unknown) => {
    const { topic, lesson } = input as { topic: string; lesson: string };
    await MemoryManager.recordFact(`sona_learn_${topic}`, lesson);
    return { learned: true, topic };
  },
  category: "sona", tags: ["sona", "learn"], version: "1.0.0",
};

export const sonaStatsTool: AgentiXTool = {
  name: "sona/stats",
  description: "Get Sona learning statistics",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => {
    await ensureSonaDir();
    const files = await fs.readdir(SONA_DIR).catch(() => [] as string[]);
    return { savedTrajectories: files.filter(f => f.endsWith(".json")).length, activeTrajectories: trajectories.size };
  },
  category: "sona", tags: ["sona", "stats"], version: "1.0.0",
};

export const sonaProfileGetTool: AgentiXTool = {
  name: "sona/profile/get",
  description: "Get the adaptation profile for an agent",
  inputSchema: { type: "object", properties: { agentId: { type: "string" } }, required: ["agentId"] },
  handler: async (input: unknown) => {
    const { agentId } = input as { agentId: string };
    await ensureSonaDir();
    const profileFile = path.join(SONA_DIR, `profile_${agentId}.json`);
    try {
      const raw = await fs.readFile(profileFile, "utf8");
      return { found: true, agentId, profile: JSON.parse(raw) };
    } catch {
      return { found: false, agentId, profile: null };
    }
  },
  category: "sona", tags: ["sona", "profile"], version: "1.0.0",
};

export const sonaProfileListTool: AgentiXTool = {
  name: "sona/profile/list",
  description: "List all agent adaptation profiles",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => {
    await ensureSonaDir();
    const files = await fs.readdir(SONA_DIR).catch(() => [] as string[]);
    const profiles = files.filter(f => f.startsWith("profile_") && f.endsWith(".json")).map(f => f.replace("profile_", "").replace(".json", ""));
    return { profiles, count: profiles.length };
  },
  category: "sona", tags: ["sona", "profile", "list"], version: "1.0.0",
};

export const sonaEnabledTool: AgentiXTool = {
  name: "sona/enabled",
  description: "Check if Sona adaptive learning is enabled and its current configuration",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => ({
    enabled: true,
    features: { trajectoryTracking: true, patternFinding: true, adaptiveSignals: true, profileManagement: true },
    version: "1.0.0",
  }),
  category: "sona", tags: ["sona"], version: "1.0.0",
};

export const sonaBenchmarkTool: AgentiXTool = {
  name: "sona/benchmark",
  description: "Run a benchmark to measure agent learning performance",
  inputSchema: { type: "object", properties: { iterations: { type: "number", minimum: 1, maximum: 100, default: 10 } } },
  handler: async (input: unknown) => {
    const { iterations = 10 } = (input ?? {}) as { iterations?: number };
    await ensureSonaDir();
    const files = await fs.readdir(SONA_DIR).catch(() => [] as string[]);
    const trajectoryFiles = files.filter(f => f.endsWith(".json") && !f.startsWith("profile_"));
    let totalSteps = 0, completedCount = 0;
    for (const f of trajectoryFiles.slice(0, iterations)) {
      const raw = await fs.readFile(path.join(SONA_DIR, f), "utf8").catch(() => null);
      if (!raw) continue;
      const traj = JSON.parse(raw) as Trajectory;
      totalSteps += traj.steps.length;
      if (traj.status === "completed") completedCount++;
    }
    const analyzed = Math.min(iterations, trajectoryFiles.length);
    return {
      analyzed,
      completionRate: analyzed > 0 ? (completedCount / analyzed * 100).toFixed(1) + "%" : "N/A",
      avgStepsPerTrajectory: analyzed > 0 ? (totalSteps / analyzed).toFixed(1) : "N/A",
    };
  },
  category: "sona", tags: ["sona", "benchmark"], version: "1.0.0",
};

export const sonaTools: AgentiXTool[] = [
  trajectoryBeginTool, trajectoryStepTool, trajectoryContextTool, trajectoryEndTool, trajectoryListTool,
  patternFindTool, loraApplyMicroTool, loraApplyBaseTool, forceLearnTool,
  sonaStatsTool, sonaProfileGetTool, sonaProfileListTool, sonaEnabledTool, sonaBenchmarkTool,
];
export default sonaTools;
