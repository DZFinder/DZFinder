import express from 'express';
import { ProxyProvider } from "@agentix/inference";
import { 
  Orchestrator, 
  ProjectionAgent,
  createBrowserBridge,
  handleBrowserResult,
  type BrowserRequest,
  type BrowserResult,
} from "@agentix/orchestrator";

const router = express.Router();

// Store SSE response objects by sessionId for browser bridge
const activeSessions = new Map<string, express.Response>();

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
  await providerInstance.load({
    modelId: process.env.LLM__MODEL || "claude-opus-4-5",
    backend: "proxy",
    dtype: "cloud",
  }).catch(e => console.warn("Provider load warning:", e));

  orchestratorInstance = new Orchestrator(providerInstance);
  // register our projection agent globally in the new orchestrator context
  orchestratorInstance.registerAgent(new ProjectionAgent(providerInstance));
  
  return orchestratorInstance;
}

/**
 * Main execute endpoint with Browser Bridge support
 * Enables TRUE agentic loops for ALL browser operations (fs, page, audio, clipboard)
 */
router.post('/execute', async (req, res) => {
  try {
    const { 
      messages, 
      sessionId = `session-${Date.now()}`,
      grantedFolders,
      pageContextEnabled,
    } = req.body;
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    const orchestrator = await getOrchestrator();

    // Configure SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Session-Id', sessionId);
    res.flushHeaders();

    // Store session for browser result handling
    activeSessions.set(sessionId, res);

    // Create browser bridge - emits requests via SSE stream
    const browserBridge = createBrowserBridge((request: BrowserRequest) => {
      console.log(`[BrowserBridge] Request: ${request.capability}.${request.method}`);
      res.write(`data: ${JSON.stringify({ browser_request: request })}\n\n`);
    });

    // Map frontend messages to Orchestrator format
    const mappedMessages = messages.map((m: any, i: number) => ({
      id: `msg-${Date.now()}-${i}`,
      role: m.role,
      content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      timestamp: Date.now() + i
    }));

    // Inject browser capabilities context if any are granted
    const capabilitiesContext = buildCapabilitiesContext({ grantedFolders, pageContextEnabled });
    if (capabilitiesContext) {
      mappedMessages.splice(1, 0, {
        id: `browser-capabilities-${Date.now()}`,
        role: 'system',
        content: capabilitiesContext,
        timestamp: Date.now()
      });
    }

    // Cleanup on disconnect
    req.on('close', () => activeSessions.delete(sessionId));

    const stream = await orchestrator.orchestrate({
      messages: mappedMessages,
      config: { 
        max_new_tokens: 4096, 
        temperature: 0.7,
        top_p: 0.9,
        top_k: 40,
        repetition_penalty: 1.1,
        do_sample: true,
      },
    });

    for await (const token of stream) {
      if (token.text) {
        // Send as a chunk in SSE format
        res.write(`data: ${JSON.stringify({ text: token.text })}\n\n`);
      }
    }
    
    res.write('data: [DONE]\n\n');
    res.end();
    activeSessions.delete(sessionId);

  } catch (error: any) {
    console.error("Orchestrator route error:", error);
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

/**
 * Receive browser operation results - completes the agentic loop
 */
router.post('/browser-result', async (req, res) => {
  try {
    const { sessionId, result } = req.body as { sessionId: string; result: BrowserResult };
    
    if (!sessionId || !result || !result.id) {
      return res.status(400).json({ error: 'sessionId and result with id are required' });
    }

    console.log(`[BrowserBridge] Result: ${result.id}, success: ${result.success}`);
    
    const handled = handleBrowserResult(result);
    
    if (handled) {
      res.json({ ok: true });
    } else {
      res.status(404).json({ error: 'No pending request found for this result' });
    }
  } catch (error: any) {
    console.error("Browser result error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Build context message describing available browser capabilities
 */
function buildCapabilitiesContext(capabilities: {
  grantedFolders?: Array<{ id: string; name: string }>;
  pageContextEnabled?: boolean;
}): string | null {
  const sections: string[] = [];

  if (capabilities.grantedFolders?.length) {
    const folderList = capabilities.grantedFolders
      .map(f => `  - "${f.name}" (id: ${f.id})`)
      .join('\n');
    
    sections.push(
`## FILESYSTEM ACCESS GRANTED

The user has granted access to ${capabilities.grantedFolders.length} local folder(s):
${folderList}

To interact with these folders, use fs-action code blocks. Output ONLY the code block - the system will execute it and show results.

### List directory contents:
\`\`\`fs-action
{"type": "list", "directoryId": "FOLDER_ID_HERE", "path": ""}
\`\`\`

### Read a file:
\`\`\`fs-action
{"type": "read", "directoryId": "FOLDER_ID_HERE", "path": "filename.ext"}
\`\`\`

### Search files by pattern:
\`\`\`fs-action
{"type": "search", "directoryId": "FOLDER_ID_HERE", "pattern": "*.py"}
\`\`\`

### Write a file:
\`\`\`fs-action
{"type": "write", "directoryId": "FOLDER_ID_HERE", "path": "output.txt", "content": "file content here"}
\`\`\`

IMPORTANT: Always use the directoryId from above when working with these folders. Do NOT use spawn_subagent for local file operations - use fs-action instead.`
    );
  }

  if (capabilities.pageContextEnabled) {
    sections.push(
`## PAGE INTERACTION

Page context enabled. Browser bridge page operations:
- browserBridge.page.getContent() - Get page text, title, URL
- browserBridge.page.snapshot() - DOM snapshot with elements
- browserBridge.page.click(selector) - Click element
- browserBridge.page.type(selector, text) - Type into input
- browserBridge.page.executeActions(actions[]) - Multiple actions`
    );
  }

  sections.push(
`## ALWAYS AVAILABLE

- browserBridge.clipboard.readText() - Read clipboard
- browserBridge.clipboard.writeText(text) - Write clipboard
- browserBridge.audio.startRecording() - Start recording
- browserBridge.audio.stopRecording() - Stop and get audio`
  );

  return sections.length > 0 ? sections.join('\n\n') : null;
}

export default router;