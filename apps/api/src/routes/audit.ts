import express from "express";

const router = express.Router();

let _harness: { getOrchestrator(): Promise<any> } | null = null;

export function setAuditHarness(harness: { getOrchestrator(): Promise<any> }): void {
  _harness = harness;
}

router.get("/entries", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Audit harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const auditLog = orchestrator.auditLog;
    if (!auditLog) {
      res.status(503).json({ error: "AuditLog not available" });
      return;
    }

    const filters: Record<string, string | undefined> = {
      agentDid: req.query.agentDid as string | undefined,
      eventType: req.query.eventType as string | undefined,
      since: req.query.since as string | undefined,
      until: req.query.until as string | undefined,
    };

    const entries = auditLog.query(filters);
    res.json({ entries, count: entries.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to query audit entries" });
  }
});

router.get("/verify", async (_req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Audit harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const auditLog = orchestrator.auditLog;
    if (!auditLog) {
      res.status(503).json({ error: "AuditLog not available" });
      return;
    }

    const result = auditLog.verify();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to verify audit chain" });
  }
});

router.get("/proof/:entryId", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Audit harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const auditLog = orchestrator.auditLog;
    if (!auditLog) {
      res.status(503).json({ error: "AuditLog not available" });
      return;
    }

    const proof = auditLog.getProof(req.params.entryId);
    if (!proof) {
      res.status(404).json({ error: "Entry not found" });
      return;
    }
    res.json({ entryId: req.params.entryId, proof });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to get proof" });
  }
});

export default router;
