import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs/promises";
import * as path from "path";
import { StateGraph } from "../StateGraph.ts";
import { CheckpointManager } from "../CheckpointManager.ts";
import { ThreadStore } from "../ThreadStore.ts";
import {
  createInitialThreadState,
  applyThreadStateUpdate,
  type ThreadState,
  type GraphNode,
  type GraphExecutionContext,
} from "../types.ts";

const TMP_DIR = path.join(process.cwd(), ".agentix", "_test_graph_tmp");

function makeContext(overrides?: Partial<GraphExecutionContext>): GraphExecutionContext {
  return {
    agents: new Map(),
    ...overrides,
  };
}

function makeState(overrides?: Partial<ThreadState>): ThreadState {
  const base = createInitialThreadState("test-thread", "test-session");
  return { ...base, ...overrides };
}

function makeNode(name: string, update: Partial<ThreadState>): GraphNode {
  return {
    name,
    async execute() {
      return update;
    },
  };
}

describe("ThreadState", () => {
  it("creates initial state with defaults", () => {
    const state = createInitialThreadState("t1", "s1");
    expect(state.threadData.threadId).toBe("t1");
    expect(state.threadData.sessionId).toBe("s1");
    expect(state.messages).toEqual([]);
    expect(state.artifacts).toEqual([]);
    expect(state.todos).toEqual([]);
    expect(state.output).toBe("");
  });

  it("creates initial state with messages", () => {
    const msgs = [{ id: "1", role: "user" as const, content: "hello", timestamp: Date.now() }];
    const state = createInitialThreadState("t1", "s1", msgs);
    expect(state.messages).toEqual(msgs);
  });

  it("applies update with reducers", () => {
    const state = createInitialThreadState("t1", "s1");
    const updated = applyThreadStateUpdate(state, {
      messages: [{ id: "1", role: "user" as const, content: "hi", timestamp: Date.now() }],
      output: "result",
    });
    expect(updated.messages).toHaveLength(1);
    expect(updated.output).toBe("result");
  });

  it("merges messages (append reducer)", () => {
    const state = makeState({
      messages: [{ id: "1", role: "user" as const, content: "first", timestamp: 1 }],
    });
    const updated = applyThreadStateUpdate(state, {
      messages: [{ id: "2", role: "assistant" as const, content: "second", timestamp: 2 }],
    });
    expect(updated.messages).toHaveLength(2);
    expect(updated.messages[0]!.content).toBe("first");
    expect(updated.messages[1]!.content).toBe("second");
  });

  it("replaces sandbox (overwrite reducer)", () => {
    const state = makeState({ sandbox: { provider: "local", workingDir: "/tmp" } });
    const updated = applyThreadStateUpdate(state, { sandbox: { provider: "docker" } });
    expect(updated.sandbox.provider).toBe("docker");
    expect(updated.sandbox.workingDir).toBeUndefined();
  });

  it("merges threadData (shallow merge reducer)", () => {
    const state = makeState();
    const updated = applyThreadStateUpdate(state, {
      threadData: { ...state.threadData, activeAgentId: "code-agent", status: "executing" },
    });
    expect(updated.threadData.activeAgentId).toBe("code-agent");
    expect(updated.threadData.status).toBe("executing");
    expect(updated.threadData.threadId).toBe("test-thread");
  });

  it("deduplicates artifacts by path", () => {
    const state = makeState({
      artifacts: [{ path: "a.txt", content: "old", type: "text" as const, timestamp: 1 }],
    });
    const updated = applyThreadStateUpdate(state, {
      artifacts: [
        { path: "a.txt", content: "new", type: "text" as const, timestamp: 2 },
        { path: "b.txt", content: "added", type: "text" as const, timestamp: 3 },
      ],
    });
    expect(updated.artifacts).toHaveLength(2);
    expect(updated.artifacts.find((a) => a.path === "a.txt")!.content).toBe("old");
    expect(updated.artifacts.find((a) => a.path === "b.txt")!.content).toBe("added");
  });

  it("merges todos by id (upsert)", () => {
    const state = makeState({
      todos: [{ id: "t1", text: "task1", status: "pending" as const }],
    });
    const updated = applyThreadStateUpdate(state, {
      todos: [
        { id: "t1", text: "task1 updated", status: "completed" as const },
        { id: "t2", text: "task2", status: "pending" as const },
      ],
    });
    expect(updated.todos).toHaveLength(2);
    expect(updated.todos.find((t) => t.id === "t1")!.status).toBe("completed");
    expect(updated.todos.find((t) => t.id === "t1")!.text).toBe("task1 updated");
  });

  it("skips undefined values in update", () => {
    const state = makeState({ output: "existing" });
    const updated = applyThreadStateUpdate(state, { output: undefined } as any);
    expect(updated.output).toBe("existing");
  });
});

