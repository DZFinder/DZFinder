/**
 * API client with automatic CSRF token handling.
 *
 * On the first GET request the server sets a `csrf_token` cookie.
 * Subsequent mutating requests (POST/PUT/DELETE) automatically
 * include the matching `X-CSRF-Token` header.
 */

const CSRF_COOKIE = "csrf_token";
const CSRF_HEADER = "X-CSRF-Token";

function getBaseUrl(): string {
  const env = (import.meta as any).env ?? {};
  return (env.VITE_API_BASE_URL as string) || "http://localhost:3001";
}

function getCsrfToken(): string | null {
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${CSRF_COOKIE}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; ok: boolean; status: number }> {
  const baseUrl = getBaseUrl();
  const isMutating =
    init.method && !["GET", "HEAD", "OPTIONS"].includes(init.method);

  const headers = new Headers(init.headers);
  headers.set("Content-Type", headers.get("Content-Type") ?? "application/json");

  if (isMutating) {
    const token = getCsrfToken();
    if (token) {
      headers.set(CSRF_HEADER, token);
    }
  }

  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body}`);
  }

  const data = (await res.json()) as T;
  return { data, ok: true, status: res.status };
}

export async function apiStream(
  path: string,
  init: RequestInit = {},
): Promise<ReadableStream<Uint8Array>> {
  const baseUrl = getBaseUrl();
  const isMutating =
    init.method && !["GET", "HEAD", "OPTIONS"].includes(init.method);

  const headers = new Headers(init.headers);
  headers.set("Content-Type", headers.get("Content-Type") ?? "application/json");

  if (isMutating) {
    const token = getCsrfToken();
    if (token) {
      headers.set(CSRF_HEADER, token);
    }
  }

  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body}`);
  }

  return res.body!;
}
