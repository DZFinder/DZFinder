import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { SummarizationMiddleware, type SummarizationMiddlewareConfig } from "../middleware/SummarizationMiddleware.ts";
import { SummarizationState, type OffloadRecord } from "../context/SummarizationState.ts";
import { LargeResultEviction } from "../context/LargeResultEviction.ts";
import { estimateTokens } from "../context/TokenBudgetManager.ts";
import type { ChatMessage } from "@agentix/inference";

function makeMessage(role: ChatMessage["role"], content: string, extra?: Partial<ChatMessage>): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    timestamp: Date.now(),
    ...extra,
  };
}

function makeToolCallMessage(toolCalls: Array<{ id: string; name: string; arguments: string }>): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    content: "",
    timestamp: Date.now(),
    tool_calls: toolCalls.map((tc) => ({
      id: tc.id,
      type: "function" as const,
      function: { name: tc.name, arguments: tc.arguments },
    })),
  };
}

describe("SummarizationState", () => {
  let state: SummarizationState;

  beforeEach(() => {
    state = new SummarizationState();
  });

  it("should start with zero stats", () => {
    expect(state.stats.totalOffloads).toBe(0);
    expect(state.stats.tokensSaved).toBe(0);
  });

  it("should record tool arg truncation offloads", () => {
    state.recordOffload({
      messageId: "msg-1",
      originalRole: "assistant",
      originalContent: "x".repeat(5000),
      path: "in-memory:tool-arg:tc-1",
      reason: "tool-arg-truncation",
    });

    expect(state.stats.toolArgTruncations).toBe(1);
    expect(state.stats.totalOffloads).toBe(1);
    expect(state.stats.tokensSaved).toBeGreaterThan(0);
  });

  it("should record different offload types", () => {
    state.recordOffload({
      messageId: "msg-1",
      originalRole: "tool",
      originalContent: "big result",
      path: "/large_tool_results/tc-1.md",
      reason: "tool-result-eviction",
    });
    state.recordOffload({
      messageId: "msg-2",
      originalRole: "user",
      originalContent: "big user message",
      path: "/conversation_history/thread-1.md",
      reason: "human-message-eviction",
    });
    state.recordOffload({
      messageId: "msg-3",
      originalRole: "user",
      originalContent: "summarized",
      path: "/conversation_history/thread-1.md",
      reason: "conversation-summarization",
    });

    expect(state.stats.toolResultEvictions).toBe(1);
    expect(state.stats.humanMessageEvictions).toBe(1);
    expect(state.stats.conversationSummarizations).toBe(1);
    expect(state.stats.totalOffloads).toBe(3);
  });

  it("should preserve original messages once", () => {
    const msgs = [makeMessage("user", "hello"), makeMessage("assistant", "world")];
    state.preserveOriginals(msgs);
    state.preserveOriginals([...msgs, makeMessage("user", "extra")]);

    expect(state.originalMessages).toHaveLength(2);
  });

  it("should serialize and deserialize", () => {
    state.recordOffload({
      messageId: "msg-1",
      originalRole: "assistant",
      originalContent: "test content",
      path: "path",
      reason: "tool-arg-truncation",
    });
    state.incrementStep();

    const json = state.toJSON();
    const restored = SummarizationState.fromJSON(json);

    expect(restored.stats.totalOffloads).toBe(1);
    expect(restored.stepCount).toBe(1);
  });

  it("should reset all state", () => {
    state.recordOffload({
      messageId: "msg-1",
      originalRole: "assistant",
      originalContent: "test",
      path: "path",
      reason: "tool-arg-truncation",
    });
    state.incrementStep();
    state.reset();

    expect(state.stats.totalOffloads).toBe(0);
    expect(state.stepCount).toBe(0);
  });

  it("should filter offloads by reason", () => {
    state.recordOffload({
      messageId: "msg-1",
      originalRole: "tool",
      originalContent: "r1",
      path: "p1",
      reason: "tool-result-eviction",
    });
    state.recordOffload({
      messageId: "msg-2",
      originalRole: "user",
      originalContent: "r2",
      path: "p2",
      reason: "human-message-eviction",
    });

    expect(state.getOffloadsByReason("tool-result-eviction")).toHaveLength(1);
    expect(state.getOffloadsByReason("human-message-eviction")).toHaveLength(1);
  });
});

