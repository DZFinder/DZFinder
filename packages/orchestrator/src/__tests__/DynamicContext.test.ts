import { describe, it, expect, beforeEach } from "vitest";
import { DynamicContextMiddleware } from "../middleware/DynamicContextMiddleware.ts";
import { BaseAgent, type DynamicContextOptions } from "../agents/BaseAgent.ts";
import type { AgentCapability, AgentRequest } from "../types.ts";
import type { Token, InferenceProvider } from "@agentix/inference";
import type { SessionState } from "../memory/MemoryStructure.ts";
import { MemoryManager } from "../memory/MemoryManager.ts";
import { MemoryStorage } from "../memory/MemoryStorage.ts";

class TestAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "test-agent",
    name: "Test Agent",
    description: "Test",
    intents: ["GENERAL_CHAT"],
  };

  protected getRolePrompt(): string {
    return "You are a test agent.";
  }

  async *execute(_request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    yield { text: "test", isFinal: true };
  }
}

function makeProvider(): InferenceProvider {
  return {
    id: "test",
    backend: "wasm" as const,
    load: async () => {},
    unload: async () => {},
    generate: async function* () { yield { text: "", isFinal: true }; },
    abort: () => {},
    isLoaded: () => false,
    getMetrics: () => ({ tps: 0, totalTokens: 0, inputTokens: 0, outputTokens: 0, modelId: "test", elapsedMs: 0, loadTimeMs: 0, backend: "wasm" as const, dtype: "q4" }),
  };
}

function makeContinuity(overrides?: Partial<SessionState>): SessionState {
  return {
    sessionId: "s1",
    completedTasks: [],
    activeTasks: [],
    pendingTasks: [],
    decisions: [],
    openQuestions: [],
    artifacts: [],
    lastUpdated: Date.now(),
    ...overrides,
  };
}

describe("BaseAgent.buildStaticSystemPrompt", () => {
  const agent = new TestAgent(makeProvider());

  it("returns role prompt only when no skills or rules", () => {
    const request: AgentRequest = {
      messages: [],
      intent: "GENERAL_CHAT",
      config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
    };
    const prompt = agent.buildStaticSystemPrompt(request);
    expect(prompt).toBe("You are a test agent.");
  });

  it("includes skill metadata XML when skills are provided", () => {
    const request: AgentRequest = {
      messages: [],
      intent: "GENERAL_CHAT",
      config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
      skills: [{ name: "my-skill", description: "Test", domain: "code", origin: "agentix", tags: ["test"], subdomain: "", body: "body", location: "/mnt/skills/code/my-skill/SKILL.md" }],
    };
    const prompt = agent.buildStaticSystemPrompt(request);
    expect(prompt).toContain("You are a test agent.");
    expect(prompt).toContain("<available_skills>");
    expect(prompt).toContain("**my-skill**");
    expect(prompt).not.toContain("body");
  });

  it("includes rules when provided", () => {
    const request: AgentRequest = {
      messages: [],
      intent: "GENERAL_CHAT",
      config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
      rules: [{ name: "ts-rules", language: "typescript", paths: ["**/*.ts"], body: "Use strict mode." }],
    };
    const prompt = agent.buildStaticSystemPrompt(request);
    expect(prompt).toContain("Active Rules");
    expect(prompt).toContain("Use strict mode.");
  });

  it("is stable across different sessions with same config", () => {
    const request1: AgentRequest = {
      messages: [],
      intent: "GENERAL_CHAT",
      config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
      skills: [{ name: "my-skill", description: "Test", domain: "code", origin: "agentix", tags: ["test"], subdomain: "", body: "body", location: "/mnt/skills/code/my-skill/SKILL.md" }],
    };
    const request2: AgentRequest = {
      messages: [],
      intent: "CODE_GENERATION",
      config: { max_new_tokens: 200, temperature: 0.5, top_p: 0.8, top_k: 40, repetition_penalty: 1.0, do_sample: false },
      skills: [{ name: "my-skill", description: "Test", domain: "code", origin: "agentix", tags: ["test"], subdomain: "", body: "body", location: "/mnt/skills/code/my-skill/SKILL.md" }],
    };
    const prompt1 = agent.buildStaticSystemPrompt(request1);
    const prompt2 = agent.buildStaticSystemPrompt(request2);
    expect(prompt1).toBe(prompt2);
  });

  it("is byte-identical for same agent+config combo", () => {
    const makeRequest = (): AgentRequest => ({
      messages: [],
      intent: "GENERAL_CHAT",
      config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
    });
    const prompts = Array.from({ length: 5 }, () => agent.buildStaticSystemPrompt(makeRequest()));
    const unique = new Set(prompts);
    expect(unique.size).toBe(1);
  });
});

describe("BaseAgent.buildDynamicContext", () => {
  const agent = new TestAgent(makeProvider());

  it("includes current date", () => {
    const ctx = agent.buildDynamicContext();
    expect(ctx).toMatch(/Current date: \d{4}-\d{2}-\d{2}/);
  });

  it("includes memory summary when provided", () => {
    const ctx = agent.buildDynamicContext({ memorySummary: "User prefers dark mode" });
    expect(ctx).toContain("User memory: User prefers dark mode");
  });

  it("includes continuity session context", () => {
    const continuity = makeContinuity({
      activeAgent: "code-agent",
      currentPhase: "CODE_GENERATION",
      activeTasks: ["writing function"],
    });
    const ctx = agent.buildDynamicContext({ continuity });
    expect(ctx).toContain("Active agent: code-agent");
    expect(ctx).toContain("Phase: CODE_GENERATION");
    expect(ctx).toContain("Active tasks: writing function");
  });

  it("omits continuity when no active state", () => {
    const continuity = makeContinuity();
    const ctx = agent.buildDynamicContext({ continuity });
    expect(ctx).not.toContain("Session context");
  });
});

