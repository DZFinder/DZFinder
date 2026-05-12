import type { AgentiXTool } from './types.ts';


export const systemStatusTool: AgentiXTool = {
  name: "system/status",
  description: "Get comprehensive system status including agents, tasks, memory, and component health",
  inputSchema: {
    type: 'object',
    properties: {
      includeAgents: {
        type: 'boolean',
        description: 'Include agent information',
        default: true,
      },
      includeTasks: {
        type: 'boolean',
        description: 'Include task information',
        default: true,
      },
      includeMemory: {
        type: 'boolean',
        description: 'Include memory usage',
        default: false,
      },
      includeConnections: {
        type: 'boolean',
        description: 'Include connection pool information',
        default: false,
      },
    },
  },
  handler: async (_input: unknown, _context?: unknown) => {
    throw new Error("Tool 'system/status' handler not yet implemented.");
  },
  category: "system",
  tags: ["system","status","monitoring"],
  version: "1.0.0",
};

export const systemMetricsTool: AgentiXTool = {
  name: "system/metrics",
  description: "Get system performance metrics for agents, tasks, memory, and swarm",
  inputSchema: {
    type: 'object',
    properties: {
      timeRange: {
        type: 'string',
        enum: ['1h', '6h', '24h', '7d'],
        description: 'Time range for metrics',
        default: '1h',
      },
      includeHistogram: {
        type: 'boolean',
        description: 'Include histogram data',
        default: false,
      },
      components: {
        type: 'array',
        items: {
          type: 'string',
          enum: ['agents', 'tasks', 'memory', 'swarm', 'all'],
        },
        description: 'Components to include',
        default: ['all'],
      },
    },
  },
  handler: async (_input: unknown, _context?: unknown) => {
    throw new Error("Tool 'system/metrics' handler not yet implemented.");
  },
  category: "system",
  tags: ["system","metrics","performance"],
  version: "1.0.0",
};

export const systemHealthTool: AgentiXTool = {
  name: "system/health",
  description: "Perform comprehensive health check on all system components",
  inputSchema: {
    type: 'object',
    properties: {
      deep: {
        type: 'boolean',
        description: 'Perform deep health check (checks all dependencies)',
        default: false,
      },
      timeout: {
        type: 'number',
        description: 'Health check timeout in milliseconds',
        minimum: 100,
        maximum: 30000,
        default: 5000,
      },
      components: {
        type: 'array',
        items: { type: 'string' },
        description: 'Specific components to check',
      },
    },
  },
  handler: async (_input: unknown, _context?: unknown) => {
    throw new Error("Tool 'system/health' handler not yet implemented.");
  },
  category: "system",
  tags: ["system","health","monitoring"],
  version: "1.0.0",
};

export const systemInfoTool: AgentiXTool = {
  name: "system/info",
  description: "Get system information including versions, platform details, and capabilities",
  inputSchema: {
    type: 'object',
    properties: {
      includeEnv: {
        type: 'boolean',
        description: 'Include environment variables (filtered for safety)',
        default: false,
      },
      includeVersions: {
        type: 'boolean',
        description: 'Include version information',
        default: true,
      },
      includeCapabilities: {
        type: 'boolean',
        description: 'Include system capabilities',
        default: true,
      },
    },
  },
  handler: async (_input: unknown, _context?: unknown) => {
    throw new Error("Tool 'system/info' handler not yet implemented.");
  },
  category: "system",
  tags: ["system","info","configuration"],
  version: "1.0.0",
};

export const systemTools: AgentiXTool[] = [
  systemStatusTool,
  systemMetricsTool,
  systemHealthTool,
  systemInfoTool,
];


export default systemTools;
