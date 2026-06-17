/**
 * Backend health-check utility.
 *
 * Provides a single `checkBackendHealth()` function that pings the API
 * server's `/health` endpoint and returns a simple status object.
 * Used by SidePanel to display connection state and disable input
 * when the backend is unreachable.
 */

export function getApiBaseUrl(): string {
  const env = (import.meta as any).env ?? {};
  return (env.VITE_API_BASE_URL as string) || "http://localhost:3001";
}

export const API_BASE_URL = getApiBaseUrl();

export interface BackendHealthResult {
  /** Whether the backend responded successfully */
  ok: boolean;
  /** Round-trip latency in ms (undefined when unreachable) */
  latencyMs?: number;
  /** Human-readable status text */
  reason: string;
}

/**
 * Fire a quick GET to `/health` and report whether the backend is alive.
 * The request has a short timeout so it doesn't block the UI.
 */
export async function checkBackendHealth(
  timeoutMs = 3000,
): Promise<BackendHealthResult> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  const start = performance.now();

  try {
    const res = await fetch(`${API_BASE_URL}/health`, { signal: ac.signal });
    clearTimeout(timer);
    const latencyMs = Math.round(performance.now() - start);

    if (res.ok) {
      return { ok: true, latencyMs, reason: "Backend is running" };
    }
    return { ok: false, latencyMs, reason: `Backend returned HTTP ${res.status}` };
  } catch (err: any) {
    clearTimeout(timer);
    if (err.name === "AbortError") {
      return { ok: false, reason: "Backend health check timed out" };
    }
    return { ok: false, reason: "Backend is not reachable" };
  }
}

export interface SandboxStatusResult {
  available: boolean;
  runtimes: {
    python: boolean;
    node: boolean;
    tsx: boolean;
    bash: boolean;
  };
}

export async function checkSandboxStatus(
  timeoutMs = 3000,
): Promise<SandboxStatusResult | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE_URL}/api/sandbox/status`, { signal: ac.signal });
    clearTimeout(timer);
    if (res.ok) {
      return await res.json() as SandboxStatusResult;
    }
    return null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}
