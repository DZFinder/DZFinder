/**
 * fetch-client.ts - Thin client utility for extension to talk to backend
 * 
 * NOTE: This file is currently UNUSED (dead code). It was an experimental
 * approach that was superseded by streamCompletion.ts and the Agent API.
 * Kept for reference but not actively maintained.
 */
import type { ModelConfig, UIMessage } from "@agentix/inference";

const BACKEND_URL = "http://localhost:8000";

// --- State ---
let currentModelConfig: ModelConfig | null = null;

// Custom message types for this experimental client (not standard UIMessage types)
interface FetchClientMessage {
  type: string;
  prompt?: string;
  config?: Record<string, unknown>;
}

// --- Helper: Send message to side panel ---
function sendToSidePanel(data: UIMessage | Record<string, unknown>) {
  try {
    const result = chrome.runtime.sendMessage(data) as Promise<unknown> | undefined;
    result?.catch?.(() => {});
  } catch {}
}

/**
 * EXPERIMENTAL: Forward inference request to FastAPI backend.
 * This function is NOT currently used in the application.
 */
export async function handleInferenceRequest(message: FetchClientMessage) {
  if (message.type === "generate") {
    sendToSidePanel({ type: "STATUS", status: "thinking", data: { config: currentModelConfig } });

    try {
      // 1. Forward the data to FastAPI backend
      const response = await fetch(`${BACKEND_URL}/api/v1/inference`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: message.prompt ?? "" }],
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
        type: "TOKEN",
        text: data.response?.content ?? "",
        requestId: "central-api-" + Date.now(),
      });
      
    } catch (err: unknown) {
      console.error("Backend generated error:", err);
      sendToSidePanel({
        type: "MODEL_ERROR",
        error: err instanceof Error ? err.message : String(err)
      });
    } finally {
      sendToSidePanel({ type: "STATUS", status: "idle", data: { config: currentModelConfig } });
    }
  }
}
