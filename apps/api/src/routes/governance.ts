import express from "express";
import * as fs from "fs";
import * as path from "path";

const router = express.Router();

let _harness: { getOrchestrator(): Promise<any> } | null = null;

export function setGovernanceHarness(harness: { getOrchestrator(): Promise<any> }): void {
  _harness = harness;
}

router.get("/policies", async (_req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const evaluator = orchestrator.policyEvaluator;
    if (!evaluator) {
      res.status(503).json({ error: "PolicyEvaluator not available" });
      return;
    }

    const policiesDir = path.resolve(process.cwd(), "policies");
    const policies: string[] = [];
    try {
      const entries = fs.readdirSync(policiesDir);
      for (const entry of entries) {
        const ext = path.extname(entry).toLowerCase();
        if (ext === ".yaml" || ext === ".yml" || ext === ".json") {
          policies.push(entry);
        }
      }
    } catch {}

    res.json({ policies, count: policies.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to list policies" });
  }
});

router.post("/policies", async (req, res) => {
  try {
    const { filename, content } = req.body;
    if (!filename || !content) {
      res.status(400).json({ error: "filename and content are required" });
      return;
    }

    const policiesDir = path.resolve(process.cwd(), "policies");
    fs.mkdirSync(policiesDir, { recursive: true });

    const safeName = path.basename(filename);
    const filePath = path.join(policiesDir, safeName);
    fs.writeFileSync(filePath, content, "utf-8");

    res.json({ message: `Policy ${safeName} saved`, path: filePath });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to upload policy" });
  }
});

router.post("/evaluate", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const evaluator = orchestrator.policyEvaluator;
    if (!evaluator) {
      res.status(503).json({ error: "PolicyEvaluator not available" });
      return;
    }

    const context = req.body;
    if (!context || !context.agentId) {
      res.status(400).json({ error: "agentId is required in evaluation context" });
      return;
    }

    const decision = evaluator.evaluate(context);
    res.json(decision);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to evaluate policy" });
  }
});

router.get("/trust/:agentDid", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const scorer = orchestrator.trustScorer;
    if (!scorer) {
      res.status(503).json({ error: "Trust system not available" });
      return;
    }
    const score = scorer.getScore(req.params.agentDid);
    res.json(score);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to get trust score" });
  }
});

router.get("/trust/:agentDid/history", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const scorer = orchestrator.trustScorer;
    if (!scorer) {
      res.status(503).json({ error: "Trust system not available" });
      return;
    }
    const history = scorer.getHistory(req.params.agentDid);
    res.json({ agentDid: req.params.agentDid, history });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to get trust history" });
  }
});

router.post("/trust/:agentDid/signal", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const scorer = orchestrator.trustScorer;
    if (!scorer) {
      res.status(503).json({ error: "Trust system not available" });
      return;
    }
    const signal = req.body;
    if (!signal || !signal.dimension || signal.value === undefined) {
      res.status(400).json({ error: "dimension and value are required in signal" });
      return;
    }
    const score = scorer.recordSignal(req.params.agentDid, {
      dimension: signal.dimension,
      value: signal.value,
      source: signal.source ?? "api",
      weight: signal.weight ?? 1.0,
    });
    res.json(score);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to record trust signal" });
  }
});

router.post("/kill/:agentDid", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const ks = orchestrator.killSwitch;
    if (!ks) {
      res.status(503).json({ error: "Kill switch not available" });
      return;
    }
    const { reason, terminatedBy } = req.body;
    const record = ks.kill(req.params.agentDid, reason ?? "manual", terminatedBy);
    res.json(record);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to kill agent" });
  }
});

router.post("/revive/:agentDid", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const ks = orchestrator.killSwitch;
    if (!ks) {
      res.status(503).json({ error: "Kill switch not available" });
      return;
    }
    const revived = ks.revive(req.params.agentDid);
    res.json({ agentDid: req.params.agentDid, revived });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to revive agent" });
  }
});

