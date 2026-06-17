import type { KillReason, TerminationRecord } from "./types.ts";

export class KillSwitch {
  private readonly _killed = new Map<string, TerminationRecord>();
  private readonly _callbacks: Array<(agentDid: string, score: number) => void> = [];

  kill(
    agentDid: string,
    reason: KillReason,
    terminatedBy?: string,
    activeTasks: string[] = [],
    finalTrustScore = 0,
  ): TerminationRecord {
    const record: TerminationRecord = {
      agentDid,
      reason,
      terminatedAt: new Date().toISOString(),
      terminatedBy: terminatedBy ?? null,
      activeTasks,
      finalTrustScore,
    };
    this._killed.set(agentDid, record);
    return record;
  }

  isKilled(agentDid: string): boolean {
    return this._killed.has(agentDid);
  }

  revive(agentDid: string): boolean {
    return this._killed.delete(agentDid);
  }

  getKilled(): TerminationRecord[] {
    return Array.from(this._killed.values());
  }

  getRecord(agentDid: string): TerminationRecord | undefined {
    return this._killed.get(agentDid);
  }

  registerAutoKillCallback(
    callback: (agentDid: string, score: number) => void,
  ): void {
    this._callbacks.push(callback);
  }

  checkAndAutoKill(
    agentDid: string,
    trustScore: number,
    threshold = 200,
  ): TerminationRecord | null {
    if (this.isKilled(agentDid)) return null;
    if (trustScore < threshold) {
      const record = this.kill(
        agentDid,
        "trust_score_critical",
        undefined,
        [],
        trustScore,
      );
      for (const cb of this._callbacks) {
        cb(agentDid, trustScore);
      }
      return record;
    }
    return null;
  }
}
