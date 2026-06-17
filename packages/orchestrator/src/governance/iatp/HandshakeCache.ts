import type { HandshakeResult } from "./types.ts";

interface CacheEntry {
  result: HandshakeResult;
  expiresAt: number;
}

export class HandshakeCache {
  private readonly _cache = new Map<string, CacheEntry>();
  private readonly _ttlMs: number;

  constructor(ttlSeconds = 900) {
    this._ttlMs = ttlSeconds * 1000;
  }

  get(peerDid: string, requireFreshness = false): HandshakeResult | null {
    if (requireFreshness) return null;
    const entry = this._cache.get(peerDid);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this._cache.delete(peerDid);
      return null;
    }
    return entry.result;
  }

  set(peerDid: string, result: HandshakeResult): void {
    this._cache.set(peerDid, {
      result,
      expiresAt: Date.now() + this._ttlMs,
    });
  }

  invalidate(peerDid: string): void {
    this._cache.delete(peerDid);
  }

  clear(): void {
    this._cache.clear();
  }
}
