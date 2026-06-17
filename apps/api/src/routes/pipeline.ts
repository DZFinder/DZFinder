import express from "express";
import type { Request, Response } from "express";
import type { PipelineDaemon, PipelineEvent } from "@agentix/orchestrator";

const router = express.Router();

let _daemon: PipelineDaemon | null = null;

export function setPipelineDaemon(daemon: PipelineDaemon): void {
  _daemon = daemon;
}

function requireDaemon(_req: Request, res: Response): PipelineDaemon | null {
  if (!_daemon) {
    res.status(503).json({ error: "Pipeline daemon not initialized" });
    return null;
  }
  return _daemon;
}

router.post("/init", async (req, res) => {
  try {
    const daemon = requireDaemon(req, res);
    if (!daemon) return;

    const { repoDir } = req.body;
    if (!repoDir) {
      res.status(400).json({ error: "repoDir is required" });
      return;
    }

    const { GitProxy } = await import("@agentix/orchestrator");
    const proxy = new GitProxy();
    const result = await proxy.init(repoDir);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to initialize gate" });
  }
});

router.post("/push", async (req, res) => {
  try {
    const daemon = requireDaemon(req, res);
    if (!daemon) return;

    const { branch, oldSha, newSha, repoId, sourceDir, baseBranch, userIntent } = req.body;
    if (!branch || !newSha) {
      res.status(400).json({ error: "branch and newSha are required" });
      return;
    }

    const runId = await daemon.startRun({
      repoId: repoId ?? "default",
      branch,
      baseBranch: baseBranch ?? "main",
      headSha: newSha,
      sourceDir: sourceDir ?? process.cwd(),
      userIntent,
    });

    res.json({ runId, status: "started" });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to start pipeline run" });
  }
});

router.get("/runs", async (_req, res) => {
  try {
    const daemon = requireDaemon(_req, res);
    if (!daemon) return;

    const activeRuns = daemon.runManager.getActiveRuns();
    const dbRuns = daemon.stateStore.getActiveRuns();

    res.json({
      active: activeRuns,
      recent: dbRuns,
      count: activeRuns.length + dbRuns.length,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to list runs" });
  }
});

router.get("/runs/:id", async (req, res) => {
  try {
    const daemon = requireDaemon(req, res);
    if (!daemon) return;

    const runId = req.params.id;
    const run = daemon.stateStore.getRun(runId);
    if (!run) {
      res.status(404).json({ error: `Run ${runId} not found` });
      return;
    }

    const stepResults = daemon.stateStore.getStepResults(runId);
    const executor = daemon.runManager.getExecutor(runId);
    const waitingStep = executor?.getWaitingStep() ?? null;

    res.json({
      ...run,
      stepResults,
      waitingStep,
      isActive: !!executor,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to get run" });
  }
});

router.post("/runs/:id/respond", async (req, res) => {
  try {
    const daemon = requireDaemon(req, res);
    if (!daemon) return;

    const runId = req.params.id;
    const { action, findingIds, instructions, addedFindings } = req.body;

    if (!action || !["approve", "fix", "skip", "abort"].includes(action)) {
      res.status(400).json({ error: "action must be one of: approve, fix, skip, abort" });
      return;
    }

    daemon.respondToRun(runId, {
      action,
      findingIds: findingIds ?? [],
      instructions: instructions ?? {},
      addedFindings: addedFindings ?? [],
    });

    res.json({ runId, action, acknowledged: true });
  } catch (err: any) {
    res.status(err.message?.includes("not waiting") ? 409 : 500).json({
      error: err.message ?? "Failed to respond to run",
    });
  }
});

router.get("/runs/:id/events", async (req, res) => {
  const daemon = requireDaemon(req, res);
  if (!daemon) return;

  const runId = req.params.id;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const unsubscribe = daemon.runManager.subscribe(runId, (event: PipelineEvent) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  });

  const keepAlive = setInterval(() => {
    res.write(": keepalive\n\n");
  }, 15_000);

  req.on("close", () => {
    unsubscribe();
    clearInterval(keepAlive);
  });
});

router.post("/runs/:id/rerun", async (req, res) => {
  try {
    const daemon = requireDaemon(req, res);
    if (!daemon) return;

    const runId = req.params.id;
    const existingRun = daemon.stateStore.getRun(runId);
    if (!existingRun) {
      res.status(404).json({ error: `Run ${runId} not found` });
      return;
    }

    const newRunId = await daemon.startRun({
      repoId: existingRun.repo_id,
      branch: existingRun.branch,
      baseBranch: "main",
      headSha: existingRun.head_sha,
      sourceDir: process.cwd(),
      userIntent: existingRun.intent_summary ?? undefined,
    });

    res.json({ originalRunId: runId, newRunId, status: "started" });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to rerun pipeline" });
  }
});

router.delete("/runs/:id", async (req, res) => {
  try {
    const daemon = requireDaemon(req, res);
    if (!daemon) return;

    const runId = req.params.id;
    const cancelled = daemon.cancelRun(runId);

    if (cancelled) {
      daemon.stateStore.updateRunStatus(runId, "cancelled");
      res.json({ runId, cancelled: true });
    } else {
      res.status(404).json({ error: `No active run ${runId} to cancel` });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to cancel run" });
  }
});

export default router;
