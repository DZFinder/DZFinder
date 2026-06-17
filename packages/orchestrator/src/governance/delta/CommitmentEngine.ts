import type { CommitmentRecord } from "./types.ts";
import type { CryptoDeltaEngine } from "./CryptoDeltaEngine.ts";

export class CommitmentEngine {
  private commitments: Map<string, CommitmentRecord> = new Map();

  commit(
    sessionId: string,
    deltaEngine: CryptoDeltaEngine,
  ): CommitmentRecord {
    const chainRoot = deltaEngine.getChainRoot(sessionId);
    const participantDids = deltaEngine.getParticipantDids(sessionId);
    const deltas = deltaEngine.getDeltas(sessionId);

    const record: CommitmentRecord = {
      sessionId,
      hashChainRoot: chainRoot ?? "0".repeat(64),
      participantDids,
      deltaCount: deltas.length,
      committedAt: new Date().toISOString(),
      committedTo: "local",
    };

    this.commitments.set(sessionId, record);
    return record;
  }

  verify(
    sessionId: string,
    deltaEngine: CryptoDeltaEngine,
  ): boolean {
    const commitment = this.commitments.get(sessionId);
    if (!commitment) return false;

    const currentRoot = deltaEngine.getChainRoot(sessionId);
    if (currentRoot !== commitment.hashChainRoot) return false;

    const chainVerification = deltaEngine.verifyChain(sessionId);
    if (!chainVerification.valid) return false;

    const deltas = deltaEngine.getDeltas(sessionId);
    if (deltas.length !== commitment.deltaCount) return false;

    return true;
  }

  getCommitment(sessionId: string): CommitmentRecord | undefined {
    return this.commitments.get(sessionId);
  }
}
