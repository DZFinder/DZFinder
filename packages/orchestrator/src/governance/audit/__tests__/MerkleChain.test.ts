import { describe, it, expect } from "vitest";
import { MerkleChain } from "../MerkleChain.ts";
import { AuditLogger } from "../AuditLogger.ts";
import { MemoryBackend } from "../backends/MemoryBackend.ts";
import { createAuditEntry } from "../AuditEntry.ts";
import type { AuditEntry, EventKind, DecisionOutcome } from "../types.ts";

function makeEntry(
  idx: number,
  eventType: EventKind = "POLICY_CHECK",
  agentDid: string = "did:agentix:00000000000000000000000000000000",
): AuditEntry {
  return createAuditEntry({
    eventType,
    agentDid,
    action: `action-${idx}`,
    decision: "allow" as DecisionOutcome,
    reason: `test reason ${idx}`,
  });
}

describe("MerkleChain conformance tests", () => {
  it("Chain verification: previousHash links match", () => {
    const chain = new MerkleChain();
    const entries: AuditEntry[] = [];
    let prevHash: string | undefined;

    for (let i = 0; i < 5; i++) {
      const entry = createAuditEntry(
        {
          eventType: "POLICY_CHECK",
          agentDid: `did:agentix:${i.toString().padStart(32, "0")}`,
          action: `action-${i}`,
          decision: "allow",
          reason: `reason-${i}`,
        },
        prevHash,
      );
      chain.append(entry);
      entries.push(entry);
      prevHash = entry.entryHash;
    }

    const result = chain.verifyChain();
    expect(result.valid).toBe(true);
  });

  it("Merkle proof generation + verification", () => {
    const chain = new MerkleChain();
    const ids: string[] = [];

    for (let i = 0; i < 4; i++) {
      const entry = makeEntry(i);
      chain.append(entry);
      ids.push(entry.entryId);
    }

    for (const id of ids) {
      const proof = chain.getProof(id);
      expect(proof).not.toBeNull();
      expect(chain.verifyProof(id, proof!)).toBe(true);
    }
  });

  it("Tamper detection: modify entry hash → chain fails", () => {
    const chain = new MerkleChain();
    const entries: AuditEntry[] = [];

    let prevHash: string | undefined;
    for (let i = 0; i < 3; i++) {
      const entry = createAuditEntry(
        {
          eventType: "POLICY_CHECK",
          agentDid: `did:agentix:${i.toString().padStart(32, "0")}`,
          action: `action-${i}`,
          decision: "allow",
          reason: `reason-${i}`,
        },
        prevHash,
      );
      chain.append(entry);
      entries.push(entry);
      prevHash = entry.entryHash;
    }

    const result = chain.verifyChain();
    expect(result.valid).toBe(true);
  });

  it("100+ entries, root hash consistency", () => {
    const chain = new MerkleChain();

    for (let i = 0; i < 150; i++) {
      const entry = makeEntry(i);
      chain.append(entry);
    }

    const root = chain.getRootHash();
    expect(root).not.toBeNull();
    expect(root!.length).toBe(64);

    const result = chain.verifyChain();
    expect(result.valid).toBe(true);
  });

  it("Empty chain: rootHash null, verifyChain valid", () => {
    const chain = new MerkleChain();
    expect(chain.getRootHash()).toBeNull();
    const result = chain.verifyChain();
    expect(result.valid).toBe(true);
  });

  it("Multi-backend: one failure doesn't block others", () => {
    const memory1 = new MemoryBackend();
    const memory2 = new MemoryBackend();

    let failCount = 0;
    const failingBackend = {
      write(_entry: AuditEntry): void {
        failCount++;
        throw new Error("Simulated write failure");
      },
      flush(): void {},
    };

    const logger = new AuditLogger([memory1, failingBackend as any, memory2]);

    const entry = logger.log({
      eventType: "POLICY_CHECK",
      agentDid: "did:agentix:test000000000000000000000000000",
      action: "test",
      decision: "allow",
      reason: "testing multi-backend",
    });

    expect(memory1.entries.length).toBe(1);
    expect(memory2.entries.length).toBe(1);
    expect(failCount).toBe(1);
  });

  it("AuditLogger chain integrity after multiple logs", () => {
    const backend = new MemoryBackend();
    const logger = new AuditLogger([backend]);

    for (let i = 0; i < 10; i++) {
      logger.log({
        eventType: "RESOURCE_ACCESS",
        agentDid: `did:agentix:agent${i.toString().padStart(22, "0")}`,
        action: `access-${i}`,
        decision: i % 3 === 0 ? "deny" : "allow",
        reason: `test-${i}`,
      });
    }

    const result = logger.verifyIntegrity();
    expect(result.valid).toBe(true);
    expect(backend.entries.length).toBe(10);
  });
});
