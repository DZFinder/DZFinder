import fs from "fs/promises";
import path from "path";
import type { ChatMessage } from "@agentix/inference";
import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import { TokenBudgetManager, estimateTokens } from "../context/TokenBudgetManager.ts";
import { SummarizationState } from "../context/SummarizationState.ts";
import { LargeResultEviction } from "../context/LargeResultEviction.ts";

export interface SummarizationMiddlewareConfig {
  maxContextTokens?: number;
  contextUtilizationThreshold?: number;
  toolArgCharLimit?: number;
  preserveRecentMessages?: number;
  baseDir?: string;
  toolResultTokenThreshold?: number;
  humanMessageTokenThreshold?: number;
}

const DEFAULT_CONFIG: Required<SummarizationMiddlewareConfig> = {
  maxContextTokens: 128_000,
  contextUtilizationThreshold: 0.85,
  toolArgCharLimit: 2000,
  preserveRecentMessages: 4,
  baseDir: path.join(process.cwd(), ".agentix"),
  toolResultTokenThreshold: 20_000,
  humanMessageTokenThreshold: 50_000,
};

export class SummarizationMiddleware extends AgentMiddleware {
  readonly name = "summarization";
  private config: Required<SummarizationMiddlewareConfig>;
  private budgetManager: TokenBudgetManager;
  private eviction: LargeResultEviction;
  private _states = new Map<string, SummarizationState>();