describe("BaseAgent.formatSystemReminder", () => {
  it("wraps content in system-reminder tags", () => {
    const result = BaseAgent.formatSystemReminder("Current date: 2026-06-06");
    expect(result).toBe("<system-reminder>\nCurrent date: 2026-06-06\n</system-reminder>");
  });

  it("returns empty string for empty content", () => {
    expect(BaseAgent.formatSystemReminder("")).toBe("");
  });
});

describe("DynamicContextMiddleware", () => {
  const testStorage = new MemoryStorage("test", "test");
  const testMemoryManager = new MemoryManager(testStorage);
  const middleware = new DynamicContextMiddleware(testMemoryManager);

  function makeCtx(messages: any[] = [], continuity?: SessionState) {
    return {
      sessionId: "test",
      request: {
        messages,
        config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
      },
      decision: null,
      agent: null,
      intent: null,
      skills: [],
      rules: [],
      tools: null as any,
      collectedOutput: "",
      hooks: null as any,
      continuity: continuity ?? null,
      metadata: {} as Record<string, unknown>,
      abortController: new AbortController(),
      middlewares: [],
      agentDid: null,
      agentIdentity: null,
      auditLog: null,
    };
  }

  it("injects system-reminder into first user message", async () => {
    const ctx = makeCtx([
      { id: "1", role: "user", content: "Hello", timestamp: Date.now() },
    ]);
    let nextCalled = false;
    await middleware.handle(ctx, async () => { nextCalled = true; });

    expect(nextCalled).toBe(true);
    expect(ctx.metadata.dynamicContextInjected).toBe(true);
    const firstUser = ctx.request.messages.find((m: any) => m.role === "user")!;
    expect(firstUser.content).toContain("<system-reminder>");
    expect(firstUser.content).toContain("Current date:");
    expect(firstUser.content).toContain("Hello");
  });

  it("preserves original user content after the reminder", async () => {
    const ctx = makeCtx([
      { id: "1", role: "user", content: "My question", timestamp: Date.now() },
    ]);
    await middleware.handle(ctx, async () => {});

    const userMsg = ctx.request.messages.find((m: any) => m.role === "user")!;
    expect(userMsg.content).toContain("My question");
    expect(userMsg.content.endsWith("My question")).toBe(true);
  });

  it("skips injection when no user messages", async () => {
    const ctx = makeCtx([
      { id: "1", role: "system", content: "sys", timestamp: Date.now() },
    ]);
    await middleware.handle(ctx, async () => {});
    expect(ctx.metadata.dynamicContextInjected).toBeUndefined();
  });

  it("skips injection when no messages at all", async () => {
    const ctx = makeCtx([]);
    await middleware.handle(ctx, async () => {});
    expect(ctx.metadata.dynamicContextInjected).toBeUndefined();
  });

  it("injects continuity context when available", async () => {
    const continuity = makeContinuity({
      activeAgent: "code-agent",
      currentPhase: "CODE_GENERATION",
    });
    const ctx = makeCtx(
      [{ id: "1", role: "user", content: "Hi", timestamp: Date.now() }],
      continuity,
    );
    await middleware.handle(ctx, async () => {});

    const userMsg = ctx.request.messages.find((m: any) => m.role === "user")!;
    expect(userMsg.content).toContain("Active agent: code-agent");
    expect(userMsg.content).toContain("Phase: CODE_GENERATION");
  });
});

describe("System prompt hash stability", () => {
  const agent = new TestAgent(makeProvider());

  it("same config produces same hash across calls", () => {
    const request: AgentRequest = {
      messages: [],
      intent: "GENERAL_CHAT",
      config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
    };
    const hashes = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const prompt = agent.buildStaticSystemPrompt(request);
      let hash = 0;
      for (let j = 0; j < prompt.length; j++) {
        hash = ((hash << 5) - hash) + prompt.charCodeAt(j);
        hash |= 0;
      }
      hashes.add(`sha0-${Math.abs(hash).toString(16).padStart(8, "0")}`);
    }
    expect(hashes.size).toBe(1);
  });

  it("different skills produce different hashes", () => {
    const request1: AgentRequest = {
      messages: [],
      intent: "GENERAL_CHAT",
      config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
      skills: [{ name: "skill-a", description: "A", domain: "code", origin: "agentix", tags: ["a"], subdomain: "", body: "a" }],
    };
    const request2: AgentRequest = {
      messages: [],
      intent: "GENERAL_CHAT",
      config: { max_new_tokens: 100, temperature: 0.7, top_p: 0.9, top_k: 50, repetition_penalty: 1.1, do_sample: true },
      skills: [{ name: "skill-b", description: "B", domain: "security", origin: "agentix", tags: ["b"], subdomain: "", body: "b" }],
    };
    const p1 = agent.buildStaticSystemPrompt(request1);
    const p2 = agent.buildStaticSystemPrompt(request2);
    expect(p1).not.toBe(p2);
  });
});
