import * as crypto from "crypto";
import type {
  HandshakeChallenge,
  HandshakeResponse,
  HandshakeResult,
} from "./types.ts";
import type { IdentityRegistry } from "../identity/IdentityRegistry.ts";

interface PendingChallenge {
  challenge: HandshakeChallenge;
  createdAt: number;
}

const MAX_PENDING = 1000;
const DEFAULT_TTL_SECONDS = 30;

export class IATPHandshake {
  private readonly _pending = new Map<string, PendingChallenge>();
  private readonly _ttlSeconds: number;

  constructor(ttlSeconds = DEFAULT_TTL_SECONDS) {
    this._ttlSeconds = ttlSeconds;
  }

  createChallenge(freshnessNonce?: string): HandshakeChallenge {
    this._purgeExpired();

    if (this._pending.size >= MAX_PENDING) {
      this._purgeOldest();
    }

    const challengeId = crypto.randomUUID();
    const nonce = crypto.randomBytes(32).toString("hex");

    const challenge: HandshakeChallenge = {
      challengeId,
      nonce,
      freshnessNonce,
      timestamp: new Date().toISOString(),
      expiresInSeconds: this._ttlSeconds,
    };

    this._pending.set(challengeId, {
      challenge,
      createdAt: Date.now(),
    });

    return challenge;
  }

  createResponse(
    challenge: HandshakeChallenge,
    identity: {
      did: string;
      sign(data: Buffer): string;
      publicKey: string;
      capabilities: string[];
    },
    trustScore: number,
    freshnessNonce?: string,
    userContext?: import("./types.ts").UserContextPayload,
  ): HandshakeResponse {
    const responseNonce = crypto.randomBytes(32).toString("hex");
    const payload = `${challenge.challengeId}:${challenge.nonce}:${responseNonce}:${identity.did}`;
    const signature = identity.sign(Buffer.from(payload));

    return {
      challengeId: challenge.challengeId,
      responseNonce,
      agentDid: identity.did,
      capabilities: identity.capabilities,
      trustScore,
      signature,
      publicKey: identity.publicKey,
      freshnessNonce,
      userContext,
    };
  }

  verifyResponse(
    challenge: HandshakeChallenge,
    response: HandshakeResponse,
    registry: IdentityRegistry,
    minTrustTier?: string,
  ): HandshakeResult {
    const startTime = Date.now();

    if (response.challengeId !== challenge.challengeId) {
      return {
        verified: false,
        peerDid: response.agentDid,
        trustScore: response.trustScore,
        trustLevel: "untrusted",
        capabilities: [],
        rejectionReason: "challengeId mismatch",
        latencyMs: Date.now() - startTime,
      };
    }

    const elapsed = (Date.now() - new Date(challenge.timestamp).getTime()) / 1000;
    if (elapsed > challenge.expiresInSeconds) {
      return {
        verified: false,
        peerDid: response.agentDid,
        trustScore: response.trustScore,
        trustLevel: "untrusted",
        capabilities: [],
        rejectionReason: "challenge expired",
        latencyMs: Date.now() - startTime,
      };
    }

    if (response.freshnessNonce && challenge.freshnessNonce &&
        response.freshnessNonce !== challenge.freshnessNonce) {
      return {
        verified: false,
        peerDid: response.agentDid,
        trustScore: response.trustScore,
        trustLevel: "untrusted",
        capabilities: [],
        rejectionReason: "freshness nonce mismatch",
        latencyMs: Date.now() - startTime,
      };
    }

    const payload = `${challenge.challengeId}:${challenge.nonce}:${response.responseNonce}:${response.agentDid}`;
    try {
      const key = crypto.createPublicKey(response.publicKey);
      const sigBuf = Buffer.from(response.signature, "base64");
      const valid = crypto.verify(null, Buffer.from(payload), key, sigBuf);
      if (!valid) {
        return {
          verified: false,
          peerDid: response.agentDid,
          trustScore: response.trustScore,
          trustLevel: "untrusted",
          capabilities: [],
          rejectionReason: "signature verification failed",
          latencyMs: Date.now() - startTime,
        };
      }
    } catch {
      return {
        verified: false,
        peerDid: response.agentDid,
        trustScore: response.trustScore,
        trustLevel: "untrusted",
        capabilities: [],
        rejectionReason: "signature verification error",
        latencyMs: Date.now() - startTime,
      };
    }

    const record = registry.get(response.agentDid);
    if (!record) {
      return {
        verified: false,
        peerDid: response.agentDid,
        trustScore: response.trustScore,
        trustLevel: "untrusted",
        capabilities: [],
        rejectionReason: "DID not registered",
        latencyMs: Date.now() - startTime,
      };
    }

    if (record.status !== "active") {
      return {
        verified: false,
        peerDid: response.agentDid,
        trustScore: response.trustScore,
        trustLevel: "untrusted",
        capabilities: [],
        rejectionReason: `DID status is ${record.status}`,
        latencyMs: Date.now() - startTime,
      };
    }

    if (minTrustTier && response.trustScore < this._tierToMinScore(minTrustTier)) {
      return {
        verified: false,
        peerDid: response.agentDid,
        trustScore: response.trustScore,
        trustLevel: "untrusted",
        capabilities: [],
        rejectionReason: `trust score ${response.trustScore} below minimum for tier ${minTrustTier}`,
        latencyMs: Date.now() - startTime,
      };
    }

    this._pending.delete(challenge.challengeId);

    return {
      verified: true,
      peerDid: response.agentDid,
      peerName: record.name,
      trustScore: response.trustScore,
      trustLevel: this._scoreToTier(response.trustScore),
      capabilities: response.capabilities,
      latencyMs: Date.now() - startTime,
    };
  }

  getPendingChallenge(challengeId: string): HandshakeChallenge | undefined {
    const entry = this._pending.get(challengeId);
    if (!entry) return undefined;
    if (Date.now() - entry.createdAt > entry.challenge.expiresInSeconds * 1000) {
      this._pending.delete(challengeId);
      return undefined;
    }
    return entry.challenge;
  }

  private _purgeExpired(): void {
    const now = Date.now();
    for (const [id, entry] of this._pending) {
      if (now - entry.createdAt > entry.challenge.expiresInSeconds * 1000) {
        this._pending.delete(id);
      }
    }
  }

  private _purgeOldest(): void {
    let oldestId: string | null = null;
    let oldestTime = Infinity;
    for (const [id, entry] of this._pending) {
      if (entry.createdAt < oldestTime) {
        oldestTime = entry.createdAt;
        oldestId = id;
      }
    }
    if (oldestId) this._pending.delete(oldestId);
  }

  private _scoreToTier(score: number): string {
    if (score >= 900) return "verified_partner";
    if (score >= 700) return "trusted";
    if (score >= 500) return "standard";
    if (score >= 300) return "probationary";
    return "untrusted";
  }

  private _tierToMinScore(tier: string): number {
    const thresholds: Record<string, number> = {
      verified_partner: 900,
      trusted: 700,
      standard: 500,
      probationary: 300,
      untrusted: 0,
    };
    return thresholds[tier] ?? 0;
  }
}