describe("StateGraph", () => {
  it("builds a linear graph and runs it", async () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("a", { output: "from-a" }));
    graph.addNode(makeNode("b", { output: "from-b" }));
    graph.addEdge("a", "b");
    graph.addEdge("b", "__end__");
    graph.setEntryPoint("a");

    const state = createInitialThreadState("t1", "s1");
    const result = await graph.run(state, makeContext());

    expect(result.completed).toBe(true);
    expect(result.finalState.output).toBe("from-b");
    expect(result.finalState.threadData.iteration).toBe(2);
  });

  it("follows conditional edges", async () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("route", { threadData: { activeAgentId: "code-agent", activeIntent: "CODE_GENERATION", routeDecision: null, sessionId: "s1", threadId: "t1", currentNode: "route", iteration: 0, maxIterations: 25, status: "routing", metadata: {} } }));
    graph.addNode(makeNode("execute", { output: "executed" }));
    graph.addNode(makeNode("delegate", { output: "delegated" }));
    graph.addConditionalEdge("route", (s) =>
      s.threadData.activeAgentId === "code-agent" ? "execute" : "delegate"
    );
    graph.addEdge("execute", "__end__");
    graph.addEdge("delegate", "__end__");
    graph.setEntryPoint("route");

    const state = createInitialThreadState("t1", "s1");
    const result = await graph.run(state, makeContext());

    expect(result.completed).toBe(true);
    expect(result.finalState.output).toBe("executed");
  });

  it("follows alternative branch on conditional edge", async () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("route", { threadData: { activeAgentId: "general-agent", activeIntent: "GENERAL_CHAT", routeDecision: null, sessionId: "s1", threadId: "t1", currentNode: "route", iteration: 0, maxIterations: 25, status: "routing", metadata: {} } }));
    graph.addNode(makeNode("execute", { output: "executed" }));
    graph.addNode(makeNode("delegate", { output: "delegated" }));
    graph.addConditionalEdge("route", (s) =>
      s.threadData.activeAgentId === "code-agent" ? "execute" : "delegate"
    );
    graph.addEdge("execute", "__end__");
    graph.addEdge("delegate", "__end__");
    graph.setEntryPoint("route");

    const state = createInitialThreadState("t1", "s1");
    const result = await graph.run(state, makeContext());

    expect(result.completed).toBe(true);
    expect(result.finalState.output).toBe("delegated");
  });

  it("supports multi-step graph with loop", async () => {
    let counter = 0;
    const incrementNode: GraphNode = {
      name: "increment",
      async execute(state) {
        counter++;
        if (counter >= 3) {
          return { threadData: { ...state.threadData, status: "completed" } };
        }
        return { threadData: { ...state.threadData } };
      },
    };

    const graph = new StateGraph();
    graph.addNode(incrementNode);
    graph.addConditionalEdge("increment", (s) =>
      s.threadData.status === "completed" ? "__end__" : "increment"
    );
    graph.setEntryPoint("increment");

    const state = createInitialThreadState("t1", "s1");
    const result = await graph.run(state, makeContext());

    expect(result.completed).toBe(true);
    expect(counter).toBe(3);
  });

  it("respects max iterations", async () => {
    const loopNode: GraphNode = {
      name: "loop",
      async execute(state) {
        return { threadData: { ...state.threadData } };
      },
    };

    const graph = new StateGraph();
    graph.addNode(loopNode);
    graph.addEdge("loop", "loop");
    graph.setEntryPoint("loop");

    const state = createInitialThreadState("t1", "s1");
    state.threadData.maxIterations = 5;
    const result = await graph.run(state, makeContext());

    expect(result.completed).toBe(false);
    expect(result.finalState.threadData.iteration).toBe(5);
    expect(result.finalState.threadData.status).toBe("error");
  });

  it("handles abort signal", async () => {
    const controller = new AbortController();
    controller.abort();

    const graph = new StateGraph();
    graph.addNode(makeNode("a", { output: "done" }));
    graph.addEdge("a", "__end__");
    graph.setEntryPoint("a");

    const state = createInitialThreadState("t1", "s1");
    const result = await graph.run(state, makeContext({ signal: controller.signal }));

    expect(result.interruptedAt).toBe("a");
    expect(result.finalState.threadData.status).toBe("interrupted");
  });

  it("validates graph structure", () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("a", {}));
    graph.setEntryPoint("a");
    const errors = graph.validate();
    expect(errors).toContain('Node "a" has no outgoing edge');
  });

  it("throws on duplicate node", () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("a", {}));
    expect(() => graph.addNode(makeNode("a", {}))).toThrow(/already exists/);
  });

  it("throws on duplicate edge", () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("a", {}));
    graph.addEdge("a", "__end__");
    expect(() => graph.addEdge("a", "__end__")).toThrow(/already defined/);
  });

  it("throws on missing entry point", async () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("a", {}));
    graph.addEdge("a", "__end__");
    await expect(graph.run(createInitialThreadState("t1", "s1"), makeContext())).rejects.toThrow(
      /Entry point/
    );
  });

  it("throws on missing node during execution", async () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("a", {}));
    graph.addEdge("a", "nonexistent");
    graph.setEntryPoint("a");
    await expect(graph.run(createInitialThreadState("t1", "s1"), makeContext())).rejects.toThrow(
      /not found/
    );
  });

  it("returns node names and edge map", () => {
    const graph = new StateGraph();
    graph.addNode(makeNode("a", {}));
    graph.addNode(makeNode("b", {}));
    graph.addEdge("a", "b");
    graph.addEdge("b", "__end__");
    graph.setEntryPoint("a");

    expect(graph.getNodeNames()).toEqual(["a", "b"]);
    expect(graph.getEntryPoint()).toBe("a");
    expect(graph.getEdgeMap().size).toBe(2);
  });
});