describe("LargeResultEviction", () => {
  let eviction: LargeResultEviction;
  let state: SummarizationState;
  const baseDir = process.env.TEMP ?? "/tmp/agentix-test-eviction";

  beforeEach(() => {
    eviction = new LargeResultEviction({
      toolResultTokenThreshold: 100,
      humanMessageTokenThreshold: 200,
      previewChars: 50,
      baseDir,
    });
    state = new SummarizationState();
  });

  describe("tool result eviction", () => {
    it("should not evict small tool results", async () => {
      const messages = [makeMessage("tool", "small result", { tool_call_id: "tc-1" })];
      const result = await eviction.evictToolResults(messages, state);

      expect(result).toHaveLength(1);
      expect(result[0]!.content).toBe("small result");
      expect(state.stats.toolResultEvictions).toBe(0);
    });

    it("should evict large tool results with preview and path", async () => {
      const bigContent = "x".repeat(2000);
      const messages = [makeMessage("tool", bigContent, { tool_call_id: "tc-big" })];
      const result = await eviction.evictToolResults(messages, state);

      expect(result).toHaveLength(1);
      expect(result[0]!.content).toContain("[Tool result evicted");
      expect(result[0]!.content).toContain("large_tool_results");
      expect(state.stats.toolResultEvictions).toBe(1);
    });

    it("should pass through non-tool messages unchanged", async () => {
      const messages = [makeMessage("user", "hello"), makeMessage("assistant", "world")];
      const result = await eviction.evictToolResults(messages, state);

      expect(result).toHaveLength(2);
      expect(result[0]!.content).toBe("hello");
      expect(result[1]!.content).toBe("world");
    });
  });

  describe("human message eviction", () => {
    it("should not evict small human messages", async () => {
      const messages = [makeMessage("user", "small message")];
      const result = await eviction.evictHumanMessages(messages, state, "thread-1");

      expect(result).toHaveLength(1);
      expect(result[0]!.content).toBe("small message");
      expect(state.stats.humanMessageEvictions).toBe(0);
    });

    it("should evict large human messages preserving media references", async () => {
      const bigContent = "y".repeat(4000);
      const messages = [
        makeMessage("user", bigContent, { image: "data:image/png;base64,abc123" }),
      ];
      const result = await eviction.evictHumanMessages(messages, state, "thread-1");

      expect(result).toHaveLength(1);
      expect(result[0]!.content).toContain("[Message evicted");
      expect(result[0]!.content).toContain("conversation_history");
      expect(result[0]!.content).toContain("[image: attached]");
      expect(state.stats.humanMessageEvictions).toBe(1);
    });

    it("should preserve media blocks for messages with audio and documents", async () => {
      const bigContent = "z".repeat(4000);
      const messages = [
        makeMessage("user", bigContent, {
          audioBlob: {} as any,
          documentText: "A long document content here",
        }),
      ];
      const result = await eviction.evictHumanMessages(messages, state, "thread-1");

      expect(result[0]!.content).toContain("[audio: attached]");
      expect(result[0]!.content).toContain("[document:");
    });
  });
});

