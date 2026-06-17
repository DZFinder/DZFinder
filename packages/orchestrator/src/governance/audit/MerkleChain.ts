import * as crypto from "crypto";
import type { AuditEntry } from "./types.ts";

export class MerkleChain {
  private entries: AuditEntry[] = [];
  private leaves: string[] = [];
  private tree: string[][] = [];

  append(entry: AuditEntry): void {
    this.entries.push(entry);
    this.leaves.push(entry.entryHash);
    this.rebuildTree();
  }

  private rebuildTree(): void {
    if (this.leaves.length === 0) {
      this.tree = [];
      return;
    }

    const levels: string[][] = [this.leaves.slice()];

    let currentLevel = levels[0]!;
    while (currentLevel.length > 1) {
      const nextLevel: string[] = [];
      for (let i = 0; i < currentLevel.length; i += 2) {
        const left = currentLevel[i]!;
        const right = currentLevel[i + 1] ?? left;
        const combined = left + right;
        nextLevel.push(
          crypto.createHash("sha256").update(combined).digest("hex"),
        );
      }
      levels.push(nextLevel);
      currentLevel = nextLevel;
    }

    this.tree = levels;
  }

  getRootHash(): string | null {
    if (this.tree.length === 0) return null;
    const top = this.tree[this.tree.length - 1]!;
    return top[0] ?? null;
  }

  getProof(
    entryId: string,
  ): Array<{ hash: string; position: "left" | "right" }> | null {
    const index = this.entries.findIndex((e) => e.entryId === entryId);
    if (index === -1) return null;

    const proof: Array<{ hash: string; position: "left" | "right" }> = [];
    let idx = index;

    for (let level = 0; level < this.tree.length - 1; level++) {
      const currentLevel = this.tree[level]!;
      const isRightNode = idx % 2 === 1;
      const siblingIdx = isRightNode ? idx - 1 : idx + 1;

      if (siblingIdx < currentLevel.length) {
        proof.push({
          hash: currentLevel[siblingIdx]!,
          position: isRightNode ? "left" : "right",
        });
      }

      idx = Math.floor(idx / 2);
    }

    return proof;
  }

  verifyProof(entryId: string, proof: Array<{ hash: string; position: "left" | "right" }>): boolean {
    const index = this.entries.findIndex((e) => e.entryId === entryId);
    if (index === -1) return false;

    let currentHash = this.entries[index]!.entryHash;

    for (const step of proof) {
      const combined =
        step.position === "left"
          ? step.hash + currentHash
          : currentHash + step.hash;
      currentHash = crypto
        .createHash("sha256")
        .update(combined)
        .digest("hex");
    }

    const rootHash = this.getRootHash();
    if (!rootHash) return false;

    try {
      return crypto.timingSafeEqual(
        Buffer.from(currentHash, "hex"),
        Buffer.from(rootHash, "hex"),
      );
    } catch {
      return false;
    }
  }

  verifyChain(): { valid: boolean; error?: string } {
    if (this.entries.length === 0) return { valid: true };

    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i]!;
      if (i > 0 && entry.previousHash) {
        const prevEntry = this.entries[i - 1]!;
        if (entry.previousHash !== prevEntry.entryHash) {
          return {
            valid: false,
            error: `previousHash mismatch at entry ${entry.entryId}: expected ${prevEntry.entryHash}, got ${entry.previousHash}`,
          };
        }
      }
    }

    return { valid: true };
  }

  getEntries(): AuditEntry[] {
    return this.entries.slice();
  }

  getEntriesForAgent(did: string): AuditEntry[] {
    return this.entries.filter((e) => e.agentDid === did);
  }

  getEntriesByType(eventType: string): AuditEntry[] {
    return this.entries.filter((e) => e.eventType === eventType);
  }
}
