export interface HandshakeChallenge {
  challengeId: string;
  nonce: string;
  freshnessNonce?: string;
  timestamp: string;
  expiresInSeconds: number;
}

export interface HandshakeResponse {
  challengeId: string;
  responseNonce: string;
  agentDid: string;
  capabilities: string[];
  trustScore: number;
  signature: string;
  publicKey: string;
  freshnessNonce?: string;
  userContext?: UserContextPayload;
}

export interface UserContextPayload {
  userId: string;
  userEmail?: string;
  roles?: string[];
  permissions?: string[];
}

export interface HandshakeResult {
  verified: boolean;
  peerDid: string;
  peerName?: string;
  trustScore: number;
  trustLevel: string;
  capabilities: string[];
  rejectionReason?: string;
  latencyMs?: number;
}
