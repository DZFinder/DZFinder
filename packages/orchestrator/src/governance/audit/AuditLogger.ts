import type { AuditBackend, AuditEntry } from "./types.ts";
import { MerkleChain } from "./MerkleChain.ts";
import { createAuditEntry } from "./AuditEntry.ts";

export class AuditLogger {
  private backends: AuditBackend[] = [];
  private chain: MerkleChain = new MerkleChain();

  constructor(backends?: AuditBackend[]) {
    if (backends) {
      this.backends = backends;
    }
  }

  addBackend(backend: AuditBackend): void {
    this.backends.push(backend);
  }

  log(
    fields: Omit<AuditEntry, "entryId" | "timestamp" | "entryHash">,
  ): AuditEntry {
    const lastEntry = this.chain.getEntries();
    const previousHash =
      lastEntry.length > 0
        ? lastEntry[lastEntry.length - 1]!.entryHash
        : undefined;

    const entry = createAuditEntry(fields, previousHash);
    this.chain.append(entry);

    for (const backend of this.backends) {
      try {
        backend.write(entry);
      } catch (err) {
        console.error(
          `[AuditLogger] Backend write failed:`,
          err,
        );
      }
    }

    return entry;
  }

  flush(): void {
    for (const backend of this.backends) {
      try {
        backend.flush();
      } catch (err) {
        console.error(`[AuditLogger] Backend flush failed:`, err);
      }
    }
  }

  verifyIntegrity(): { valid: boolean; error?: string } {
    return this.chain.verifyChain();
  }

  getProof(
    entryId: string,
  ): Array<{ hash: string; position: "left" | "right" }> | null {
    return this.chain.getProof(entryId);
  }

  getChain(): MerkleChain {
    return this.chain;
  }
}
