import type { AgentiXTool } from './types.ts';


export const saveSessionTool: AgentiXTool = {
  name: "session/save",
  description: "Save current session including agents, tasks, memory, and swarm state",
  inputSchema: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        description: 'Session name (auto-generated if not provided)',
        maxLength: 100,
      },
      description: {
        type: 'string',
        description: 'Session description',
        maxLength: 500,
      },
      includeAgents: {
        type: 'boolean',
        description: 'Include agent states in the session',
        default: true,
      },
      includeTasks: {
        type: 'boolean',
        description: 'Include task queue in the session',
        default: true,
      },
      includeMemory: {
        type: 'boolean',
        description: 'Include memory entries in the session',
        default: true,
      },
      includeSwarmState: {
        type: 'boolean',
        description: 'Include swarm coordination state',
        default: true,
      },
      tags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Tags for categorizing the session',
      },
      metadata: {
        type: 'object',
        description: 'Additional metadata',
        additionalProperties: true,
      },
    },
  },
  handler: async (_input: unknown, _context?: unknown) => {
    throw new Error("Tool 'session/save' handler not yet implemented.");
  },
  category: "session",
  tags: [],
  version: "1.0.0",
};

export const restoreSessionTool: AgentiXTool = {
  name: "session/restore",
  description: "Restore a previously saved session including agents, tasks, memory, and swarm state",
  inputSchema: {
    type: 'object',
    properties: {
      sessionId: {
        type: 'string',
        description: 'ID of the session to restore',
      },
      restoreAgents: {
        type: 'boolean',
        description: 'Restore agent states',
        default: true,
      },
      restoreTasks: {
        type: 'boolean',
        description: 'Restore task queue',
        default: true,
      },
      restoreMemory: {
        type: 'boolean',
        description: 'Restore memory entries',
        default: true,
      },
      restoreSwarmState: {
        type: 'boolean',
        description: 'Restore swarm coordination state',
        default: true,
      },
      clearExisting: {
        type: 'boolean',
        description: 'Clear existing state before restore',
        default: false,
      },
    },
    required: ['sessionId'],
  },
  handler: async (_input: unknown, _context?: unknown) => {
    throw new Error("Tool 'session/restore' handler not yet implemented.");
  },
  category: "session",
  tags: ["session","restore","persistence"],
  version: "1.0.0",
};

export const listSessionsTool: AgentiXTool = {
  name: "session/list",
  description: "List available sessions with filtering, sorting, and pagination",
  inputSchema: {
    type: 'object',
    properties: {
      limit: {
        type: 'number',
        description: 'Maximum number of sessions to return',
        minimum: 1,
        maximum: 1000,
        default: 50,
      },
      offset: {
        type: 'number',
        description: 'Offset for pagination',
        minimum: 0,
        default: 0,
      },
      tags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Filter by tags',
      },
      sortBy: {
        type: 'string',
        enum: ['created', 'name', 'size'],
        description: 'Sort order',
        default: 'created',
      },
      sortOrder: {
        type: 'string',
        enum: ['asc', 'desc'],
        description: 'Sort direction',
        default: 'desc',
      },
      includeMetadata: {
        type: 'boolean',
        description: 'Include session metadata',
        default: true,
      },
    },
  },
  handler: async (_input: unknown, _context?: unknown) => {
    throw new Error("Tool 'session/list' handler not yet implemented.");
  },
  category: "session",
  tags: [],
  version: "1.0.0",
};

export const sessionTools: AgentiXTool[] = [
  saveSessionTool,
  restoreSessionTool,
  listSessionsTool,
];


export default sessionTools;
