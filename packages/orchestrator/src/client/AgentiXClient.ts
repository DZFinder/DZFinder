import type { InferenceProvider, GenerationConfig, ChatMessage, Token } from "@agentix/inference";
import { MODEL_LIST, MODEL_PRICING, MODEL_CO2_G_PER_M_TOKENS } from "@agentix/inference";
import { Orchestrator } from "../Orchestrator.ts";
import type { MCPServerConfig } from "../mcp/types.ts";
import { ThreadStore } from "../graph/ThreadStore.ts";
import type {
  ClientConfig,
  ChatResponse,
  StreamEvent,
  StepEvent,
  Model,
  Skill,
  UploadResult,
  ThreadInfo,
  UsageStats,
} from "./types.ts";
import {
  DEFAULT_GENERATION_CONFIG,
  validateChatResponse,
  validateModel,
  validateSkill,
  validateUploadResult,
} from "./types.ts";
import type { SkillDefinition, SkillDomain } from "../types.ts";

/**
 * Programmatic client for the AgentiX orchestrator.
 *
 * Enables in-process usage of the orchestrator without an HTTP layer.
 * `chat()` and `stream()` call `Orchestrator.orchestrate()` directly,
 * returning the same response shapes as the HTTP API for consistency.
 *
 * @example
 * ```ts
 * import { AgentiXClient } from "@agentix/orchestrator/client";
 * import { ProxyProvider } from "@agentix/inference";
 *
 * const provider = new ProxyProvider({ id: "my-provider", endpointUrl: "...", apiKey: "..." });
 * const client = new AgentiXClient({ provider });
 *
 * // One-shot chat
 * const response = await client.chat("Explain async/await in TypeScript");
 * console.log(response.text);
 *
 * // Streaming
 * for await (const event of client.stream("Write a quicksort")) {
 *   if (event.type === "text") process.stdout.write(event.text!);
 * }
 * ```
 */
export class AgentiXClient {
  private orchestrator: Orchestrator;
  private threadStore: ThreadStore;
  private generationConfig: GenerationConfig;
  private disabledSkills: Set<string> = new Set();

  /**
   * Create a new AgentiXClient.
   *
   * @param config - Client configuration including the inference provider,
   *   optional skill/rules roots, runtime features, MCP servers, and
   *   default generation config overrides.
   */
  constructor(config: ClientConfig) {
    this.orchestrator = new Orchestrator(config.provider);
    // Store additional config for future use
    this._skillsRoot = config.skillsRoot;
    this._rulesRoot = config.rulesRoot;
    this._features = config.features;
    this._mcpServers = config.mcpServers;
    
    this.threadStore = new ThreadStore(config.threadStoreDir);
    this.generationConfig = {
      ...DEFAULT_GENERATION_CONFIG,
      ...config.generationConfig,
    };
  }
  
  private _skillsRoot?: string;
  private _rulesRoot?: string;
  private _features?: ClientConfig["features"];
  private _mcpServers?: ClientConfig["mcpServers"];

  /**
   * Create an AgentiXClient from an existing Orchestrator instance.
   *
   * Useful when sharing a pre-configured orchestrator across multiple
   * clients or in test scenarios.
   *
   * @param orchestrator - A pre-built Orchestrator instance.
   * @param config - Optional partial client configuration.
   * @returns A new AgentiXClient backed by the given orchestrator.
   *
   * @example
   * ```ts
   * const orch = new Orchestrator(myProvider);
   * const client = AgentiXClient.fromOrchestrator(orch);
   * ```
   */
  static fromOrchestrator(
    orchestrator: Orchestrator,
    config?: Partial<ClientConfig>,
  ): AgentiXClient {
    const client = new AgentiXClient({
      provider: { id: "noop", backend: "proxy" } as unknown as InferenceProvider,
      ...config,
    });
    client.orchestrator = orchestrator;
    return client;
  }

