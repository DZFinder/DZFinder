import express from 'express';
import { ProxyProvider } from "@agentix/inference";
import { Orchestrator, SimpleRouter, ProjectionAgent } from "@agentix/orchestrator";

const router = express.Router();

// Lazy-load to avoid blocking server boot
let orchestratorInstance: Orchestrator | null = null;
let providerInstance: ProxyProvider | null = null;

async function getOrchestrator() {
  if (orchestratorInstance) return orchestratorInstance;

  const endpoint = process.env.LLM__API_BASE ? `${process.env.LLM__API_BASE}/v1` : "http://coreml-llm-proxy.k8-prod2.ess.volvo.net/v1";
  const apiKey = process.env.LLM__API_KEY || "sk-dummy";
  
  providerInstance = new ProxyProvider({
    id: "api-provider", 
    endpointUrl: endpoint, 
    apiKey: apiKey, 
    modelName: process.env.LLM__MODEL || "claude-opus-4-5"
  });

  // Call load asynchronously, wait if necessary but don't strictly crash if health-check warns
  await providerInstance.load().catch(e => console.warn("Provider load warning:", e));

  orchestratorInstance = new Orchestrator(providerInstance);
  // register our projection agent globally in the new orchestrator context
  orchestratorInstance.registerAgent(new ProjectionAgent(providerInstance));
  
  return orchestratorInstance;
}

// REST Endpoint to talk to the unified orchestrator
router.post('/execute', async (req, res) => {
  try {
    const { messages, sessionId } = req.body;
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    const orchestrator = await getOrchestrator();

    // Configure headers for streaming SSE back to the UI
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // Map frontend messages to Orchestrator format, giving them standard IDs
    const mappedMessages = messages.map((m: any, i: number) => ({
      id: `msg-${Date.now()}-${i}`,
      role: m.role,
      content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      timestamp: Date.now() + i
    }));

    const stream = await orchestrator.orchestrate({
      messages: mappedMessages,
      config: {
        max_new_tokens: 4096,
        temperature: 0.7,
      }
    });

    for await (const token of stream) {
      if (token.text) {
        // Send as a chunk in SSE format
        res.write(`data: ${JSON.stringify({ text: token.text })}\n\n`);
      }
    }
    
    res.write('data: [DONE]\n\n');
    res.end();

  } catch (error: any) {
    console.error("Orchestrator route error:", error);
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

export default router;