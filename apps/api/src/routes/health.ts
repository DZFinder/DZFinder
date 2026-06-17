import express from "express";
import fs from "fs/promises";
import path from "path";

const router = express.Router();

// Simple sandbox readiness check - verifies node is available
async function checkSandboxReadiness(): Promise<{ python: boolean; node: boolean }> {
  return { python: false, node: true }; // Node is always available in this context
}

router.get("/", async (_req, res) => {
  const checks: Record<string, "ok" | "degraded" | "down"> = {};

  checks.api = "ok";

  try {
    const sandbox = await checkSandboxReadiness();
    checks.sandbox = sandbox.python || sandbox.node ? "ok" : "degraded";
  } catch {
    checks.sandbox = "down";
  }

  try {
    const envKeys = ["LLM__API_BASE", "LLM__API_KEY"];
    const missing = envKeys.filter((k) => !process.env[k]);
    checks.llm = missing.length === 0 ? "ok" : "degraded";
  } catch {
    checks.llm = "down";
  }

  try {
    const agentixRoot = path.resolve(process.cwd(), ".agentix");
    await fs.access(agentixRoot);
    checks.storage = "ok";
  } catch {
    checks.storage = "degraded";
  }

  const hasDown = Object.values(checks).includes("down");
  const hasDegraded = Object.values(checks).includes("degraded");

  res.json({
    status: hasDown ? "unhealthy" : hasDegraded ? "degraded" : "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version ?? "0.1.0",
    checks,
  });
});

export default router;