describe("SummarizationMiddleware", () => {
  it("should truncate large tool arguments in older messages", () => {
    const mw = new SummarizationMiddleware({
      toolArgCharLimit: 100,
      preserveRecentMessages: 2,
      maxContextTokens: 128_000,
    });

    const bigArgs = JSON.stringify({ content: "x".repeat(5000) });
    const messages: ChatMessage[] = [
      makeMessage("user", "first"),
      makeToolCallMessage([{ id: "tc-1", name: "write_file", arguments: bigArgs }]),
      makeMessage("user", "recent1"),
      makeMessage("assistant", "recent2"),
    ];

    const state = mw.getState("test-session");
    const result = (mw as any).truncateToolArguments(messages, state);

    const toolCallMsg = result[1]!;
    expect(toolCallMsg.tool_calls![0]!.function.arguments.length).toBeLessThan(bigArgs.length);
    expect(toolCallMsg.tool_calls![0]!.function.arguments).toContain("[truncated]");
    expect(state.stats.toolArgTruncations).toBe(1);
  });

  it("should not truncate tool arguments in recent messages", () => {
    const mw = new SummarizationMiddleware({
      toolArgCharLimit: 100,
      preserveRecentMessages: 2,
      maxContextTokens: 128_000,
    });

    const bigArgs = JSON.stringify({ content: "x".repeat(5000) });
    const messages: ChatMessage[] = [
      makeMessage("user", "first"),
      makeToolCallMessage([{ id: "tc-1", name: "write_file", arguments: bigArgs }]),
    ];

    const state = mw.getState("test-session-2");
    const result = (mw as any).truncateToolArguments(messages, state);

    const toolCallMsg = result[1]!;
    expect(toolCallMsg.tool_calls![0]!.function.arguments).toBe(bigArgs);
    expect(state.stats.toolArgTruncations).toBe(0);
  });

  it("should build a summary from messages", () => {
    const mw = new SummarizationMiddleware();
    const messages: ChatMessage[] = [
      makeMessage("user", "Hello, can you help me?"),
      makeMessage("assistant", "Of course!"),
      makeMessage("user", "Please write some code."),
      makeMessage("assistant", "Here is your code..."),
    ];

    const summary = (mw as any).buildSummary(messages);
    expect(summary).toContain("User:");
    expect(summary).toContain("Assistant:");
  });

  it("should include tool calls in summary", () => {
    const mw = new SummarizationMiddleware();
    const messages: ChatMessage[] = [
      makeToolCallMessage([
        { id: "tc-1", name: "read_file", arguments: '{"path":"/foo"}' },
        { id: "tc-2", name: "write_file", arguments: '{"path":"/bar"}' },
      ]),
    ];

    const summary = (mw as any).buildSummary(messages);
    expect(summary).toContain("read_file");
    expect(summary).toContain("write_file");
  });

  it("should provide overflow fallback that further reduces content", async () => {
    const mw = new SummarizationMiddleware({
      toolArgCharLimit: 2000,
      preserveRecentMessages: 2,
      maxContextTokens: 128_000,
    });

    const messages: ChatMessage[] = [
      makeMessage("user", "a".repeat(50000)),
      makeMessage("assistant", "b".repeat(50000)),
      makeMessage("user", "recent message"),
      makeMessage("assistant", "recent response"),
    ];

    const result = await mw.handleOverflow("overflow-test", messages, new Error("context_length_exceeded"));

    expect(result.length).toBeLessThanOrEqual(messages.length);
    const totalTokens = result.reduce((sum, m) => sum + estimateTokens(typeof m.content === "string" ? m.content : JSON.stringify(m.content)), 0);
    const originalTokens = messages.reduce((sum, m) => sum + estimateTokens(typeof m.content === "string" ? m.content : JSON.stringify(m.content)), 0);
    expect(totalTokens).toBeLessThan(originalTokens);

    const state = mw.getState("overflow-test");
    expect(state.stats.overflowRetries).toBe(1);
  });

  it("should clear state for a session", () => {
    const mw = new SummarizationMiddleware();
    const state = mw.getState("clear-test");
    state.recordOffload({
      messageId: "msg-1",
      originalRole: "assistant",
      originalContent: "test",
      path: "path",
      reason: "tool-arg-truncation",
    });

    mw.clearState("clear-test");
    const afterState = mw.getState("clear-test");
    expect(afterState.stats.totalOffloads).toBe(0);
  });
});
