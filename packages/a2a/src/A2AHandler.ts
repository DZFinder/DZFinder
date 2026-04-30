import type {
  AgentCard,
  AgentSkill,
  A2AExecutor,
  JsonRpcRequest,
  JsonRpcResponse,
  Message,
  MessageSendParams,
  StreamEvent,
  Task,
  TaskArtifactUpdateEvent,
  TaskCancelParams,
  TaskQueryParams,
  TaskStatusUpdateEvent,
  TextPart,
} from "./types.ts";
import { JSON_RPC_ERRORS } from "./types.ts";
import { TaskStore } from "./TaskStore.ts";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function randomId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

function extractUserText(message: Message): string {
  return message.parts
    .filter((p): p is TextPart => p.kind === "text")
    .map((p) => p.text)
    .join("\n");
}

function jsonRpcOk(id: string | number | null, result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result };
}

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message, data } };
}

// ─── A2AHandler ───────────────────────────────────────────────────────────────

/**
 * Next.js-compatible A2A protocol handler.
 *
 * Usage in a route file:
 *   const handler = new A2AHandler(agentCard, executor);
 *   export const POST = (req) => handler.handleJsonRpc(req);
 *   export const GET  = ()    => handler.handleAgentCard();
 */
export class A2AHandler {
  private readonly store = new TaskStore();

  constructor(
    private readonly card: AgentCard,
    private readonly executor: A2AExecutor,
  ) {
    // Periodically evict tasks older than 1 hour to prevent memory leaks.
    // In edge/serverless runtimes this interval will not persist across cold starts,
    // which is acceptable for an in-memory store.
    if (typeof setInterval !== "undefined") {
      setInterval(() => this.store.evictOlderThan(60 * 60 * 1000), 15 * 60 * 1000);
    }
  }