router.get("/terminated", async (_req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const ks = orchestrator.killSwitch;
    if (!ks) {
      res.status(503).json({ error: "Kill switch not available" });
      return;
    }
    const terminated = ks.getKilled();
    res.json({ terminated, count: terminated.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to list terminated agents" });
  }
});

// ─── Compliance ───────────────────────────────────────────────────────────────

router.get("/compliance/:framework", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const engine = orchestrator.complianceEngine;
    if (!engine) {
      res.status(503).json({ error: "ComplianceEngine not available" });
      return;
    }
    const controls = engine.getControls(req.params.framework as any);
    res.json({ framework: req.params.framework, controls, count: controls.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to get compliance controls" });
  }
});

router.get("/compliance/:framework/report", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const engine = orchestrator.complianceEngine;
    if (!engine) {
      res.status(503).json({ error: "ComplianceEngine not available" });
      return;
    }
    const { periodStart, periodEnd } = req.query;
    const report = engine.generateReport(
      req.params.framework as any,
      (periodStart as string) ?? new Date(0).toISOString(),
      (periodEnd as string) ?? new Date().toISOString(),
    );
    res.json(report);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to generate compliance report" });
  }
});

router.post("/compliance/:framework/check", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const engine = orchestrator.complianceEngine;
    if (!engine) {
      res.status(503).json({ error: "ComplianceEngine not available" });
      return;
    }
    const evidence = req.body.evidence ?? {};
    const evidenceMap = new Map(Object.entries(evidence));
    const violations = engine.checkCompliance(req.params.framework as any, evidenceMap);
    res.json({ framework: req.params.framework, violations, count: violations.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to check compliance" });
  }
});

// ─── Decision BOM ─────────────────────────────────────────────────────────────

router.get("/decision-bom/:decisionId", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const reconstructor = orchestrator.decisionBOMReconstructor;
    if (!reconstructor) {
      res.status(503).json({ error: "DecisionBOMReconstructor not available" });
      return;
    }
    const { timestamp, agentId } = req.query;
    const bom = await reconstructor.reconstruct(
      req.params.decisionId,
      (timestamp as string) ?? new Date().toISOString(),
      (agentId as string) ?? "",
    );
    res.json(bom);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to reconstruct decision BOM" });
  }
});

router.get("/compliance/:framework", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const engine = orchestrator.complianceEngine;
    if (!engine) {
      res.status(503).json({ error: "ComplianceEngine not available" });
      return;
    }
    const controls = engine.getControls(req.params.framework as any);
    res.json({ framework: req.params.framework, controls, count: controls.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to get compliance controls" });
  }
});

router.get("/compliance/:framework/report", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const engine = orchestrator.complianceEngine;
    if (!engine) {
      res.status(503).json({ error: "ComplianceEngine not available" });
      return;
    }
    const { periodStart, periodEnd } = req.query;
    const report = engine.generateReport(
      req.params.framework as any,
      (periodStart as string) ?? new Date(0).toISOString(),
      (periodEnd as string) ?? new Date().toISOString(),
    );
    res.json(report);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to generate compliance report" });
  }
});

router.post("/compliance/:framework/check", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const engine = orchestrator.complianceEngine;
    if (!engine) {
      res.status(503).json({ error: "ComplianceEngine not available" });
      return;
    }
    const evidence = req.body.evidence ?? [];
    const violations = engine.checkCompliance(req.params.framework as any, evidence);
    res.json({ framework: req.params.framework, violations, count: violations.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to check compliance" });
  }
});

router.get("/decision-bom/:decisionId", async (req, res) => {
  try {
    if (!_harness) {
      res.status(503).json({ error: "Governance harness not initialized" });
      return;
    }
    const orchestrator = await _harness.getOrchestrator();
    const reconstructor = orchestrator.decisionBOMReconstructor;
    if (!reconstructor) {
      res.status(503).json({ error: "DecisionBOMReconstructor not available" });
      return;
    }
    const { timestamp, agentId } = req.query;
    if (!timestamp || !agentId) {
      res.status(400).json({ error: "timestamp and agentId query params are required" });
      return;
    }
    const bom = await reconstructor.reconstruct(
      req.params.decisionId,
      timestamp as string,
      agentId as string,
    );
    res.json(bom);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to reconstruct decision BOM" });
  }
});

export default router;
