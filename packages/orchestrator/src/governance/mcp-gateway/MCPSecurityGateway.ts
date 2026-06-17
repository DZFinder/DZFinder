import * as crypto from "crypto";
import type { MCPToolVerification, MCPRisk } from "./types.ts";
import type { MCPToolDefinition } from "../../mcp/types.ts";
import { ToolPoisoningDetector } from "./ToolPoisoningDetector.ts";
import { DriftMonitor } from "./DriftMonitor.ts";
import { TyposquattingDetector } from "./TyposquattingDetector.ts";
import { HiddenInstructionScanner } from "./HiddenInstructionScanner.ts";

export class MCPSecurityGateway {
  private readonly _poisoningDetector = new ToolPoisoningDetector();
  private readonly _driftMonitor = new DriftMonitor();
  private readonly _typosquattingDetector = new TyposquattingDetector();
  private readonly _hiddenInstructionScanner = new HiddenInstructionScanner();
  private readonly _trustedServers = new Set<string>();

  registerTrustedServer(serverId: string): void {
    this._trustedServers.add(serverId);
  }

  registerBaseline(toolName: string, definition: MCPToolDefinition): void {
    this._driftMonitor.registerBaseline(toolName, definition);
  }

  verify(
    toolName: string,
    serverId: string,
    definition: MCPToolDefinition,
  ): MCPToolVerification {
    const risks: MCPRisk[] = [];
    let contentHash: string;

    try {
      const canonical = JSON.stringify(definition, Object.keys(definition).sort());
      contentHash = crypto.createHash("sha256").update(canonical).digest("hex");
    } catch {
      contentHash = crypto.createHash("sha256").update(String(definition)).digest("hex");
    }

    const poisoningRisks = this._poisoningDetector.detect(toolName, definition);
    risks.push(...poisoningRisks);

    const driftResult = this._driftMonitor.check(toolName, definition);
    if (driftResult.driftDetected) {
      risks.push({
        type: "drift",
        severity: "medium",
        description: `Tool definition has drifted from baseline`,
        evidence: `baseline=${driftResult.baselineHash ?? "none"} current=${driftResult.currentHash}`,
      });
    }

    const typoRisks = this._typosquattingDetector.detect(toolName, serverId);
    risks.push(...typoRisks);

    const hiddenRisks = this._hiddenInstructionScanner.scan(toolName, definition);
    risks.push(...hiddenRisks);

    if (!this._trustedServers.has(serverId)) {
      risks.push({
        type: "unverified_server",
        severity: "medium",
        description: `Server "${serverId}" is not in the trusted servers list`,
        evidence: `serverId=${serverId}`,
      });
    }

    const hasCritical = risks.some((r) => r.severity === "critical");
    const hasHigh = risks.some((r) => r.severity === "high");

    return {
      toolName,
      serverId,
      trusted: !hasCritical && !hasHigh,
      risks,
      contentHash,
      baselineHash: driftResult.baselineHash ?? null,
      driftDetected: driftResult.driftDetected,
    };
  }
}