describe("CheckpointManager", () => {
  let checkpointDir: string;
  let cm: CheckpointManager;

  beforeEach(async () => {
    checkpointDir = path.join(TMP_DIR, `cp-${Date.now()}`);
    cm = new CheckpointManager(checkpointDir);
    await fs.mkdir(checkpointDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(checkpointDir, { recursive: true, force: true }).catch(() => {});
  });

  it("saves and loads a checkpoint", async () => {
    const state = createInitialThreadState("thread-1", "session-1");
    state.output = "hello";

    await cm.save(state, "route");
    const loaded = await cm.loadLatest("thread-1");

    expect(loaded).not.toBeNull();
    expect(loaded!.nodeName).toBe("route");
    expect(loaded!.state.output).toBe("hello");
    expect(loaded!.state.threadData.threadId).toBe("thread-1");
  });

  it("loads latest checkpoint when multiple exist", async () => {
    const state = createInitialThreadState("thread-2", "session-2");

    state.threadData.iteration = 0;
    await cm.save(state, "route");

    state.threadData.iteration = 1;
    state.output = "after-execute";
    await cm.save(state, "execute");

    const latest = await cm.loadLatest("thread-2");
    expect(latest!.nodeName).toBe("execute");
    expect(latest!.iteration).toBe(1);
  });

  it("loads checkpoint at specific node", async () => {
    const state = createInitialThreadState("thread-3", "session-3");

    state.threadData.iteration = 0;
    await cm.save(state, "route");

    state.threadData.iteration = 1;
    await cm.save(state, "execute");

    const atRoute = await cm.loadAtNode("thread-3", "route");
    expect(atRoute).not.toBeNull();
    expect(atRoute!.nodeName).toBe("route");
  });

  it("loads all checkpoints", async () => {
    const state = createInitialThreadState("thread-4", "session-4");

    state.threadData.iteration = 0;
    await cm.save(state, "route");

    state.threadData.iteration = 1;
    await cm.save(state, "execute");

    const all = await cm.loadAll("thread-4");
    expect(all).toHaveLength(2);
  });

  it("returns null when no checkpoints exist", async () => {
    const loaded = await cm.loadLatest("nonexistent");
    expect(loaded).toBeNull();
  });

  it("deletes all checkpoints for a thread", async () => {
    const state = createInitialThreadState("thread-5", "session-5");
    await cm.save(state, "route");
    await cm.deleteAll("thread-5");
    const loaded = await cm.loadLatest("thread-5");
    expect(loaded).toBeNull();
  });

  it("nullifies tools in serialized state (non-serializable)", async () => {
    const state = createInitialThreadState("thread-6", "session-6");
    (state as any).tools = { some: "value" };

    await cm.save(state, "route");
    const loaded = await cm.loadLatest("thread-6");
    expect(loaded!.state.tools).toBeNull();
  });
});

describe("ThreadStore", () => {
  let storeDir: string;
  let store: ThreadStore;

  beforeEach(async () => {
    storeDir = path.join(TMP_DIR, `ts-${Date.now()}`);
    store = new ThreadStore(storeDir);
    await store.init();
  });

  afterEach(async () => {
    await fs.rm(storeDir, { recursive: true, force: true }).catch(() => {});
  });

  it("creates and retrieves a thread", async () => {
    const meta = await store.create("t1", "s1", "Test Thread");
    expect(meta.threadId).toBe("t1");
    expect(meta.label).toBe("Test Thread");
    expect(meta.status).toBe("idle");

    const loaded = await store.get("t1");
    expect(loaded!.threadId).toBe("t1");
  });

  it("lists threads sorted by update time", async () => {
    await store.create("t1", "s1");
    await store.create("t2", "s2");
    const list = await store.list();
    expect(list).toHaveLength(2);
  });

  it("filters threads by status", async () => {
    await store.create("t1", "s1");
    await store.create("t2", "s2");
    await store.update("t1", { status: "interrupted" });

    const interrupted = await store.list({ status: "interrupted" });
    expect(interrupted).toHaveLength(1);
    expect(interrupted[0]!.threadId).toBe("t1");
  });

  it("updates thread metadata", async () => {
    await store.create("t1", "s1");
    const updated = await store.update("t1", { status: "executing", currentNode: "execute" });
    expect(updated!.status).toBe("executing");
    expect(updated!.currentNode).toBe("execute");
  });

  it("deletes a thread", async () => {
    await store.create("t1", "s1");
    const deleted = await store.delete("t1");
    expect(deleted).toBe(true);
    const loaded = await store.get("t1");
    expect(loaded).toBeNull();
  });

  it("returns false when deleting nonexistent thread", async () => {
    const deleted = await store.delete("nonexistent");
    expect(deleted).toBe(false);
  });

  it("gets resumable threads", async () => {
    await store.create("t1", "s1");
    await store.create("t2", "s2");
    await store.update("t1", { status: "interrupted" });

    const resumable = await store.getResumable();
    expect(resumable).toHaveLength(1);
    expect(resumable[0]!.threadId).toBe("t1");
  });

  it("updates from ThreadState", async () => {
    await store.create("t1", "s1");
    const state = createInitialThreadState("t1", "s1");
    state.threadData.status = "executing";
    state.threadData.currentNode = "execute";
    state.messages = [{ id: "1", role: "user" as const, content: "hi", timestamp: Date.now() }];

    await store.updateFromState(state);
    const meta = await store.get("t1");
    expect(meta!.status).toBe("executing");
    expect(meta!.currentNode).toBe("execute");
    expect(meta!.messageCount).toBe(1);
  });

  it("persists across store instances", async () => {
    await store.create("t1", "s1");
    await store.update("t1", { status: "executing" });

    const store2 = new ThreadStore(storeDir);
    await store2.init();
    const loaded = await store2.get("t1");
    expect(loaded!.status).toBe("executing");
  });
});

describe("StateGraph with checkpointing", () => {
  let checkpointDir: string;
  let storeDir: string;
  let cm: CheckpointManager;
  let store: ThreadStore;

  beforeEach(async () => {
    checkpointDir = path.join(TMP_DIR, `cp-int-${Date.now()}`);
    storeDir = path.join(TMP_DIR, `ts-int-${Date.now()}`);
    cm = new CheckpointManager(checkpointDir);
    store = new ThreadStore(storeDir);
    await fs.mkdir(checkpointDir, { recursive: true });
    await store.init();
  });

  afterEach(async () => {
    await fs.rm(checkpointDir, { recursive: true, force: true }).catch(() => {});
    await fs.rm(storeDir, { recursive: true, force: true }).catch(() => {});
  });

  it("saves checkpoints after each node", async () => {
    const graph = new StateGraph(cm, store);
    graph.addNode(makeNode("a", { output: "from-a" }));
    graph.addNode(makeNode("b", { output: "from-b" }));
    graph.addEdge("a", "b");
    graph.addEdge("b", "__end__");
    graph.setEntryPoint("a");

    await store.create("t1", "s1");
    const state = createInitialThreadState("t1", "s1");
    const result = await graph.run(state, makeContext());

    expect(result.checkpoints).toHaveLength(2);
    expect(result.checkpoints[0]!.nodeName).toBe("a");
    expect(result.checkpoints[1]!.nodeName).toBe("b");
  });

  it("resumes from last checkpoint", async () => {
    const graph = new StateGraph(cm, store);
    graph.addNode(makeNode("a", { output: "from-a" }));
    graph.addNode(makeNode("b", { output: "from-b" }));
    graph.addEdge("a", "b");
    graph.addEdge("b", "__end__");
    graph.setEntryPoint("a");

    await store.create("t1", "s1");
    const state = createInitialThreadState("t1", "s1");
    await graph.run(state, makeContext());

    const result = await graph.resume("t1", makeContext());
    expect(result.completed).toBe(true);
    expect(result.finalState.output).toBe("from-b");
  });

  it("throws when resuming without checkpoint manager", async () => {
    const graph = new StateGraph();
    await expect(graph.resume("t1", makeContext())).rejects.toThrow(/CheckpointManager/);
  });

  it("throws when resuming with no checkpoints", async () => {
    const graph = new StateGraph(cm, store);
    await expect(graph.resume("nonexistent", makeContext())).rejects.toThrow(/No checkpoint/);
  });
});
