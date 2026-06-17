export interface VFSChange {
  path: string;
  operation: "create" | "update" | "delete";
  contentHash: string;
  previousHash?: string;
  agentDid: string;
}

export interface SemanticDelta {
  deltaId: string;
  turnId: number;
  sessionId: string;
  agentDid: string;
  timestamp: number;
  changes: VFSChange[];
  parentHash: string;
  deltaHash: string;
}

export interface CommitmentRecord {
  sessionId: string;
  hashChainRoot: string;
  participantDids: string[];
  deltaCount: number;
  committedAt: string;
  blockchainTxId?: string;
  committedTo: "local" | "blockchain";
}
