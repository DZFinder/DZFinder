import type { AgentDIDString, AgentIdentityRecord } from "./types.ts";
import type { AgentIdentity } from "./AgentIdentity.ts";

interface RevocationEntry {
  reason: string;
  revokedAt: string;
  expiresAt?: string;
}

export class IdentityRegistry {
  private identities: Map<string, AgentIdentityRecord> = new Map();
  private bySponsor: Map<string, Set<string>> = new Map();
  private revocations: Map<string, RevocationEntry> = new Map();

  register(identity: AgentIdentity): void {
    const record = identity.record;
    if (this.identities.has(record.did)) {
      throw new Error(`Identity with DID ${record.did} already registered`);
    }

    this.identities.set(record.did, record);

    const sponsorSet = this.bySponsor.get(record.sponsorEmail) ?? new Set();
    sponsorSet.add(record.did);
    this.bySponsor.set(record.sponsorEmail, sponsorSet);
  }

  get(did: string): AgentIdentityRecord | undefined {
    return this.identities.get(did);
  }

  getBySponsor(email: string): AgentIdentityRecord[] {
    const dids = this.bySponsor.get(email);
    if (!dids) return [];
    return Array.from(dids)
      .map((did) => this.identities.get(did))
      .filter((r): r is AgentIdentityRecord => r !== undefined);
  }

  listActive(): AgentIdentityRecord[] {
    return Array.from(this.identities.values()).filter(
      (r) => r.status === "active",
    );
  }

  revoke(did: string, reason: string, revokedBy?: string): void {
    const record = this.identities.get(did);
    if (!record) return;

    record.status = "revoked";
    record.revocationReason = reason;
    record.updatedAt = new Date().toISOString();

    this.revocations.set(did, {
      reason: `${reason}${revokedBy ? ` (by ${revokedBy})` : ""}`,
      revokedAt: new Date().toISOString(),
    });
  }

  isRevoked(did: string): boolean {
    const entry = this.revocations.get(did);
    if (!entry) return false;

    if (entry.expiresAt && new Date(entry.expiresAt) < new Date()) {
      this.revocations.delete(did);
      return false;
    }
    return true;
  }

  unrevoke(did: string): boolean {
    const entry = this.revocations.get(did);
    if (!entry) return false;

    this.revocations.delete(did);

    const record = this.identities.get(did);
    if (record && record.status === "revoked") {
      record.status = "active";
      record.revocationReason = null;
      record.updatedAt = new Date().toISOString();
    }
    return true;
  }

  verifyDelegationChain(did: string): { valid: boolean; error?: string } {
    const visited = new Set<string>();
    let currentDid: string | null = did;
    let depth = 0;

    while (currentDid) {
      if (visited.has(currentDid)) {
        return { valid: false, error: `Circular delegation detected at ${currentDid}` };
      }
      visited.add(currentDid);

      const record = this.identities.get(currentDid);
      if (!record) {
        return { valid: false, error: `Identity not found: ${currentDid}` };
      }

      if (record.status !== "active") {
        return { valid: false, error: `Identity not active: ${currentDid} (status: ${record.status})` };
      }

      if (record.parentDid) {
        const parent = this.identities.get(record.parentDid);
        if (!parent) {
          return { valid: false, error: `Parent identity not found: ${record.parentDid}` };
        }

        const childCaps = new Set(record.capabilities);
        const parentCaps = new Set(parent.capabilities);
        if (!parentCaps.has("*")) {
          for (const cap of childCaps) {
            if (cap !== "*" && !parentCaps.has(cap)) {
              const prefix = cap.split(":").slice(0, -1).join(":") + ":*";
              if (!parentCaps.has(prefix)) {
                return {
                  valid: false,
                  error: `Child capability "${cap}" not in parent's capabilities`,
                };
              }
            }
          }
        }

        if (record.delegationDepth !== parent.delegationDepth + 1) {
          return {
            valid: false,
            error: `Delegation depth inconsistency: child=${record.delegationDepth}, parent=${parent.delegationDepth}`,
          };
        }
      }

      depth++;
      currentDid = record.parentDid;
    }

    return { valid: true };
  }
}
