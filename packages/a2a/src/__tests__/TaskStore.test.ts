import { describe, it, expect } from "vitest";
import { TaskStore } from "../TaskStore.ts";
import type { Task } from "../types.ts";

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    kind: "task",
    id: "task-1",
    contextId: "ctx-1",
    status: { state: "submitted", timestamp: new Date().toISOString() },
    ...overrides,
  };
}

describe("TaskStore", () => {
  it("create stores a task and returns an AbortController", () => {
    const store = new TaskStore();
    const task = makeTask();
    const ac = store.create(task);

    expect(ac).toBeInstanceOf(AbortController);
    expect(store.get("task-1")).toEqual(task);
  });

  it("get returns the task", () => {
    const store = new TaskStore();
    const task = makeTask({ id: "abc" });
    store.create(task);

    expect(store.get("abc")).toEqual(task);
  });

  it("get with unknown id returns undefined", () => {
    const store = new TaskStore();

    expect(store.get("nonexistent")).toBeUndefined();
  });

  it("update patches task fields", () => {
    const store = new TaskStore();
    const task = makeTask({ id: "t1" });
    store.create(task);

    const updated = store.update("t1", { contextId: "new-ctx" });

    expect(updated?.contextId).toBe("new-ctx");
    expect(store.get("t1")?.contextId).toBe("new-ctx");
  });

  it("updateState changes state and timestamp", () => {
    const store = new TaskStore();
    const oldTs = new Date(Date.now() - 1000).toISOString();
    const task = makeTask({ id: "t1", status: { state: "submitted", timestamp: oldTs } });
    store.create(task);

    const updated = store.updateState("t1", "working");

    expect(updated?.status.state).toBe("working");
    expect(updated?.status.timestamp).not.toBe(oldTs);
  });

  it("cancel aborts the controller and sets state to canceled", () => {
    const store = new TaskStore();
    const task = makeTask({ id: "t1" });
    const ac = store.create(task);

    const result = store.cancel("t1");

    expect(result).toBe(true);
    expect(ac.signal.aborted).toBe(true);
    expect(store.get("t1")?.status.state).toBe("canceled");
  });

  it("cancel with unknown id returns false", () => {
    const store = new TaskStore();

    expect(store.cancel("nonexistent")).toBe(false);
  });

  it("getAbortSignal returns the signal", () => {
    const store = new TaskStore();
    const task = makeTask({ id: "t1" });
    const ac = store.create(task);

    expect(store.getAbortSignal("t1")).toBe(ac.signal);
  });

  it("evictOlderThan removes terminal tasks older than threshold but keeps non-terminal and recent terminal tasks", () => {
    const store = new TaskStore();
    const old = new Date(Date.now() - 200_000).toISOString();
    const recent = new Date(Date.now() - 100).toISOString();

    const terminalOld = makeTask({ id: "old-completed", status: { state: "completed", timestamp: old } });
    const terminalRecent = makeTask({ id: "recent-failed", status: { state: "failed", timestamp: recent } });
    const nonTerminal = makeTask({ id: "working-task", status: { state: "working", timestamp: old } });

    store.create(terminalOld);
    store.create(terminalRecent);
    store.create(nonTerminal);

    store.evictOlderThan(60_000);

    expect(store.get("old-completed")).toBeUndefined();
    expect(store.get("recent-failed")).toBeDefined();
    expect(store.get("working-task")).toBeDefined();
  });
});
