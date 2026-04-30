import type {
  AgentCard,
  Message,
  MessageSendParams,
  StreamEvent,
  Task,
  TaskArtifactUpdateEvent,
  TaskStatusUpdateEvent,
} from "./types.ts";

// ─── A2AClient ────────────────────────────────────────────────────────────────

/**
 * HTTP client for calling remote A2A-compliant agents.
 *
 * Supports:
 *  - sendMessage()       → non-streaming (message/send)
 *  - sendMessageStream() → SSE streaming (message/stream)
 *  - fetchAgentCard()    → GET /.well-known/agent-card.json
 */
export class A2AClient {
  constructor(
    private readonly agentUrl: string,
    private readonly fetchImpl: typeof fetch = globalThis.fetch,
  ) {}

  // ─── Agent Card ─────────────────────────────────────────────────────────────

  async fetchAgentCard(cardPath = "/.well-known/agent-card.json"): Promise<AgentCard> {
    const base = new URL(this.agentUrl);
    const cardUrl = new URL(cardPath, `${base.protocol}//${base.host}`);
    const res = await this.fetchImpl(cardUrl.toString(), {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch agent card: ${res.status} ${res.statusText}`);
    }
    return res.json() as Promise<AgentCard>;
  }

  // ─── message/send ──────────────────────────────────────────────────────────

  async sendMessage(
    userMessage: Message,
    options?: { signal?: AbortSignal },
  ): Promise<Task | Message> {
    const params: MessageSendParams = { message: userMessage };
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: crypto.randomUUID(),
      method: "message/send",
      params,
    });

    const res = await this.fetchImpl(this.agentUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body,
      signal: options?.signal,
    });

    if (!res.ok) {
      throw new Error(`A2A request failed: ${res.status} ${res.statusText}`);
    }

    const json = (await res.json()) as { result?: Task | Message; error?: { message: string } };
    if (json.error) {
      throw new Error(`A2A error: ${json.error.message}`);
    }
    return json.result as Task | Message;
  }

  // ─── message/stream ────────────────────────────────────────────────────────

  async *sendMessageStream(
    userMessage: Message,
    options?: { signal?: AbortSignal },
  ): AsyncGenerator<StreamEvent, void, unknown> {
    const params: MessageSendParams = { message: userMessage };
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: crypto.randomUUID(),
      method: "message/stream",
      params,
    });

    const res = await this.fetchImpl(this.agentUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body,
      signal: options?.signal,
    });

    if (!res.ok) {
      throw new Error(`A2A stream request failed: ${res.status} ${res.statusText}`);
    }

    if (!res.body) {
      throw new Error("A2A stream response has no body");
    }

    yield* this.parseSSEStream(res.body, options?.signal);
  }

  private async *parseSSEStream(
    body: ReadableStream<Uint8Array>,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent, void, unknown> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        if (signal?.aborted) break;

        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        // Keep the last (potentially incomplete) line in the buffer
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const envelope = JSON.parse(data) as { result?: StreamEvent; error?: unknown };
              if (envelope.result) {
                yield envelope.result;
              }
            } catch {
              // Malformed SSE data – skip
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  // ─── Convenience: collect full text from a stream ──────────────────────────

  async collectText(userMessage: Message, options?: { signal?: AbortSignal }): Promise<string> {
    let text = "";
    for await (const event of this.sendMessageStream(userMessage, options)) {
      if (event.kind === "artifact-update") {
        const ev = event as TaskArtifactUpdateEvent;
        for (const part of ev.artifact.parts) {
          if (part.kind === "text") text += part.text;
        }
      }
    }
    return text;
  }

  // ─── Convenience: build a simple user Message ──────────────────────────────

  static buildUserMessage(text: string, contextId?: string): Message {
    return {
      kind: "message",
      messageId: crypto.randomUUID(),
      role: "user",
      parts: [{ kind: "text", text }],
      contextId,
    };
  }
}

// ─── Agent Registry ───────────────────────────────────────────────────────────

/**
 * Discovers and caches A2A agents by fetching their agent cards.
 */
export class A2AAgentRegistry {
  private readonly clients = new Map<string, A2AClient>();
  private readonly cards = new Map<string, AgentCard>();

  /**
   * Register a remote A2A agent by its base URL.
   * The agent card is fetched immediately to validate connectivity.
   */
  async register(agentUrl: string): Promise<AgentCard> {
    const client = new A2AClient(agentUrl);
    const card = await client.fetchAgentCard();
    this.clients.set(card.name, client);
    this.cards.set(card.name, card);
    return card;
  }

  getClient(agentName: string): A2AClient | undefined {
    return this.clients.get(agentName);
  }

  getCard(agentName: string): AgentCard | undefined {
    return this.cards.get(agentName);
  }

  listCards(): AgentCard[] {
    return Array.from(this.cards.values());
  }
}

// ─── Helper: SSE event emitter for artifact-update streams ───────────────────

/**
 * Collects text chunks from a streaming A2A response and assembles them
 * into the full response string.
 */
export async function collectStreamText(
  stream: AsyncGenerator<StreamEvent>,
): Promise<{ text: string; taskId?: string }> {
  let text = "";
  let taskId: string | undefined;

  for await (const event of stream) {
    if (event.kind === "task") {
      taskId = event.id;
    } else if (event.kind === "artifact-update") {
      const ev = event as TaskArtifactUpdateEvent;
      for (const part of ev.artifact.parts) {
        if (part.kind === "text") text += part.text;
      }
    } else if (event.kind === "status-update") {
      const ev = event as TaskStatusUpdateEvent;
      if (ev.final && ev.status.state === "failed") {
        throw new Error(`A2A task failed: ${ev.status.message?.parts?.[0]?.kind === "text" ? (ev.status.message.parts[0] as { text: string }).text : "unknown error"}`);
      }
    }
  }

  return { text, taskId };
}