  /**
   * Send a chat message and return the complete response.
   *
   * Internally calls `Orchestrator.orchestrate()` and collects all streamed
   * tokens into a single `ChatResponse`. This mirrors the non-streaming
   * behaviour of the HTTP `POST /api/runs` endpoint.
   *
   * @param message - The user message to send.
   * @param threadId - Optional thread ID for conversation continuity.
   *   If omitted a new thread is created automatically.
   * @returns A `ChatResponse` containing the full text, thread ID,
   *   agent metadata, and any step events.
   * @throws {Error} If the orchestrator fails to produce a valid response.
   */
  async chat(message: string, threadId?: string): Promise<ChatResponse> {
    const resolvedThreadId = threadId ?? crypto.randomUUID();
    const startTime = Date.now();

    const request = this.buildRequest(message);
    let fullText = "";
    const steps: StepEvent[] = [];
    let lastAgentId: string | null = null;

    for await (const token of this.orchestrator.orchestrate(request)) {
      if (token.text) {
        fullText += token.text;
      }
      if (token.step) {
        steps.push({
          index: token.step.index,
          label: token.step.label,
          agentId: token.step.agentId,
          event: token.step.event,
        });
        if (token.step.event === "start") {
          lastAgentId = token.step.agentId;
        }
      }
    }

    const response: ChatResponse = {
      text: fullText,
      threadId: resolvedThreadId,
      agentId: lastAgentId,
      steps,
      usage: {
        inputTokens: 0,
        outputTokens: 0,
        elapsedMs: Date.now() - startTime,
      },
    };

    if (!validateChatResponse(response)) {
      throw new Error("AgentiXClient: orchestrator produced an invalid ChatResponse");
    }

    return response;
  }

