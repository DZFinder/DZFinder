import type { MCPRisk } from "./types.ts";

export class TyposquattingDetector {
  private readonly _trustedNames = new Map<string, string>();

  registerTrustedName(toolName: string, serverId: string): void {
    this._trustedNames.set(toolName, serverId);
  }

  detect(toolName: string, serverId: string): MCPRisk[] {
    const risks: MCPRisk[] = [];

    for (const [trustedName, trustedServer] of this._trustedNames) {
      if (serverId === trustedServer) continue;
      const dist = this._levenshtein(toolName, trustedName);
      if (dist > 0 && dist < 3) {
        risks.push({
          type: "typosquatting",
          severity: "high",
          description: `Tool name "${toolName}" is suspiciously similar to trusted tool "${trustedName}" from a different server`,
          evidence: `Levenshtein distance=${dist}, trusted server="${trustedServer}", current server="${serverId}"`,
        });
      }
    }

    return risks;
  }

  private _levenshtein(a: string, b: string): number {
    const m = a.length;
    const n = b.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

    for (let i = 0; i <= m; i++) dp[i]![0] = i;
    for (let j = 0; j <= n; j++) dp[0]![j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i]![j] = Math.min(
          dp[i - 1]![j]! + 1,
          dp[i]![j - 1]! + 1,
          dp[i - 1]![j - 1]! + cost,
        );
      }
    }

    return dp[m]![n]!;
  }
}
