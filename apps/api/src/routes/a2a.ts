import express from "express";
import { A2AHandler } from "@agentix/a2a";
import type { AgentCard } from "@agentix/a2a";

const router = express.Router();

interface LazyOrchestrator {
  getOrchestrator(): Promise<any>;
}

let _harness: LazyOrchestrator | null = null;

export function setA2AHarness(harness: LazyOrchestrator): void {
  _harness = harness;
}

function getBaseUrl(req: express.Request): string {
  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol;
  const host =
    (req.headers["x-forwarded-host"] as string) ||
    req.headers.host ||
    `localhost:${req.socket.localPort || 3001}`;
  return `${proto}://${host}`;
}

const handlerCache = new Map<string, A2AHandler>();

async function getOrCreateHandler(
  agentId: string,
  baseUrl: string,
): Promise<A2AHandler | null> {
  if (handlerCache.has(agentId)) return handlerCache.get(agentId)!;

  const orchestrator = await _harness!.getOrchestrator();
  const card = orchestrator.getAgentCard(agentId, baseUrl);
  const executor = orchestrator.getA2AExecutor(agentId);
  if (!card || !executor) return null;

  const handler = new A2AHandler(card, executor);
  handlerCache.set(agentId, handler);
  return handler;
}

let _orchHandler: A2AHandler | null = null;

async function getOrchestratorHandler(baseUrl: string): Promise<A2AHandler> {
  if (_orchHandler) return _orchHandler;
  const orchestrator = await _harness!.getOrchestrator();
  const card = orchestrator.getOrchestratorCard(baseUrl);
  const executor = orchestrator.getOrchestratorA2AExecutor();
  _orchHandler = new A2AHandler(card, executor);
  return _orchHandler;
}

async function pipeJsonRpcToExpress(
  handler: A2AHandler,
  req: express.Request,
  res: express.Response,
): Promise<void> {
  const url = `${getBaseUrl(req)}${req.originalUrl}`;
  const webReq = new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req.body),
  });

  const webRes = await handler.handleJsonRpc(webReq);

  const contentType = webRes.headers.get("content-type") || "";
  if (contentType.includes("text/event-stream") && webRes.body) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const reader = webRes.body.getReader();
    const decoder = new TextDecoder();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(decoder.decode(value, { stream: true }));
      }
    } finally {
      res.end();
    }
  } else {
    const body = await webRes.json();
    res.status(webRes.status).json(body);
  }
}

router.get("/:agentId/card", async (req, res) => {
  if (!_harness) return res.status(503).json({ error: "A2A harness not initialized" });
  try {
    const orchestrator = await _harness.getOrchestrator();
    const card = orchestrator.getAgentCard(req.params.agentId, getBaseUrl(req));
    if (!card) return res.status(404).json({ error: `Agent not found: ${req.params.agentId}` });
    res.json(card);
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to get agent card" });
  }
});

router.post("/:agentId", async (req, res) => {
  if (!_harness) return res.status(503).json({ error: "A2A harness not initialized" });
  try {
    const { agentId } = req.params;
    const handler = await getOrCreateHandler(agentId, getBaseUrl(req));
    if (!handler) return res.status(404).json({ error: `Agent not found: ${agentId}` });
    await pipeJsonRpcToExpress(handler, req, res);
  } catch (err: any) {
    if (res.headersSent) {
      res.end();
    } else {
      res.status(500).json({ error: err.message ?? "A2A invocation failed" });
    }
  }
});

router.post("/", async (req, res) => {
  if (!_harness) return res.status(503).json({ error: "A2A harness not initialized" });
  try {
    const handler = await getOrchestratorHandler(getBaseUrl(req));
    await pipeJsonRpcToExpress(handler, req, res);
  } catch (err: any) {
    if (res.headersSent) {
      res.end();
    } else {
      res.status(500).json({ error: err.message ?? "A2A orchestrator invocation failed" });
    }
  }
});

router.get("/", async (_req, res) => {
  if (!_harness) return res.status(503).json({ error: "A2A harness not initialized" });
  try {
    const orchestrator = await _harness.getOrchestrator();
    const capabilities = orchestrator.getAgentCapabilities();
    res.json({ agents: capabilities });
  } catch (err: any) {
    res.status(500).json({ error: err.message ?? "Failed to list agents" });
  }
});

export default router;
