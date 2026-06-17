import type {
  GenerateRequest,
  InferenceProvider,
  ModelBackend,
  ModelConfig,
  ProgressEvent,
  ProviderMetrics,
  Token,
} from "../types";

interface OpenAIMessage {
  role: string;
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
  name?: string;
  tool_calls?: any[];
  tool_call_id?: string;
}

/**
 * Proxy provider — streams from a remote OpenAI-compatible endpoint.
 * Configured via environment variables (PROXY_MODEL_*_URL, PROXY_MODEL_*_KEY).
 */
export class ProxyProvider implements InferenceProvider {
  readonly id: string;
  readonly backend: ModelBackend = "proxy";

  private readonly endpointUrl: string;
  private readonly apiKey: string;
  private readonly modelName: string;
  private _isLoaded = false;
  private loadTimeMs = 0;
  private tps = 0;
  private totalTokens = 0;
  private inputTokens = 0;
  private outputTokens = 0;
  private abortController: AbortController | null = null;

  constructor(options: { id: string; endpointUrl: string; apiKey: string; modelName: string }) {
    this.id = options.id;
    this.endpointUrl = options.endpointUrl;
    this.apiKey = options.apiKey;
    this.modelName = options.modelName;
  }

  isLoaded(): boolean {
    return this._isLoaded;
  }

  async load(_config: ModelConfig, onProgress?: (event: ProgressEvent) => void): Promise<void> {
    // Proxy models don't need local loading.
    // Attempt a lightweight connectivity check but don't block on it — some
    // OpenAI-compatible proxies don't expose /models and may be slow to respond.
    const start = performance.now();
    try {
      const res = await fetch(`${this.endpointUrl}/models`, {
        headers: this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {},
        signal: AbortSignal.timeout(15_000),
      });
      // Accept any HTTP response (even 404/405) as "reachable" — the proxy may
      // not implement /models but will still serve /chat/completions correctly.
      if (res.status >= 500) {
        throw new Error(`Proxy endpoint returned ${res.status}`);
      }
    } catch (err) {
      // Swallow timeout / network errors from the health-check so the user can
      // still attempt generation. A real failure will surface via generate().
      if (!(err instanceof Error && err.message.startsWith("Proxy endpoint returned 5"))) {
        console.warn("[ProxyProvider] Health-check skipped:", String(err));
      } else {
        throw new Error(`Proxy endpoint unreachable: ${String(err)}`);
      }
    }
    this._isLoaded = true;
    this.loadTimeMs = performance.now() - start;
    onProgress?.({ status: "ready" });
  }

  async unload(): Promise<void> {
    this._isLoaded = false;
  }

  abort(): void {
    this.abortController?.abort();
  }

  async *generate(request: GenerateRequest): AsyncGenerator<Token, void, unknown> {
    if (!this._isLoaded) throw new Error("Proxy provider not initialized");

    this.abortController = new AbortController();
    const signal = request.signal
      ? AbortSignal.any([request.signal, this.abortController.signal])
      : this.abortController.signal;

    // Approximate input token count (chars / 4 is a well-established heuristic)
    const inputText = request.messages.map((m) =>
      typeof m.content === "string" ? m.content : JSON.stringify(m.content)
    ).join(" ");
    this.inputTokens = Math.ceil(inputText.length / 4);
    this.outputTokens = 0;

    const messages: OpenAIMessage[] = request.messages.map((m) => {
      // Handle both string and array content
      const textContent = typeof m.content === "string" 
        ? m.content 
        : m.content.filter(p => p.type === "text").map(p => p.text ?? "").join("\n");
      
      const base: OpenAIMessage = { role: m.role, content: typeof m.content === "string" ? m.content : m.content };
      if (m.name) base.name = m.name;
      if (m.tool_calls) base.tool_calls = m.tool_calls;
      if (m.tool_call_id) base.tool_call_id = m.tool_call_id;

      if (m.image) {
        base.content = [
          { type: "image_url", image_url: { url: m.image } },
          { type: "text", text: textContent },
        ];
      }
      return base;
    });

    const bodyPayload: any = {
      model: this.modelName,
      messages,
      stream: true,
      max_tokens: request.config.max_new_tokens,
      ...(request.config.temperature !== undefined ? { temperature: request.config.temperature } : { top_p: request.config.top_p }),
    };

    if (request.tools && request.tools.length > 0) {
      bodyPayload.tools = request.tools;
      if (request.tool_choice) bodyPayload.tool_choice = request.tool_choice;
    }

    const res = await fetch(`${this.endpointUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify(bodyPayload),
      signal,
    });

    console.log("[ProxyProvider] →", this.endpointUrl, "model:", this.modelName, "status:", res.status);

    if (!res.ok) {
      let errorMsg = `Proxy error: ${res.status}`;
      try {
        const errorData = await res.json();
        if (errorData?.error?.message) {
          errorMsg += ` - ${errorData.error.message}`;
        }
      } catch (e) {
        // Ignore json parse error
      }
      throw new Error(errorMsg);
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let startTime = performance.now();
    let numTokens = 0;
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (let line of lines) {
        line = line.trim();
        if (!line.startsWith("data: ")) {
          if (line) console.log("[ProxyProvider] non-data line:", line);
          continue;
        }

        const data = line.slice(6);
        if (data === "[DONE]") {
          console.log("[ProxyProvider] ✓ done. tokens:", numTokens);
          yield { text: "", isFinal: true, tps: this.tps };
          return;
        }

        try {
          const parsed = JSON.parse(data) as {
            choices: Array<{
              delta: {
                content?: string;
                tool_calls?: Array<{
                  index: number;
                  id?: string;
                  type?: "function";
                  function?: { name?: string; arguments?: string };
                }>;
              };
            }>;
          };
          const delta = parsed.choices[0]?.delta;
          if (!delta) continue;

          // Handle Tool Calls
          if (delta.tool_calls && delta.tool_calls.length > 0) {
            for (const tc of delta.tool_calls) {
              const toolCall: any = {
                id: tc.id ?? "",
                type: "function",
                function: { name: tc.function?.name ?? "", arguments: tc.function?.arguments ?? "" }
              };
              yield { text: "", isFinal: false, toolCall };
            }
          }

          const text = delta.content ?? "";
          if (text) {
            numTokens++;
            this.totalTokens++;
            this.outputTokens++;
            this.tps = (numTokens / (performance.now() - startTime)) * 1000;
            yield { text, isFinal: false, tps: this.tps };
          }
        } catch (e) {
          console.warn("[ProxyProvider] parse error:", data.slice(0, 200), e);
        }
      }
    }

    yield { text: "", isFinal: true, tps: this.tps };
  }

  getMetrics(): ProviderMetrics {
    return {
      tps: this.tps,
      totalTokens: this.totalTokens,
      inputTokens: this.inputTokens,
      outputTokens: this.outputTokens,
      modelId: this.modelName,
      elapsedMs: 0,
      loadTimeMs: this.loadTimeMs,
      backend: "proxy",
      dtype: "cloud",
    };
  }
}
