export interface MCPToolVerification {
  toolName: string;
  serverId: string;
  trusted: boolean;
  risks: MCPRisk[];
  contentHash: string;
  baselineHash: string | null;
  driftDetected: boolean;
}

export interface MCPRisk {
  type: "poisoning" | "typosquatting" | "hidden_instruction" | "drift" | "unverified_server";
  severity: "low" | "medium" | "high" | "critical";
  description: string;
  evidence: string;
}
