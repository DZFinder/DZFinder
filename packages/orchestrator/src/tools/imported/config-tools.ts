import type { AgentiXTool } from './types.ts';
import * as fs from 'fs/promises';
import * as path from 'path';

const CONFIG_DIR = path.join(process.cwd(), '.agentix_memory', 'config');

async function ensureDir() { await fs.mkdir(CONFIG_DIR, { recursive: true }); }

export const loadConfigTool: AgentiXTool = {
  name: "config/load",
  description: "Load agent configuration from persistent storage",
  inputSchema: { type: "object", properties: { key: { type: "string" }, namespace: { type: "string" } }, required: ["key"] },
  handler: async (input: unknown) => {
    const { key, namespace = "default" } = input as { key: string; namespace?: string };
    await ensureDir();
    const file = path.join(CONFIG_DIR, `${namespace}_${key}.json`);
    try {
      const raw = await fs.readFile(file, "utf8");
      return { found: true, key, namespace, value: JSON.parse(raw) };
    } catch {
      return { found: false, key, namespace };
    }
  },
  category: "config", tags: ["config", "load"], version: "1.0.0",
};

export const saveConfigTool: AgentiXTool = {
  name: "config/save",
  description: "Save agent configuration to persistent storage",
  inputSchema: { type: "object", properties: { key: { type: "string" }, value: {}, namespace: { type: "string" } }, required: ["key", "value"] },
  handler: async (input: unknown) => {
    const { key, value, namespace = "default" } = input as { key: string; value: unknown; namespace?: string };
    await ensureDir();
    const file = path.join(CONFIG_DIR, `${namespace}_${key}.json`);
    await fs.writeFile(file, JSON.stringify(value, null, 2), "utf8");
    return { saved: true, key, namespace };
  },
  category: "config", tags: ["config", "save"], version: "1.0.0",
};

export const validateConfigTool: AgentiXTool = {
  name: "config/validate",
  description: "Validate a configuration object against expected structure",
  inputSchema: {
    type: "object",
    properties: { config: { type: "object", additionalProperties: true }, requiredKeys: { type: "array", items: { type: "string" } } },
    required: ["config"],
  },
  handler: async (input: unknown) => {
    const { config, requiredKeys = [] } = input as { config: Record<string, unknown>; requiredKeys?: string[] };
    const missing = requiredKeys.filter(k => !(k in config));
    return { valid: missing.length === 0, missing, presentKeys: Object.keys(config) };
  },
  category: "config", tags: ["config", "validate"], version: "1.0.0",
};

export const configTools: AgentiXTool[] = [loadConfigTool, saveConfigTool, validateConfigTool];
export default configTools;
