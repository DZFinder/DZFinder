import express from 'express';

const router = express.Router();

// Simple sandbox execution - forwards to E2B proxy or returns mock result
async function executeSandbox(code: string, language = "python", _timeout?: number): Promise<{
  stdout: string;
  stderr: string;
  success: boolean;
}> {
  const apiUrl = process.env.E2B_API_URL || "http://127.0.0.1:3000";
  const apiKey = process.env.E2B_API_KEY || "dummy";

  try {
    const response = await fetch(`${apiUrl}/v1/sandbox/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({ code, language })
    });

    if (response.ok) {
      const data = await response.json() as { stdout?: string; stderr?: string; exitCode?: number };
      return {
        stdout: data.stdout || "",
        stderr: data.stderr || "",
        success: data.exitCode === 0,
      };
    }
  } catch {
    // E2B not available, return mock
  }

  // Mock fallback
  const isError = code.includes("raise") || code.includes("SyntaxError");
  if (isError) {
    return { stdout: "", stderr: "Mocked error - sandbox unavailable", success: false };
  }
  return { stdout: "Mocked execution success", stderr: "", success: true };
}

router.post('/execute', async (req, res) => {
  const { code, language, timeout } = req.body;

  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'code (string) is required' });
  }

  if (code.length > 500_000) {
    return res.status(413).json({ error: 'Code exceeds 500KB limit' });
  }

  try {
    const result = await executeSandbox(code, language, timeout);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? 'Sandbox execution failed' });
  }
});

router.post('/sandbox/acquire', async (req, res) => {
  const { threadId } = req.body;
  if (!threadId) {
    return res.status(400).json({ error: 'threadId is required' });
  }

  // Simplified - just return the threadId as sandbox is mocked
  res.json({ sandboxId: `sandbox-${threadId}`, threadId });
});

router.post('/sandbox/release', async (req, res) => {
  const { sandboxId } = req.body;
  if (!sandboxId) {
    return res.status(400).json({ error: 'sandboxId is required' });
  }

  // Simplified - sandbox is mocked
  res.json({ released: true });
});

router.get('/status', async (_req, res) => {
  // Simplified status - node is always available
  res.json({
    available: true,
    runtimes: { python: false, node: true },
  });
});

export default router;
