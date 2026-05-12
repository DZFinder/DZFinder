/**
 * In-process task/session/agent state store for tool handlers.
 * A lightweight in-memory registry that persists to .agentix_memory/state.json.
 */
import * as fs from 'fs/promises';
import * as path from 'path';

const STATE_FILE = path.join(process.cwd(), '.agentix_memory', 'state.json');

export interface TaskRecord {
  id: string;
  type: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'cancelled' | 'failed';
  priority: number;
  assignedTo?: string;
  dependencies?: string[];
  result?: unknown;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
}

export interface SessionRecord {
  id: string;
  name: string;
  description?: string;
  tags?: string[];
  savedAt: string;
  snapshot: Record<string, unknown>;
}

export interface AgentRecord {
  id: string;
  type: string;
  status: 'active' | 'idle' | 'terminated';
  spawnedAt: string;
  metadata?: Record<string, unknown>;
}

interface StateStore {
  tasks: Record<string, TaskRecord>;
  sessions: Record<string, SessionRecord>;
  agents: Record<string, AgentRecord>;
}

async function load(): Promise<StateStore> {
  try {
    const raw = await fs.readFile(STATE_FILE, 'utf8');
    return JSON.parse(raw) as StateStore;
  } catch {
    return { tasks: {}, sessions: {}, agents: {} };
  }
}

async function save(state: StateStore): Promise<void> {
  await fs.mkdir(path.dirname(STATE_FILE), { recursive: true });
  await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

export const StateStore = { load, save };