  constructor(config?: SummarizationMiddlewareConfig) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.budgetManager = new TokenBudgetManager({
      maxContextTokens: this.config.maxContextTokens,
    });
    this.eviction = new LargeResultEviction({
      toolResultTokenThreshold: this.config.toolResultTokenThreshold,
      humanMessageTokenThreshold: this.config.humanMessageTokenThreshold,
      baseDir: this.config.baseDir,
    });
  }

  getState(sessionId: string): SummarizationState {
    let state = this._states.get(sessionId);
    if (!state) {
      state = new SummarizationState();
      this._states.set(sessionId, state);
    }
    return state;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const state = this.getState(ctx.sessionId);
    state.preserveOriginals(ctx.request.messages);
    state.incrementStep();

    let messages = [...ctx.request.messages];

    messages = await this.eviction.evictToolResults(messages, state);
    messages = await this.eviction.evictHumanMessages(messages, state, ctx.sessionId);

    messages = this.truncateToolArguments(messages, state);

    const totalTokens = this.countTokens(messages);
    const budget = this.budgetManager.calculateBudget(totalTokens);
    const utilizationPct = totalTokens / this.config.maxContextTokens;

    if (utilizationPct >= this.config.contextUtilizationThreshold) {
      messages = await this.summarizeConversation(messages, state, ctx.sessionId);
    }

    ctx.request = { ...ctx.request, messages };
    ctx.metadata.summarizationApplied = state.stats.totalOffloads > 0;
    ctx.metadata.summarizationStats = state.stats;
    ctx.metadata.contextUtilization = utilizationPct;

    await next();
  }

  async handleOverflow(
    sessionId: string,
    messages: ChatMessage[],
    error: Error,
  ): Promise<ChatMessage[]> {
    const state = this.getState(sessionId);
    state.recordOverflowRetry();

    let reduced = this.truncateToolArguments(messages, state, 500);
    reduced = await this.summarizeConversation(reduced, state, sessionId);

    return reduced;
  }

  private truncateToolArguments(
    messages: ChatMessage[],
    state: SummarizationState,
    charLimit?: number,
  ): ChatMessage[] {
    const limit = charLimit ?? this.config.toolArgCharLimit;
    const preserveCount = this.config.preserveRecentMessages;
    const cutoffIdx = messages.length - preserveCount;

    return messages.map((msg, idx) => {
      if (idx >= cutoffIdx) return msg;
      if (msg.role !== "assistant" || !msg.tool_calls) return msg;

      let modified = false;
      const truncatedCalls = msg.tool_calls.map((tc) => {
        const args = tc.function.arguments;
        if (args.length <= limit) return tc;

        modified = true;
        const truncatedArgs = args.slice(0, limit) + '... [truncated]"';

        state.recordOffload({
          messageId: msg.id,
          originalRole: "assistant",
          originalContent: args,
          path: `in-memory:tool-arg:${tc.id}`,
          reason: "tool-arg-truncation",
        });

        return {
          ...tc,
          function: { ...tc.function, arguments: truncatedArgs },
        };
      });

      if (!modified) return msg;
      return { ...msg, tool_calls: truncatedCalls };
    });
  }

  private async summarizeConversation(
    messages: ChatMessage[],
    state: SummarizationState,
    threadId: string,
  ): Promise<ChatMessage[]> {
    const preserveCount = this.config.preserveRecentMessages;
    if (messages.length <= preserveCount) return messages;

    const older = messages.slice(0, -preserveCount);
    const recent = messages.slice(-preserveCount);

    const summary = this.buildSummary(older);
    const offloadPath = await this.offloadConversationHistory(threadId, older);

    for (const msg of older) {
      state.recordOffload({
        messageId: msg.id,
        originalRole: msg.role,
        originalContent: typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content),
        path: offloadPath,
        reason: "conversation-summarization",
      });
    }

    const summaryMsg: ChatMessage = {
      id: `summary-${Date.now()}`,
      role: "user",
      content: `[Conversation Summary]\n${summary}\n\n[Full conversation history offloaded to: ${offloadPath}. Use read_file to retrieve the original messages.]`,
      timestamp: Date.now(),
    };

    return [summaryMsg, ...recent];
  }

  private buildSummary(messages: ChatMessage[]): string {
    const lines: string[] = [];
    let toolCount = 0;

    for (const msg of messages) {
      if (msg.role === "system") {
        continue;
      }
      if (msg.role === "user") {
        const preview = msg.content.slice(0, 150);
        lines.push(`- User: ${preview}${msg.content.length > 150 ? "..." : ""}`);
      } else if (msg.role === "assistant") {
        if (msg.tool_calls && msg.tool_calls.length > 0) {
          toolCount += msg.tool_calls.length;
          const toolNames = msg.tool_calls.map((tc) => tc.function.name).join(", ");
          lines.push(`- Assistant called tools: ${toolNames}`);
        } else if (msg.content) {
          const preview = msg.content.slice(0, 150);
          lines.push(`- Assistant: ${preview}${msg.content.length > 150 ? "..." : ""}`);
        }
      } else if (msg.role === "tool") {
        const preview = msg.content.slice(0, 100);
        lines.push(`- Tool result (${msg.name ?? msg.tool_call_id ?? "unknown"}): ${preview}...`);
      }
    }

    if (toolCount > 0) {
      lines.push(`\nTotal tool calls in offloaded section: ${toolCount}`);
    }

    return lines.join("\n");
  }

  private async offloadConversationHistory(
    threadId: string,
    messages: ChatMessage[],
  ): Promise<string> {
    const dir = path.join(this.config.baseDir, "conversation_history");
    await fs.mkdir(dir, { recursive: true });

    const sanitizedThreadId = threadId.replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = path.join(dir, `${sanitizedThreadId}.md`);

    const header = [
      `# Conversation History: ${threadId}`,
      `# Offloaded at: ${new Date().toISOString()}`,
      `# Messages: ${messages.length}`,
      `# Token estimate: ${this.countTokens(messages)}`,
      "",
      "",
    ].join("\n");

    const body = messages
      .map((msg) => {
        const ts = new Date(msg.timestamp).toISOString();
        const content =
          typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content);
        const toolInfo =
          msg.tool_calls
            ? `\nTool Calls: ${JSON.stringify(msg.tool_calls, null, 2)}`
            : "";
        return `## [${msg.role}] (${ts}) id=${msg.id}${toolInfo}\n\n${content}`;
      })
      .join("\n\n---\n\n");

    await fs.writeFile(filePath, header + body, "utf-8");
    return filePath;
  }

  private countTokens(messages: ChatMessage[]): number {
    return messages.reduce(
      (sum, m) =>
        sum +
        estimateTokens(
          typeof m.content === "string" ? m.content : JSON.stringify(m.content),
        ),
      0,
    );
  }

  clearState(sessionId: string): void {
    this._states.delete(sessionId);
  }
}
