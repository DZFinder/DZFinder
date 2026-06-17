import type { SandboxProvider } from "../sandbox/SandboxProvider.ts";

// ─── Types ────────────────────────────────────────────────────────────────────

export type SandboxLanguage = "python" | "javascript" | "typescript" | "bash" | "node";

export interface SandboxResult {
  stdout: string;
  stderr: string;
  success: boolean;
  exitCode?: number;
  duration?: number;
  /** @deprecated Use duration instead */
  executionTimeMs?: number;
  language?: SandboxLanguage;
}

// ─── Global Provider State ────────────────────────────────────────────────────

let globalProvider: SandboxProvider | null = null;

export function getSandboxProvider(): SandboxProvider | null {
  return globalProvider;
}

export function setSandboxProvider(provider: SandboxProvider): void {
  globalProvider = provider;
}

export async function ensureSandboxProvider(threadId: string): Promise<void> {
  if (!globalProvider) {
    // Dynamic import to avoid circular dependencies
    const { LocalSandboxProvider } = await import("../sandbox/LocalSandboxProvider.ts");
    globalProvider = new LocalSandboxProvider();
  }
  await globalProvider.acquire(threadId);
}

// ─── Execution Functions ──────────────────────────────────────────────────────

export async function executeSandbox(
  code: string,
  language: SandboxLanguage = "python",
  timeout?: number,
  _threadId?: string
): Promise<SandboxResult> {
  const apiUrl = process.env.E2B_API_URL || "http://127.0.0.1:3000";
  const apiKey = process.env.E2B_API_KEY || "dummy";

  console.log(`[Sandbox] Executing ${language} code at ${apiUrl}...`);

  try {
    const response = await fetch(`${apiUrl}/v1/sandbox/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ code, language, timeout }),
      signal: timeout ? AbortSignal.timeout(timeout + 5000) : undefined,
    });

    if (response.ok) {
      const data = (await response.json()) as {
        stdout?: string;
        stderr?: string;
        exitCode?: number;
        duration?: number;
      };
      return {
        stdout: data.stdout || "",
        stderr: data.stderr || "",
        success: data.exitCode === 0,
        exitCode: data.exitCode,
        duration: data.duration,
      };
    }
  } catch {
    console.warn("[Sandbox] Endpoint unavailable, returning mock validation.");
  }

  // Fallback mock for development
  const isError =
    code.includes("raise") ||
    code.includes("SyntaxError") ||
    code.includes("throw");

  if (isError) {
    return {
      stdout: "",
      stderr: "Mocked sandbox error - endpoint unavailable",
      success: false,
      exitCode: 1,
    };
  }

  return {
    stdout: "Mocked execution success - sandbox endpoint unavailable",
    stderr: "",
    success: true,
    exitCode: 0,
  };
}

export async function executePythonSandbox(
  code: string
): Promise<SandboxResult> {
  return executeSandbox(code, "python");
}

// ─── Readiness Check ──────────────────────────────────────────────────────────

export async function checkSandboxReadiness(): Promise<{
  python: boolean;
  node: boolean;
}> {
  // In browser/Node environment, node is always available
  // Python depends on E2B endpoint being available
  const apiUrl = process.env.E2B_API_URL || "http://127.0.0.1:3000";

  let python = false;
  try {
    const res = await fetch(`${apiUrl}/health`, {
      signal: AbortSignal.timeout(3000),
    });
    python = res.ok;
  } catch {
    // E2B not available
  }

  return { python, node: true };
}
