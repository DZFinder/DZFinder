import type { AgentiXTool } from './types.ts';
import { StateStore } from '../StateStore.ts';

interface WorkerJob { id: string; taskId: string; agentId?: string; status: "queued" | "running" | "completed" | "cancelled"; result?: unknown; triggers?: string[]; context?: Record<string, unknown>; createdAt: string; }
const workerJobs = new Map<string, WorkerJob>();

function makeJobId() { return `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`; }

export const dispatchWorkerTool: AgentiXTool = {
  name: "worker/dispatch",
  description: "Dispatch a task to the worker queue for background execution",
  inputSchema: {
    type: "object",
    properties: { taskId: { type: "string" }, agentId: { type: "string" }, triggers: { type: "array", items: { type: "string" } }, context: { type: "object", additionalProperties: true } },
    required: ["taskId"],
  },
  handler: async (input: unknown) => {
    const { taskId, agentId, triggers, context } = input as { taskId: string; agentId?: string; triggers?: string[]; context?: Record<string, unknown> };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { dispatched: false, error: `Task '${taskId}' not found.` };
    const jobId = makeJobId();
    const job: WorkerJob = { id: jobId, taskId, agentId, status: "queued", triggers, context, createdAt: new Date().toISOString() };
    workerJobs.set(jobId, job);
    task.status = "running";
    task.updatedAt = new Date().toISOString();
    await StateStore.save(state);
    return { dispatched: true, jobId, taskId, status: "queued" };
  },
  category: "worker", tags: ["worker", "dispatch"], version: "1.0.0",
};

export const getWorkerStatusTool: AgentiXTool = {
  name: "worker/status",
  description: "Get the status of a dispatched worker job",
  inputSchema: { type: "object", properties: { jobId: { type: "string" } }, required: ["jobId"] },
  handler: async (input: unknown) => {
    const { jobId } = input as { jobId: string };
    const job = workerJobs.get(jobId);
    if (!job) return { found: false, jobId };
    return { found: true, job };
  },
  category: "worker", tags: ["worker", "status"], version: "1.0.0",
};

export const cancelWorkerTool: AgentiXTool = {
  name: "worker/cancel",
  description: "Cancel a queued or running worker job",
  inputSchema: { type: "object", properties: { jobId: { type: "string" } }, required: ["jobId"] },
  handler: async (input: unknown) => {
    const { jobId } = input as { jobId: string };
    const job = workerJobs.get(jobId);
    if (!job) return { cancelled: false, error: `Job '${jobId}' not found.` };
    if (job.status === "completed") return { cancelled: false, error: "Job already completed." };
    job.status = "cancelled";
    return { cancelled: true, jobId };
  },
  category: "worker", tags: ["worker", "cancel"], version: "1.0.0",
};

export const getWorkerTriggersTool: AgentiXTool = {
  name: "worker/triggers",
  description: "Get the triggers registered for a worker job",
  inputSchema: { type: "object", properties: { jobId: { type: "string" } }, required: ["jobId"] },
  handler: async (input: unknown) => {
    const { jobId } = input as { jobId: string };
    const job = workerJobs.get(jobId);
    if (!job) return { found: false, jobId };
    return { jobId, triggers: job.triggers ?? [] };
  },
  category: "worker", tags: ["worker", "triggers"], version: "1.0.0",
};

export const detectWorkerTool: AgentiXTool = {
  name: "worker/detect",
  description: "Detect available worker capabilities and supported task types",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => ({
    capabilities: ["task-execution", "agent-dispatch", "memory-operations", "knowledge-search", "code-execution"],
    supportedTaskTypes: ["code", "analyze", "research", "review", "summarize", "transform"],
    maxConcurrent: 8,
    status: "available",
  }),
  category: "worker", tags: ["worker", "detect"], version: "1.0.0",
};

export const getWorkerResultsTool: AgentiXTool = {
  name: "worker/results",
  description: "Get the results of a completed worker job",
  inputSchema: { type: "object", properties: { jobId: { type: "string" } }, required: ["jobId"] },
  handler: async (input: unknown) => {
    const { jobId } = input as { jobId: string };
    const job = workerJobs.get(jobId);
    if (!job) return { found: false, jobId };
    return { jobId, status: job.status, result: job.result ?? null };
  },
  category: "worker", tags: ["worker", "results"], version: "1.0.0",
};

export const getWorkerStatsTool: AgentiXTool = {
  name: "worker/stats",
  description: "Get worker queue statistics",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => {
    const jobs = Array.from(workerJobs.values());
    return { total: jobs.length, queued: jobs.filter(j => j.status === "queued").length, running: jobs.filter(j => j.status === "running").length, completed: jobs.filter(j => j.status === "completed").length, cancelled: jobs.filter(j => j.status === "cancelled").length };
  },
  category: "worker", tags: ["worker", "stats"], version: "1.0.0",
};

export const getWorkerContextTool: AgentiXTool = {
  name: "worker/context",
  description: "Get the execution context of a worker job",
  inputSchema: { type: "object", properties: { jobId: { type: "string" } }, required: ["jobId"] },
  handler: async (input: unknown) => {
    const { jobId } = input as { jobId: string };
    const job = workerJobs.get(jobId);
    if (!job) return { found: false, jobId };
    return { jobId, context: job.context ?? {} };
  },
  category: "worker", tags: ["worker", "context"], version: "1.0.0",
};

export const workerTools: AgentiXTool[] = [
  dispatchWorkerTool, getWorkerStatusTool, cancelWorkerTool, getWorkerTriggersTool,
  detectWorkerTool, getWorkerResultsTool, getWorkerStatsTool, getWorkerContextTool,
];
export default workerTools;
