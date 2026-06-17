import crypto from "crypto";
import { v4 as uuidv4 } from "../_uuid.ts";
import type { VFSChange, SemanticDelta } from "./types.ts";

export class CryptoDeltaEngine {
  private deltas: Map<string, SemanticDelta[]> = new Map();
  private turnCounters: Map<string, number> = new Map();

  capture(
    sessionId: string,
    agentDid: string,
    changes: VFSChange[],
  ): SemanticDelta {
    const existing = this.deltas.get(sessionId) ?? [];
    const turnId = (this.turnCounters.get(sessionId) ?? 0) + 1;
    this.turnCounters.set(sessionId, turnId);

    const parentHash =
      existing.length > 0 ? existing[existing.length - 1]!.deltaHash : "0".repeat(64);

    const deltaId = uuidv4();
    const timestamp = Date.now();

    const delta: SemanticDelta = {
      deltaId,
      turnId,
      sessionId,
      agentDid,
      timestamp,
      changes,
      parentHash,
      deltaHash: "",
    };

    delta.deltaHash = this.computeHash(delta);

    existing.push(delta);
    this.deltas.set(sessionId, existing);

    return delta;
  }

  verifyChain(sessionId: string): { valid: boolean; error?: string } {
    const chain = this.deltas.get(sessionId);
    if (!chain || chain.length === 0) {
      return { valid: true };
    }

    for (let i = 0; i < chain.length; i++) {
      const delta = chain[i]!;

      const expectedParentHash =
        i === 0 ? "0".repeat(64) : chain[i - 1]!.deltaHash;
      if (delta.parentHash !== expectedParentHash) {
        return {
          valid: false,
          error: `Delta ${delta.deltaId} has invalid parentHash at index ${i}`,
        };
      }

      const recomputedHash = this.computeHash(delta);
      if (delta.deltaHash !== recomputedHash) {
        return {
          valid: false,
          error: `Delta ${delta.deltaId} hash mismatch at index ${i}`,
        };
      }
    }

    return { valid: true };
  }

  getDeltas(sessionId: string): SemanticDelta[] {
    return this.deltas.get(sessionId) ?? [];
  }

  getChainRoot(sessionId: string): string | null {
    const chain = this.deltas.get(sessionId);
    if (!chain || chain.length === 0) return null;
    return chain[chain.length - 1]!.deltaHash;
  }

  getParticipantDids(sessionId: string): string[] {
    const chain = this.deltas.get(sessionId) ?? [];
    const dids = new Set<string>();
    for (const delta of chain) {
      dids.add(delta.agentDid);
      for (const change of delta.changes) {
        dids.add(change.agentDid);
      }
    }
    return Array.from(dids);
  }

  private computeHash(delta: Omit<SemanticDelta, "deltaHash"> & { deltaHash: string }): string {
    const canonical = JSON.stringify({
      deltaId: delta.deltaId,
      turnId: delta.turnId,
      sessionId: delta.sessionId,
      agentDid: delta.agentDid,
      timestamp: delta.timestamp,
      changes: delta.changes,
      parentHash: delta.parentHash,
    });
    return crypto.createHash("sha256").update(canonical).digest("hex");
  }
}