  /** Serve the agent card at /.well-known/agent-card.json */
  handleAgentCard(): Response {
    return Response.json(this.card, {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  }

  /** Handle incoming A2A JSON-RPC 2.0 requests */
  async handleJsonRpc(req: Request): Promise<Response> {
    let body: JsonRpcRequest;
    try {
      body = (await req.json()) as JsonRpcRequest;
    } catch {
      return Response.json(
        jsonRpcError(null, JSON_RPC_ERRORS.PARSE_ERROR.code, JSON_RPC_ERRORS.PARSE_ERROR.message),
        { status: 400 },
      );
    }

    if (body.jsonrpc !== "2.0" || typeof body.method !== "string") {
      return Response.json(
        jsonRpcError(
          body.id ?? null,
          JSON_RPC_ERRORS.INVALID_REQUEST.code,
          JSON_RPC_ERRORS.INVALID_REQUEST.message,
        ),
        { status: 400 },
      );
    }

    switch (body.method) {
      case "message/send":
        return this.handleMessageSend(body);
      case "message/stream":
        return this.handleMessageStream(body);
      case "tasks/get":
        return this.handleTaskGet(body);
      case "tasks/cancel":
        return this.handleTaskCancel(body);
      default:
        return Response.json(
          jsonRpcError(
            body.id,
            JSON_RPC_ERRORS.METHOD_NOT_FOUND.code,
            JSON_RPC_ERRORS.METHOD_NOT_FOUND.message,
          ),
          { status: 404 },
        );
    }
  }

  // ─── message/send (blocking) ────────────────────────────────────────────────

  private async handleMessageSend(rpc: JsonRpcRequest): Promise<Response> {
    const params = rpc.params as MessageSendParams;
    if (!params?.message) {
      return Response.json(
        jsonRpcError(
          rpc.id,
          JSON_RPC_ERRORS.INVALID_PARAMS.code,
          "Missing required field: message",
        ),
        { status: 400 },
      );
    }

    const taskId = randomId();
    const contextId = params.message.contextId ?? randomId();
    const userText = extractUserText(params.message);

    const task: Task = {
      kind: "task",
      id: taskId,
      contextId,
      status: { state: "submitted", timestamp: now() },
      history: [params.message],
    };

    const abortCtrl = this.store.create(task);
    this.store.update(taskId, { status: { state: "working", timestamp: now() } });

    try {
      let responseText = "";
      for await (const token of this.executor.stream(userText, abortCtrl.signal)) {
        if (abortCtrl.signal.aborted) break;
        if (!token.isFinal) {
          responseText += token.text;
        }
      }

      const agentMessage: Message = {
        kind: "message",
        messageId: randomId(),
        role: "agent",
        parts: [{ kind: "text", text: responseText }],
        taskId,
        contextId,
      };

      const completedTask = this.store.update(taskId, {
        status: { state: "completed", timestamp: now() },
        artifacts: [
          {
            artifactId: "response",
            parts: [{ kind: "text", text: responseText }],
          },
        ],
        history: [params.message, agentMessage],
      });

      return Response.json(jsonRpcOk(rpc.id, completedTask));
    } catch (err) {
      this.store.update(taskId, { status: { state: "failed", timestamp: now() } });
      return Response.json(
        jsonRpcError(
          rpc.id,
          JSON_RPC_ERRORS.INTERNAL_ERROR.code,
          "Agent execution failed",
          String(err),
        ),
        { status: 500 },
      );
    }
  }

  // ─── message/stream (SSE) ───────────────────────────────────────────────────

  private handleMessageStream(rpc: JsonRpcRequest): Response {
    const params = rpc.params as MessageSendParams;
    if (!params?.message) {
      return Response.json(
        jsonRpcError(
          rpc.id,
          JSON_RPC_ERRORS.INVALID_PARAMS.code,
          "Missing required field: message",
        ),
        { status: 400 },
      );
    }

    const taskId = randomId();
    const contextId = params.message.contextId ?? randomId();
    const userText = extractUserText(params.message);

    const task: Task = {
      kind: "task",
      id: taskId,
      contextId,
      status: { state: "submitted", timestamp: now() },
      history: [params.message],
    };

    const abortCtrl = this.store.create(task);
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      start: async (controller) => {
        const emit = (event: StreamEvent) => {
          const payload = JSON.stringify(jsonRpcOk(rpc.id, event));
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        };

        // 1. Emit initial task
        emit(task);

        // 2. Emit "working" status
        const workingStatus: TaskStatusUpdateEvent = {
          kind: "status-update",
          taskId,
          contextId,
          status: { state: "working", timestamp: now() },
          final: false,
        };
        emit(workingStatus);
        this.store.update(taskId, { status: workingStatus.status });

        let fullText = "";

        try {
          for await (const token of this.executor.stream(userText, abortCtrl.signal)) {
            if (abortCtrl.signal.aborted) break;
            if (token.isFinal || !token.text) continue;

            fullText += token.text;

            // 3. Emit artifact chunk (clients append to build the full response)
            const artifactChunk: TaskArtifactUpdateEvent = {
              kind: "artifact-update",
              taskId,
              contextId,
              artifact: {
                artifactId: "response",
                parts: [{ kind: "text", text: token.text }],
              },
              append: fullText.length > token.text.length,
              lastChunk: false,
            };
            emit(artifactChunk);
          }

          // 4. Final artifact marker
          const lastArtifact: TaskArtifactUpdateEvent = {
            kind: "artifact-update",
            taskId,
            contextId,
            artifact: {
              artifactId: "response",
              parts: [{ kind: "text", text: "" }],
            },
            append: true,
            lastChunk: true,
          };
          emit(lastArtifact);

          // 5. Completed status
          const completedStatus: TaskStatusUpdateEvent = {
            kind: "status-update",
            taskId,
            contextId,
            status: { state: "completed", timestamp: now() },
            final: true,
          };
          emit(completedStatus);
          this.store.update(taskId, {
            status: completedStatus.status,
            artifacts: [{ artifactId: "response", parts: [{ kind: "text", text: fullText }] }],
          });
        } catch (err) {
          const failedStatus: TaskStatusUpdateEvent = {
            kind: "status-update",
            taskId,
            contextId,
            status: { state: "failed", timestamp: now() },
            final: true,
          };
          emit(failedStatus);
          this.store.update(taskId, { status: failedStatus.status });
          console.error("[A2AHandler] Agent stream error:", err);
        } finally {
          controller.close();
        }
      },

      cancel: () => {
        this.store.cancel(taskId);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  }

  // ─── tasks/get ─────────────────────────────────────────────────────────────

  private handleTaskGet(rpc: JsonRpcRequest): Response {
    const params = rpc.params as TaskQueryParams;
    if (!params?.id) {
      return Response.json(
        jsonRpcError(rpc.id, JSON_RPC_ERRORS.INVALID_PARAMS.code, "Missing required field: id"),
        { status: 400 },
      );
    }

    const task = this.store.get(params.id);
    if (!task) {
      return Response.json(
        jsonRpcError(rpc.id, JSON_RPC_ERRORS.TASK_NOT_FOUND.code, "Task not found"),
        { status: 404 },
      );
    }

    return Response.json(jsonRpcOk(rpc.id, task));
  }

  // ─── tasks/cancel ──────────────────────────────────────────────────────────

  private handleTaskCancel(rpc: JsonRpcRequest): Response {
    const params = rpc.params as TaskCancelParams;
    if (!params?.id) {
      return Response.json(
        jsonRpcError(rpc.id, JSON_RPC_ERRORS.INVALID_PARAMS.code, "Missing required field: id"),
        { status: 400 },
      );
    }

    const task = this.store.get(params.id);
    if (!task) {
      return Response.json(
        jsonRpcError(rpc.id, JSON_RPC_ERRORS.TASK_NOT_FOUND.code, "Task not found"),
        { status: 404 },
      );
    }

    const terminalStates: string[] = ["completed", "failed", "canceled"];
    if (terminalStates.includes(task.status.state)) {
      return Response.json(
        jsonRpcError(
          rpc.id,
          JSON_RPC_ERRORS.TASK_NOT_CANCELABLE.code,
          `Task is already in terminal state: ${task.status.state}`,
        ),
        { status: 409 },
      );
    }

    this.store.cancel(params.id);
    const canceledTask = this.store.get(params.id);
    return Response.json(jsonRpcOk(rpc.id, canceledTask));
  }

  /** Expose the skill list for runtime introspection */
  getSkills(): AgentSkill[] {
    return this.card.skills;
  }
}
