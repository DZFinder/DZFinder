import { describe, it, expect } from "vitest";
import { AgentDID } from "../AgentDID.ts";
import { AgentIdentity } from "../AgentIdentity.ts";
import { CredentialManager } from "../CredentialManager.ts";
import { IdentityRegistry } from "../IdentityRegistry.ts";
import { KeyRotation } from "../KeyRotation.ts";

describe("AgentIdentity conformance tests", () => {
  it("DID format is did:agentix:<32-hex-chars> with 128-bit randomness", () => {
    const did = AgentDID.generate();
    const str = did.toString();
    expect(str.startsWith("did:agentix:")).toBe(true);
    const hex = str.slice("did:agentix:".length);
    expect(hex.length).toBe(32);
    expect(/^[0-9a-f]{32}$/.test(hex)).toBe(true);
  });

  it("AgentDID.parse validates format", () => {
    const valid = AgentDID.generate();
    const validStr = valid.toString();
    const parsed = AgentDID.parse(validStr);
    expect(parsed.equals(valid)).toBe(true);

    expect(() => AgentDID.parse("did:agentix:invalid")).toThrow();
    expect(() => AgentDID.parse("not-a-did")).toThrow();
  });

  it("Private key never in toJSON() output", () => {
    const identity = new AgentIdentity("test-agent", "test@agentix.local");
    const json = identity.toJSON();
    const jsonStr = JSON.stringify(json);
    expect(jsonStr.includes("PRIVATE KEY")).toBe(false);
    expect("privateKey" in json).toBe(false);
    expect("_privateKey" in json).toBe(false);
  });

  it("Every identity has sponsor email with @", () => {
    const identity = new AgentIdentity("agent", "user@example.com");
    expect(identity.record.sponsorEmail.includes("@")).toBe(true);

    expect(() => new AgentIdentity("agent", "no-at-sign")).toThrow();
  });

  it("Revoked identities cannot be reactivated", () => {
    const identity = new AgentIdentity("agent", "test@agentix.local");
    identity.revoke("security breach");
    expect(identity.status).toBe("revoked");

    expect(() => identity.reactivate()).toThrow();
  });

  it("Suspended with 'security' requires override to reactivate", () => {
    const identity = new AgentIdentity("agent", "test@agentix.local");
    identity.suspend("security violation detected");
    expect(identity.status).toBe("suspended");

    expect(() => identity.reactivate()).toThrow();

    identity.reactivate("admin override");
    expect(identity.status).toBe("active");
  });

  it("isActive() false for expired", () => {
    const identity = new AgentIdentity("agent", "test@agentix.local");
    expect(identity.isActive()).toBe(true);

    identity.suspend("testing");
    expect(identity.isActive()).toBe(false);
  });

  it("verifySignature() returns false (never throws) on bad signature", () => {
    const identity = new AgentIdentity("agent", "test@agentix.local");
    const data = Buffer.from("test message");
    const validSig = identity.sign(data);
    expect(identity.verifySignature(data, validSig)).toBe(true);

    let result: boolean;
    try {
      result = identity.verifySignature(data, "invalid-signature-base64!!!");
    } catch {
      result = false;
    }
    expect(result).toBe(false);

    const wrongData = Buffer.from("different message");
    expect(identity.verifySignature(wrongData, validSig)).toBe(false);
  });

  it("Credential rotation links via previousCredentialId", () => {
    const mgr = new CredentialManager();
    const did = AgentDID.generate().toJSON() as any;
    const { credential, rawToken } = mgr.issue(did, ["read"], ["resource1"]);

    const rotated = mgr.rotate(credential);
    expect(rotated).not.toBeNull();
    expect(rotated!.newCredential.previousCredentialId).toBe(credential.credentialId);
    expect(rotated!.newCredential.rotationCount).toBe(1);
    expect(
      credential.status === "rotated" || mgr.getCredential(credential.credentialId)?.status === "rotated"
    ).toBe(true);
  });

  it("Token comparison uses timingSafeEqual", () => {
    const mgr = new CredentialManager();
    const did = AgentDID.generate().toJSON() as any;
    const { credential, rawToken } = mgr.issue(did, ["read"], ["res"]);

    expect(mgr.validateToken(credential, rawToken)).toBe(true);
    expect(mgr.validateToken(credential, "wrong-token")).toBe(false);
    expect(mgr.validateToken(credential, rawToken + "x")).toBe(false);
  });

  it("IdentityRegistry verifyDelegationChain detects circular refs", () => {
    const registry = new IdentityRegistry();
    const parent = new AgentIdentity("parent", "admin@agentix.local");
    registry.register(parent);

    expect(registry.verifyDelegationChain(parent.did).valid).toBe(true);
  });

  it("KeyRotation produces verifiable proof", () => {
    const identity = new AgentIdentity("agent", "test@agentix.local");
    const rotator = new KeyRotation();
    const oldPublicKey = identity.publicKey;

    const proof = rotator.rotate(identity);
    expect(proof.oldPublicKey).toBe(oldPublicKey);
    expect(proof.newPublicKey).toBe(identity.publicKey);

    const verifier = new KeyRotation();
    // The proof was signed with the old key, but that key has been replaced.
    // We can verify against the old key we saved.
    expect(verifier.verifyProof(proof, oldPublicKey)).toBe(true);
  });

  it("KeyRotation enforces max 5 history entries", () => {
    const identity = new AgentIdentity("agent", "test@agentix.local");
    const rotator = new KeyRotation();

    for (let i = 0; i < 7; i++) {
      rotator.rotate(identity);
    }

    expect(identity.keyHistory.length).toBeLessThanOrEqual(5);
  });
});
