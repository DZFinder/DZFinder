import * as crypto from "crypto";
import { AgentDID } from "./AgentDID.ts";
import type {
  AgentDIDString,
  AgentIdentityRecord,
  IdentityStatus,
  KeyHistoryEntry,
  RotationProof,
} from "./types.ts";

export class AgentIdentity {
  private readonly _did: AgentDID;
  private readonly _name: string;
  private readonly _publicKey: string;
  private readonly _verificationKeyId: string;
  private readonly _sponsorEmail: string;
  private _sponsorVerified: boolean = false;
  private _status: IdentityStatus = "active";
  private readonly _capabilities: string[];
  private readonly _parentDid: AgentDIDString | null;
  private readonly _delegationDepth: number;
  private readonly _maxInitialTrustScore: number;
  private readonly _createdAt: string;
  private _updatedAt: string;
  private readonly _expiresAt: string | null;
  private _revocationReason: string | null = null;
  private readonly _keyHistory: KeyHistoryEntry[] = [];
  private _privateKey: string;

  constructor(
    name: string,
    sponsorEmail: string,
    parentDid?: AgentDIDString,
    parentCapabilities?: string[],
  ) {
    if (!sponsorEmail.includes("@")) {
      throw new Error("sponsorEmail must contain @");
    }

    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
    const publicKeyRaw = publicKey.export({ type: "spki", format: "der" });
    this._publicKey = publicKey.export({ type: "spki", format: "pem" });
    this._privateKey = privateKey.export({ type: "pkcs8", format: "pem" });

    this._did = AgentDID.generate();
    this._name = name;
    this._sponsorEmail = sponsorEmail;

    const keyIdPrefix = crypto
      .createHash("sha256")
      .update(publicKeyRaw)
      .digest("hex")
      .slice(0, 16);
    this._verificationKeyId = `key-${keyIdPrefix}`;

    if (parentDid && parentCapabilities) {
      this._parentDid = parentDid;
      this._capabilities = parentCapabilities.slice();
      this._delegationDepth = 1;
    } else {
      this._parentDid = parentDid ?? null;
      this._capabilities = [];
      this._delegationDepth = 0;
    }

    this._maxInitialTrustScore = 100;
    const now = new Date().toISOString();
    this._createdAt = now;
    this._updatedAt = now;
    this._expiresAt = null;
  }

  sign(data: Buffer): string {
    const key = crypto.createPrivateKey(this._privateKey);
    return crypto.sign(null, data, key).toString("base64");
  }

  verifySignature(data: Buffer, signature: string): boolean {
    try {
      const key = crypto.createPublicKey(this._publicKey);
      const sigBuf = Buffer.from(signature, "base64");
      return crypto.verify(null, data, key, sigBuf);
    } catch {
      return false;
    }
  }

  suspend(reason: string): void {
    if (this._status === "revoked") {
      throw new Error("Cannot suspend a revoked identity");
    }
    this._status = "suspended";
    this._revocationReason = reason;
    this._updatedAt = new Date().toISOString();
  }

  revoke(reason: string): void {
    this._status = "revoked";
    this._revocationReason = reason;
    this._updatedAt = new Date().toISOString();
  }

  reactivate(overrideReason?: string): void {
    if (this._status === "revoked") {
      throw new Error("Revoked identities cannot be reactivated");
    }
    if (
      this._status === "suspended" &&
      this._revocationReason?.includes("security") &&
      !overrideReason
    ) {
      throw new Error(
        "Suspended with security reason requires override to reactivate",
      );
    }
    this._status = "active";
    this._revocationReason = null;
    this._updatedAt = new Date().toISOString();
  }

  isActive(): boolean {
    if (this._status !== "active") return false;
    if (this._expiresAt && new Date(this._expiresAt) < new Date()) return false;
    return true;
  }

  get did(): AgentDIDString {
    return this._did.toJSON() as AgentDIDString;
  }

  get name(): string {
    return this._name;
  }

  get publicKey(): string {
    return this._publicKey;
  }

  get verificationKeyId(): string {
    return this._verificationKeyId;
  }

  get status(): IdentityStatus {
    return this._status;
  }

  get capabilities(): string[] {
    return this._capabilities;
  }

  get keyHistory(): KeyHistoryEntry[] {
    return this._keyHistory;
  }

  get record(): AgentIdentityRecord {
    return {
      did: this._did.toJSON() as AgentDIDString,
      name: this._name,
      publicKey: this._publicKey,
      verificationKeyId: this._verificationKeyId,
      sponsorEmail: this._sponsorEmail,
      sponsorVerified: this._sponsorVerified,
      status: this._status,
      capabilities: this._capabilities,
      parentDid: this._parentDid,
      delegationDepth: this._delegationDepth,
      maxInitialTrustScore: this._maxInitialTrustScore,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
      expiresAt: this._expiresAt,
      revocationReason: this._revocationReason,
    };
  }

  toJSON(): AgentIdentityRecord {
    return this.record;
  }

  toDIDDocument(): Record<string, unknown> {
    return {
      "@context": "https://www.w3.org/ns/did/v1",
      id: this._did.toString(),
      verificationMethod: [
        {
          id: `${this._did.toString()}#${this._verificationKeyId}`,
          type: "Ed25519VerificationKey2020",
          controller: this._did.toString(),
          publicKeyMultibase: `z${Buffer.from(this._publicKey).toString("base64")}`,
        },
      ],
      authentication: [
        `${this._did.toString()}#${this._verificationKeyId}`,
      ],
      service: [
        {
          id: `${this._did.toString()}#agentix`,
          type: "AgentiXAgent",
          serviceEndpoint: `https://agentix.local/agent/${this._did.toString()}`,
        },
      ],
    };
  }

  toJWK(includePrivate?: boolean): Record<string, unknown> {
    const pubKey = crypto.createPublicKey(this._publicKey);
    const jwk = pubKey.export({ format: "jwk" });
    const result: Record<string, unknown> = {
      kty: "OKP",
      crv: "Ed25519",
      x: jwk.x,
      kid: this._did.toString(),
      use: "sig",
    };
    if (includePrivate) {
      const privKey = crypto.createPrivateKey(this._privateKey);
      const privJwk = privKey.export({ format: "jwk" });
      result.d = privJwk.d;
    }
    return result;
  }

  updatePublicKey(newPublicKey: string, newVerificationKeyId: string, proof: RotationProof): void {
    this._keyHistory.push({
      publicKey: this._publicKey,
      verificationKeyId: this._verificationKeyId,
      rotatedAt: new Date().toISOString(),
      rotationProof: proof,
    });
    if (this._keyHistory.length > 5) {
      this._keyHistory.shift();
    }
    (this as any)._publicKey = newPublicKey;
    (this as any)._verificationKeyId = newVerificationKeyId;
    this._updatedAt = new Date().toISOString();
  }

  updatePrivateKey(newPrivateKey: string): void {
    this._privateKey = newPrivateKey;
  }
}
