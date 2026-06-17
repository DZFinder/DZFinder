import * as crypto from "crypto";
import type { AgentDIDString, Credential, CredentialStatus } from "./types.ts";

const DEFAULT_TTL_SECONDS = 900;

export class CredentialManager {
  private credentials: Map<string, Credential> = new Map();

  issue(
    agentDid: AgentDIDString,
    capabilities: string[],
    resources: string[],
    ttlSeconds?: number,
  ): { credential: Credential; rawToken: string } {
    const ttl = ttlSeconds ?? DEFAULT_TTL_SECONDS;
    const rawToken = crypto.randomBytes(32).toString("base64url");
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttl * 1000);
    const credentialId = `cred_${crypto.randomBytes(16).toString("hex")}`;

    const credential: Credential = {
      credentialId,
      agentDid,
      tokenHash,
      capabilities,
      resources,
      status: "active",
      issuedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      ttlSeconds: ttl,
      issuedFor: agentDid,
      rotationCount: 0,
      previousCredentialId: null,
      revokedAt: null,
      revocationReason: null,
    };

    this.credentials.set(credentialId, credential);
    return { credential, rawToken };
  }

  validate(credential: Credential): boolean {
    if (credential.status !== "active") return false;
    if (new Date(credential.expiresAt) < new Date()) return false;
    return true;
  }

  validateToken(credential: Credential, rawToken: string): boolean {
    if (!this.validate(credential)) return false;
    const computedHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    try {
      return crypto.timingSafeEqual(
        Buffer.from(computedHash, "hex"),
        Buffer.from(credential.tokenHash, "hex"),
      );
    } catch {
      return false;
    }
  }

  rotate(
    credential: Credential,
  ): { newCredential: Credential; newRawToken: string } | null {
    const existing = this.credentials.get(credential.credentialId);
    if (!existing || existing.status !== "active") return null;

    existing.status = "rotated" as CredentialStatus;
    this.credentials.set(credential.credentialId, existing);

    const ttl = existing.ttlSeconds;
    const issued = this.issue(
      existing.agentDid,
      existing.capabilities,
      existing.resources,
      ttl,
    );

    issued.credential.rotationCount = existing.rotationCount + 1;
    issued.credential.previousCredentialId = existing.credentialId;

    this.credentials.set(issued.credential.credentialId, issued.credential);
    return { newCredential: issued.credential, newRawToken: issued.rawToken };
  }

  revoke(credential: Credential, reason: string): boolean {
    const existing = this.credentials.get(credential.credentialId);
    if (!existing) return false;

    existing.status = "revoked";
    existing.revokedAt = new Date().toISOString();
    existing.revocationReason = reason;
    this.credentials.set(credential.credentialId, existing);
    return true;
  }

  checkCapability(credential: Credential, requested: string): boolean {
    if (credential.status !== "active") return false;
    if (credential.capabilities.includes("*")) return true;
    if (credential.capabilities.includes(requested)) return true;
    const prefixWildcard = requested.split(":").slice(0, -1).join(":") + ":*";
    if (credential.capabilities.includes(prefixWildcard)) return true;
    for (const cap of credential.capabilities) {
      if (cap.endsWith(":*")) {
        const prefix = cap.slice(0, -2);
        if (requested.startsWith(prefix + ":")) return true;
      }
    }
    return false;
  }

  isExpiringSoon(credential: Credential, thresholdSeconds?: number): boolean {
    const threshold = thresholdSeconds ?? 60;
    const expiresAt = new Date(credential.expiresAt).getTime();
    const now = Date.now();
    return expiresAt - now < threshold * 1000;
  }

  getCredential(credentialId: string): Credential | undefined {
    return this.credentials.get(credentialId);
  }
}
