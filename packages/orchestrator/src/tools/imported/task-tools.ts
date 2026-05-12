import type { AgentiXTool } from './types.ts';
import { StateStore } from '../StateStore.ts';
import type { TaskRecord } from '../StateStore.ts';

function makeId() { return `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`; }

export const createTaskTool: AgentiXTool = {
  name: "tasks/create",
  description: "Create a new task for execution with specified type, priority, and configuration",
  inputSchema: {
    type: "object",
    properties: {
      type: { type: "string" }, description: { type: "string" },
      priority: { type: "number", minimum: 1, maximum: 10, default: 5 },
      dependencies: { type: "array", items: { type: "string" } },
      assignToAgent: { type: "string" }, input: { type: "object", additionalProperties: true },
      metadata: { type: "object", additionalProperties: true },
    },
    required: ["type", "description"],
  },
  handler: async (input: unknown) => {
    const { type, description, priority = 5, dependencies, assignToAgent, metadata } = input as { type: string; description: string; priority?: number; dependencies?: string[]; assignToAgent?: string; metadata?: Record<string, unknown> };
    const state = await StateStore.load();
    const id = makeId();
    const now = new Date().toISOString();
    const task: TaskRecord = { id, type, description, status: "pending", priority, dependencies, assignedTo: assignToAgent, createdAt: now, updatedAt: now, metadata };
    state.tasks[id] = task;
    await StateStore.save(state);
    return { created: true, taskId: id, type, status: "pending" };
  },
  category: "task", tags: ["task", "create", "orchestration"], version: "1.0.0",
};

export const listTasksTool: AgentiXTool = {
  name: "tasks/list",
  description: "List tasks with optional filtering by status, type, or agent",
  inputSchema: { type: "object", properties: { status: { type: "string" }, type: { type: "string" }, agentId: { type: "string" } } },
  handler: async (input: unknown) => {
    const { status, type, agentId } = (input ?? {}) as { status?: string; type?: string; agentId?: string };
    const state = await StateStore.load();
    let tasks = Object.values(state.tasks);
    if (status) tasks = tasks.filter(t => t.status === status);
    if (type) tasks = tasks.filter(t => t.type === type);
    if (agentId) tasks = tasks.filter(t => t.assignedTo === agentId);
    return { tasks, count: tasks.length };
  },
  category: "task", tags: ["task", "list"], version: "1.0.0",
};

export const getTaskStatusTool: AgentiXTool = {
  name: "tasks/status",
  description: "Get the current status of a specific task",
  inputSchema: { type: "object", properties: { taskId: { type: "string" } }, required: ["taskId"] },
  handler: async (input: unknown) => {
    const { taskId } = input as { taskId: string };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { found: false, taskId };
    return { found: true, task };
  },
  category: "task", tags: ["task", "status"], version: "1.0.0",
};

export const cancelTaskTool: AgentiXTool = {
  name: "tasks/cancel",
  description: "Cancel a pending or running task",
  inputSchema: { type: "object", properties: { taskId: { type: "string" }, reason: { type: "string" } }, required: ["taskId"] },
  handler: async (input: unknown) => {
    const { taskId, reason } = input as { taskId: string; reason?: string };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { cancelled: false, error: `Task '${taskId}' not found.` };
    if (task.status === "completed" || task.status === "cancelled") return { cancelled: false, error: `Task is already ${task.status}.` };
    task.status = "cancelled";
    task.updatedAt = new Date().toISOString();
    if (reason) task.metadata = { ...task.metadata, cancelReason: reason };
    await StateStore.save(state);
    return { cancelled: true, taskId };
  },
  category: "task", tags: ["task", "cancel"], version: "1.0.0",
};

export const assignTaskTool: AgentiXTool = {
  name: "tasks/assign",
  description: "Assign a task to a specific agent",
  inputSchema: { type: "object", properties: { taskId: { type: "string" }, agentId: { type: "string" } }, required: ["taskId", "agentId"] },
  handler: async (input: unknown) => {
    const { taskId, agentId } = input as { taskId: string; agentId: string };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { assigned: false, error: `Task '${taskId}' not found.` };
    task.assignedTo = agentId;
    task.updatedAt = new Date().toISOString();
    await StateStore.save(state);
    return { assigned: true, taskId, agentId };
  },
  category: "task", tags: ["task", "assign"], version: "1.0.0",
};

export const updateTaskTool: AgentiXTool = {
  name: "tasks/update",
  description: "Update task status or metadata",
  inputSchema: { type: "object", properties: { taskId: { type: "string" }, status: { type: "string" }, metadata: { type: "object", additionalProperties: true } }, required: ["taskId"] },
  handler: async (input: unknown) => {
    const { taskId, status, metadata } = input as { taskId: string; status?: string; metadata?: Record<string, unknown> };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { updated: false, error: `Task '${taskId}' not found.` };
    if (status) task.status = status as TaskRecord["status"];
    if (metadata) task.metadata = { ...task.metadata, ...metadata };
    task.updatedAt = new Date().toISOString();
    await StateStore.save(state);
    return { updated: true, task };
  },
  category: "task", tags: ["task", "update"], version: "1.0.0",
};

export const getTaskDependenciesTool: AgentiXTool = {
  name: "tasks/dependencies",
  description: "Get the dependency graph for a task",
  inputSchema: { type: "object", properties: { taskId: { type: "string" } }, required: ["taskId"] },
  handler: async (input: unknown) => {
    const { taskId } = input as { taskId: string };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { found: false, taskId };
    const deps = (task.dependencies ?? []).map(id => state.tasks[id] ?? { id, status: "unknown" });
    return { taskId, dependencies: deps, allResolved: deps.every(d => "status" in d && d.status === "completed") };
  },
  category: "task", tags: ["task", "dependencies"], version: "1.0.0",
};

export const getTaskResultsTool: AgentiXTool = {
  name: "tasks/results",
  description: "Get the results of a completed task",
  inputSchema: { type: "object", properties: { taskId: { type: "string" } }, required: ["taskId"] },
  handler: async (input: unknown) => {
    const { taskId } = input as { taskId: string };
    const state = await StateStore.load();
    const task = state.tasks[taskId];
    if (!task) return { found: false, taskId };
    return { taskId, status: task.status, result: task.result ?? null };
  },
  category: "task", tags: ["task", "results"], version: "1.0.0",
};

export const taskTools: AgentiXTool[] = [
  createTaskTool, listTasksTool, getTaskStatusTool, cancelTaskTool,
  assignTaskTool, updateTaskTool, getTaskDependenciesTool, getTaskResultsTool,
];
export default taskTools;
