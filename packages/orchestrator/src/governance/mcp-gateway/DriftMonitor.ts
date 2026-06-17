import * as crypto from "crypto";
import type { MCPToolDefinition } from "../../mcp/types.ts";

interface DriftResult {
  driftDetected: boolean;
  baselineHash: string | null;
  currentHash: string;
}

export class DriftMonitor {
  private readonly _baselines = new Map<string, string>();
  private _driftThreshold = 0.15;

  constructor(driftThreshold?: number) {
    if (driftThreshold !== undefined) this._driftThreshold = driftThreshold;
  }

  registerBaseline(toolName: string, definition: MCPToolDefinition): void {
    const hash = this._computeHash(definition);
    this._baselines.set(toolName, hash);
  }

  check(toolName: string, definition: MCPToolDefinition): DriftResult {
    const currentHash = this._computeHash(definition);
    const baselineHash = this._baselines.get(toolName) ?? null;

    if (!baselineHash) {
      return {
        driftDetected: false,
        baselineHash: null,
        currentHash,
      };
    }

    const driftDetected = baselineHash !== currentHash;

    return {
      driftDetected,
      baselineHash,
      currentHash,
    };
  }

  private _computeHash(definition: MCPToolDefinition): string {
    const canonical = JSON.stringify(definition, Object.keys(definition).sort());
    return crypto.createHash("sha256").update(canonical).digest("hex");
  }
}
