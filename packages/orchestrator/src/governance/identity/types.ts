export type IdentityStatus = "active" | "suspended" | "revoked";

export type CredentialStatus = "active" | "rotated" | "revoked" | "expired";

export type AgentDIDString = string & { __brand: "AgentDID" };

export interface AgentIdentityRecord {
  did: AgentDIDString;
  name: string;
  publicKey: string;
  verificationKeyId: string;
  sponsorEmail: string;
  sponsorVerified: boolean;
  status: IdentityStatus;
  capabilities: string[];
  parentDid: AgentDIDString | null;
  delegationDepth: number;
  maxInitialTrustScore: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  revocationReason: string | null;
}

export interface Credential {
  credentialId: string;
  agentDid: AgentDIDString;
  tokenHash: string;
  capabilities: string[];
  resources: string[];
  status: CredentialStatus;
  issuedAt: string;
  expiresAt: string;
  ttlSeconds: number;
  issuedFor: string;
  rotationCount: number;
  previousCredentialId: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
}

export interface RotationProof {
  oldPublicKey: string;
  newPublicKey: string;
  message: string;
  signature: string;
  timestamp: string;
}

export interface KeyHistoryEntry {
  publicKey: string;
  verificationKeyId: string;
  rotatedAt: string;
  rotationProof: RotationProof;
}
