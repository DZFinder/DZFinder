// `fetch-client.ts` - New thin client utility for your extension to talk to the backend
import type { SWMessage, UIMessage, ModelConfig } from "@agentix/inference";

const BACKEND_URL = "http://localhost:8000";

// --- State ---
let currentModelConfig: ModelConfig | null = null;

// --- Helper: Send message to side panel ---
function sendToSidePanel(data: UIMessage) {
  try {
    const result = chrome.runtime.sendMessage(data) as Promise<unknown> | undefined;
    result?.catch?.(() => {});
  } catch {}
}

/**
 * Replaces your existing local Transformers.js/Inference logic 
 * by forwarding the request directly to our FastAPI Server.
 */
export async function handleInferenceRequest(message: SWMessage) {
  if (message.type === "generate") {
    sendToSidePanel({ type: "status", status: "thinking", config: currentModelConfig });

    try {
      // 1. Forward the data to your FastAPI Thin-Client backend
      const response = await fetch(`${BACKEND_URL}/api/v1/inference`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: message.prompt }],
          modelConfig: currentModelConfig,
          genConfig: message.config || {}
        })
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const data = await response.json();
      
      // 2. Transmit the server's reply back to the extension UI
      sendToSidePanel({
        type: "generate:update",
        chunk: data.response.content,
        requestId: "central-api-" + Date.now(),
        isLast: true
      });
      
    } catch (err: unknown) {
      console.error("Backend generated error:", err);
      sendToSidePanel({
        type: "generate:error",
        error: err instanceof Error ? err.message : String(err)
      });
    } finally {
      sendToSidePanel({ type: "status", status: "idle", config: currentModelConfig });
    }
  }
}
