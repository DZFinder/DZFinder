/**
 * Direct SSE streaming from the proxy — runs entirely in the side panel renderer,
 * bypassing the background service worker. This avoids Chrome IPC batching that
 * causes all tokens to arrive at once when going through sendMessage/port.
 */

import { executeBrowserRequest, postBrowserResult } from "../browser-bridge";
import type { BrowserRequest } from "../browser-bridge";

export interface StreamMessage {
  role: "system" | "user" | "assistant";
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
}

export interface StreamCallbacks {
  onToken: (text: string) => void;
  onDone: (inputTokens: number, outputTokens: number, elapsedMs: number) => void;
  onError: (error: Error) => void;
}

export interface BrowserCapabilities {
  grantedFolders?: Array<{ id: string; name: string }>;
  pageContextEnabled?: boolean;
}

export async function streamAgentCompletion(
  messages: StreamMessage[],
  modelId: string, // Ignored by orchestrator, purely for signature parity
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
  capabilities?: BrowserCapabilities,
): Promise<void> {
  const baseUrl = "http://localhost:3001/api/agent";
  const sessionId = "ui-session-" + Date.now();
  const startMs = performance.now();

  try {
    const res = await fetch(`${baseUrl}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        messages, 
        sessionId,
        grantedFolders: capabilities?.grantedFolders,
        pageContextEnabled: capabilities?.pageContextEnabled,
      }),
      signal,
    });

    if (!res.ok) {
      callbacks.onError(new Error(`API error ${res.status}: ${await res.text()}`));
      return;
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let outputTokens = 0;
    const inputTokens = Math.floor(JSON.stringify(messages).length / 4); // rough estimate

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (let line of lines) {
        line = line.trim();
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6);
        if (data === "[DONE]") {
          callbacks.onDone(inputTokens, outputTokens, performance.now() - startMs);
          return;
        }
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) {
            callbacks.onError(new Error(parsed.error));
            return;
          }
          
          // Handle browser_request - execute locally and POST result back
          if (parsed.browser_request) {
            const request = parsed.browser_request as BrowserRequest;
            console.log("[StreamCompletion] Browser request received:", request.capability, request.method);
            
            // Execute the browser operation
            const result = await executeBrowserRequest(request);
            
            // POST result back to backend
            await postBrowserResult(baseUrl, sessionId, result);
            
            console.log("[StreamCompletion] Browser result sent:", result.success);
            continue; // Don't emit as token
          }
          
          if (parsed.text) {
            outputTokens++;
            callbacks.onToken(parsed.text);
          }
        } catch (e) {
          console.warn("Parse error on SSE data", data, e);
        }
      }
    }
    // Handle any remaining buffer
    if (buffer.trim().startsWith("data: [DONE]")) {
      callbacks.onDone(inputTokens, outputTokens, performance.now() - startMs);
    }
  } catch (err: any) {
    if (err.name !== "AbortError") {
      callbacks.onError(err);
    }
  }
}

export async function streamCompletion(
  messages: StreamMessage[],
  modelId: string,
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const env = (import.meta as any).env ?? {};
  let baseUrl: string = (env.VITE_LLM__API_BASE as string) || "";
  const apiKey: string = (env.VITE_LLM__API_KEY as string) || "";
  const model: string = modelId || (env.VITE_LLM__MODEL as string) || "gpt-4";
  const maxTokens: number = parseInt((env.VITE_LLM__MAX_TOKENS as string) || "2048", 10);
  const temperature: number = parseFloat((env.VITE_LLM__TEMPERATURE as string) || "0.7");

  if (!baseUrl) {
    callbacks.onError(new Error("VITE_LLM__API_BASE is not configured in .env"));
    return;
  }

  // Normalise: ensure URL ends with /v1
  baseUrl = baseUrl.replace(/\/+$/, "");
  if (!baseUrl.endsWith("/v1")) baseUrl += "/v1";

  const startMs = performance.now();

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        max_tokens: maxTokens,
        temperature,
      }),
      signal,
    });

    if (!res.ok) {
      let errMsg = `API error ${res.status}`;
      try {
        const errData = await res.json();
        if (errData?.error?.message) errMsg += `: ${errData.error.message}`;
      } catch { /* ignore */ }
      callbacks.onError(new Error(errMsg));
      return;
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let outputTokens = 0;
    let inputTokens = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (let line of lines) {
        line = line.trim();
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6);
        if (data === "[DONE]") {
          callbacks.onDone(inputTokens, outputTokens, performance.now() - startMs);
          return;
        }
        try {
          const parsed = JSON.parse(data);
          // Capture usage if sent inline (some proxies include it in the last chunk)
          if (parsed.usage) {
            inputTokens = parsed.usage.prompt_tokens ?? inputTokens;
            outputTokens = parsed.usage.completion_tokens ?? outputTokens;
          }
          const text: string = parsed.choices?.[0]?.delta?.content ?? "";
          if (text) {
            outputTokens++;
            callbacks.onToken(text);
          }
        } catch {
          // ignore unparseable SSE lines
        }
      }
    }

    callbacks.onDone(inputTokens, outputTokens, performance.now() - startMs);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") return;
    callbacks.onError(err instanceof Error ? err : new Error(String(err)));
  }
}