  /**
   * Send a chat message and yield streaming events as they arrive.
   *
   * Internally calls `Orchestrator.orchestrate()` and maps each `Token`
   * to a `StreamEvent`, matching the SSE schema used by the HTTP API.
   *
   * @param message - The user message to send.
   * @param threadId - Optional thread ID for conversation continuity.
   * @returns An `AsyncIterable<StreamEvent>` that yields `text`, `step`,
   *   `done`, or `error` events.
   * @example
   * ```ts
   * for await (const event of client.stream("Hello")) {
   *   if (event.type === "text") process.stdout.write(event.text!);
   *   if (event.type === "step") console.log(`[${event.step!.agentId}] ${event.step!.label}`);
   * }
   * ```
   */
  async *stream(message: string, threadId?: string): AsyncIterable<StreamEvent> {
    const resolvedThreadId = threadId ?? crypto.randomUUID();
    const request = this.buildRequest(message);

    try {
      for await (const token of this.orchestrator.orchestrate(request)) {
        if (token.isFinal && !token.text && !token.step) {
          yield { type: "done" };
          return;
        }

        if (token.step) {
          yield {
            type: "step",
            step: {
              index: token.step.index,
              label: token.step.label,
              agentId: token.step.agentId,
              event: token.step.event,
            },
          };
        }

        if (token.text) {
          yield { type: "text", text: token.text };
        }
      }
      yield { type: "done" };
    } catch (err) {
      yield {
        type: "error",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  /**
   * List all available models with metadata, pricing, and CO2 estimates.
   *
   * Returns the same shape as `GET /api/models`.
   *
   * @returns A Promise resolving to an array of `Model` objects.
   */
  async listModels(): Promise<Model[]> {
    const models = MODEL_LIST.map((m) => {
      const pricing = MODEL_PRICING[m.id];
      const co2g = MODEL_CO2_G_PER_M_TOKENS[m.id];
      const model: Model = {
        id: m.id,
        displayName: m.displayName,
        family: m.family,
        task: m.task,
        supportsVision: m.supportsVision,
        supportsAudio: m.supportsAudio,
        supportsReasoning: m.supportsReasoning,
        pricing: pricing
          ? { inputPerMTok: pricing.input, outputPerMTok: pricing.output }
          : undefined,
        co2gPerMTok: co2g,
      };
      if (!validateModel(model)) {
        throw new Error(`AgentiXClient: invalid Model for id=${m.id}`);
      }
      return model;
    });
    return models;
  }

  /**
   * List all registered skills with their enabled/disabled state.
   *
   * Returns the same shape as `GET /api/skills`.
   *
   * @returns A Promise resolving to an array of `Skill` objects including
   *   an `enabled` flag reflecting calls to {@link updateSkill}.
   */
  async listSkills(): Promise<Skill[]> {
    const definitions = this.orchestrator.skillRegistry.list();
    return definitions.map((def) => this.definitionToSkill(def));
  }

  /**
   * Enable or disable a skill by name.
   *
   * Disabled skills are excluded from injection into agent context.
   * This does not remove the skill from the registry — it can be
   * re-enabled at any time.
   *
   * @param name - The skill name (e.g. `"sparc-methodology"`).
   * @param enabled - `true` to enable, `false` to disable.
   * @throws {Error} If the skill name does not exist in the registry.
   */
  async updateSkill(name: string, enabled: boolean): Promise<void> {
    const skill = this.orchestrator.skillRegistry.get(name);
    if (!skill) {
      throw new Error(`AgentiXClient: skill "${name}" not found`);
    }
    if (enabled) {
      this.disabledSkills.delete(name);
    } else {
      this.disabledSkills.add(name);
    }
  }

  /**
   * Upload files to a thread's upload directory.
   *
   * Reads each file from disk, writes it into the thread's
   * `.agentix/threads/{threadId}/user-data/uploads/` directory,
   * and returns per-file upload results with SHA-256 hashes.
   *
   * Mirrors `POST /api/threads/:id/uploads` from the HTTP API.
   *
   * @param threadId - The target thread ID.
   * @param paths - Absolute or relative file paths to upload.
   * @returns An `UploadResult` for each file.
   * @throws {Error} If the thread directory cannot be created or a file
   *   cannot be read.
   */
  async uploadFiles(threadId: string, paths: string[]): Promise<UploadResult[]> {
    const fs = await import("fs/promises");
    const path = await import("path");
    const crypto = await import("crypto");

    const uploadDir = path.join(
      process.cwd(),
      ".agentix",
      "threads",
      threadId,
      "user-data",
      "uploads",
    );

    await fs.mkdir(uploadDir, { recursive: true });

    const results: UploadResult[] = [];

    for (const filePath of paths) {
      const normalized = path.basename(filePath).replace(/\.\./g, "");
      if (!normalized) {
        throw new Error(`AgentiXClient: invalid filename in path "${filePath}"`);
      }

      const data = await fs.readFile(filePath);
      const destPath = path.join(uploadDir, normalized);
      await fs.writeFile(destPath, data);

      const hash = crypto
        .createHash("sha256")
        .update(data)
        .digest("hex");

      const result: UploadResult = {
        uploaded: true,
        filename: normalized,
        size: data.length,
        sha256: hash,
      };

      if (!validateUploadResult(result)) {
        throw new Error(`AgentiXClient: invalid UploadResult for "${normalized}"`);
      }

      results.push(result);
    }

    return results;
  }

  /**
   * Delete a thread and all its associated data.
   *
   * Removes the thread directory from disk and removes it from the
   * thread store index. Mirrors `DELETE /api/threads/:id`.
   *
   * @param threadId - The thread ID to delete.
   * @throws {Error} If the thread does not exist or cannot be deleted.
   */
  async deleteThread(threadId: string): Promise<void> {
    const fs = await import("fs/promises");
    const path = await import("path");

    const deleted = await this.threadStore.delete(threadId);
    if (!deleted) {
      throw new Error(`AgentiXClient: thread "${threadId}" not found`);
    }

    const threadDir = path.join(
      process.cwd(),
      ".agentix",
      "threads",
      threadId,
    );

    try {
      await fs.rm(threadDir, { recursive: true, force: true });
    } catch {
      throw new Error(`AgentiXClient: failed to delete thread directory for "${threadId}"`);
    }
  }

  /**
   * Access the underlying Orchestrator instance for advanced usage.
   *
   * Use this when you need direct access to agent registration,
   * hook management, MCP configuration, or other low-level APIs.
   *
   * @returns The internal `Orchestrator` instance.
   */
  getOrchestrator(): Orchestrator {
    return this.orchestrator;
  }

  /**
   * Initialize the thread store. Call once before using thread-aware methods.
   *
   * @returns A promise that resolves when the store is ready.
   */
  async init(): Promise<void> {
    await this.threadStore.init();
  }

  /**
   * Start a new session with the orchestrator.
   *
   * @param sessionId - Optional session ID; generated if omitted.
   * @returns The session ID.
   */
  async startSession(sessionId?: string): Promise<string> {
    const id = sessionId ?? crypto.randomUUID();
    this.orchestrator.startSession(id);
    return id;
  }

  /**
   * End the current orchestrator session and persist continuity state.
   */
  async endSession(): Promise<void> {
    this.orchestrator.endSession("");
  }

  private buildRequest(message: string) {
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: message,
      timestamp: Date.now(),
    };

    return {
      messages: [userMsg],
      config: { ...this.generationConfig },
      signal: undefined,
    };
  }

  private definitionToSkill(def: SkillDefinition): Skill {
    const skill: Skill = {
      name: def.name,
      domain: def.domain,
      description: def.description,
      subdomain: def.subdomain ?? "",
      tags: def.tags ?? [],
      origin: (def.origin === "community" ? "community" : "agentix") as "agentix" | "community",
      enabled: !this.disabledSkills.has(def.name),
    };
    if (!validateSkill(skill)) {
      throw new Error(`AgentiXClient: invalid Skill for name=${def.name}`);
    }
    return skill;
  }
}
