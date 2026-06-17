import type { RingLevel, RingAssignment, RingElevationRequest } from "./types.ts";
import { DEFAULT_RING } from "./types.ts";

const TRUST_TIER_RING_MAP: Record<string, RingLevel> = {
  verified_partner: 0,
  trusted: 1,
  standard: 2,
  probationary: 3,
  untrusted: 3,
};

export class RingManager {
  private readonly _assignments = new Map<string, RingAssignment>();
  private readonly _elevations = new Map<string, { elevation: RingAssignment; expiresAt: number }>();
  private _timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this._timer = setInterval(() => this._expireElevations(), 30_000);
    if (this._timer?.unref) this._timer.unref();
  }

  assignRing(agentDid: string, ring: RingLevel, reason: string, expiresAt?: string): RingAssignment {
    const assignment: RingAssignment = {
      agentDid,
      ring,
      assignedAt: new Date().toISOString(),
      expiresAt,
      reason,
    };
    this._assignments.set(agentDid, assignment);
    return assignment;
  }

  assignFromTrustTier(agentDid: string, trustTier: string): RingAssignment {
    const ring = TRUST_TIER_RING_MAP[trustTier] ?? DEFAULT_RING;
    return this.assignRing(agentDid, ring, `Auto-assigned from trust tier: ${trustTier}`);
  }

  elevate(request: RingElevationRequest): RingAssignment | null {
    if (request.toRing >= request.fromRing) return null;
    if (!request.duration || request.duration <= 0) return null;

    const expiresAt = Date.now() + request.duration;
    const assignment: RingAssignment = {
      agentDid: request.agentDid,
      ring: request.toRing,
      assignedAt: new Date().toISOString(),
      expiresAt: new Date(expiresAt).toISOString(),
      reason: `Elevated: ${request.reason}${request.approvedBy ? ` (approved by ${request.approvedBy})` : ""}`,
    };

    this._elevations.set(request.agentDid, { elevation: assignment, expiresAt });
    this._assignments.set(request.agentDid, assignment);
    return assignment;
  }

  demote(agentDid: string, reason: string): RingAssignment | null {
    const current = this._assignments.get(agentDid);
    if (!current) return null;

    const currentRing = current.ring;
    if (currentRing >= 3) return null;

    const newRing = (currentRing + 1) as RingLevel;
    this._elevations.delete(agentDid);
    return this.assignRing(agentDid, newRing, `Demoted: ${reason}`);
  }

  getAssignment(agentDid: string): RingAssignment | null {
    return this._assignments.get(agentDid) ?? null;
  }

  getRingLevel(agentDid: string): RingLevel {
    const assignment = this._assignments.get(agentDid);
    return assignment?.ring ?? DEFAULT_RING;
  }

  destroy(): void {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  private _expireElevations(): void {
    const now = Date.now();
    for (const [agentDid, entry] of this._elevations) {
      if (now >= entry.expiresAt) {
        this._elevations.delete(agentDid);
        const prevRing = (entry.elevation.ring + 1) as RingLevel;
        this.assignRing(agentDid, prevRing, "Elevation expired, reverted");
      }
    }
  }
}
