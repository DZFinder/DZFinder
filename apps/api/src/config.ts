import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import yaml from "yaml";

export interface RateLimitRule {
  windowMs: number;
  maxRequests: number;
}

export interface GatewayConfig {
  auth?: {
    enabled?: boolean;
    jwtSecret?: string;
    apiKeys?: string[];
  };
  csrf?: {
    enabled?: boolean;
  };
  cors?: {
    origins?: string[];
    methods?: string[];
    headers?: string[];
    credentials?: boolean;
    maxAge?: number;
  };
  server?: {
    port?: number;
    bodyLimit?: string;
  };
  sandbox?: {
    provider?: "local" | "docker" | "opensandbox";
    image?: string;
    bashEnabled?: boolean;
    opensandbox?: {
      serverUrl?: string;
      apiKey?: string;
      image?: string;
    };
  };
  permissions?: {
    allowlist?: string[];
    denylist?: string[];
    defaultLevel?: string;
  };
  rateLimit?: {
    default?: RateLimitRule;
    auth?: RateLimitRule;
    sandbox?: RateLimitRule;
    runs?: RateLimitRule;
    [key: string]: RateLimitRule | undefined;
  };
  [key: string]: unknown;
}

const DEFAULT_CONFIG: GatewayConfig = {};

let _config: GatewayConfig = DEFAULT_CONFIG;
let _loadedAt = 0;
let _configPath: string | null = null;

function resolveConfigPath(): string {
  if (_configPath) return _configPath;
  const cwd = process.cwd();
  const candidates = [
    path.join(cwd, "config.yaml"),
    path.join(cwd, "config.yml"),
    path.join(cwd, "..", "..", "config.yaml"),
    path.join(cwd, "..", "..", "config.yml"),
  ];
  for (const p of candidates) {
    try {
      fsSync.accessSync(p);
      _configPath = p;
      return p;
    } catch {}
  }
  _configPath = candidates[0]!;
  return _configPath;
}

export async function loadConfig(): Promise<GatewayConfig> {
  const configPath = resolveConfigPath();
  try {
    const raw = await fs.readFile(configPath, "utf-8");
    _config = yaml.parse(raw) ?? DEFAULT_CONFIG;
    _loadedAt = Date.now();
  } catch {
    _config = DEFAULT_CONFIG;
    _loadedAt = Date.now();
  }
  return _config;
}

export function getConfig(): GatewayConfig {
  if (Date.now() - _loadedAt > 5000) {
    loadConfig().catch(() => {});
  }
  return _config;
}

export function setConfigPath(p: string): void {
  _configPath = p;
}

export function getConfigLoadedAt(): number {
  return _loadedAt;
}
