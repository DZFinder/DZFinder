import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs/promises";
import path from "path";
import { DeltaStatePersistence, type DeltaPersistenceConfig } from "../memory/DeltaStatePersistence.ts";
import type { SessionState } from "../memory/MemoryStructure.ts";

const TEST_DIR = path.join(process.env.TEMP ?? "/tmp", "agentix-delta-test-" + Date.now());

function makeSession(sessionId: string, overrides?: Partial<SessionState>): SessionState {
  return {
    sessionId,
    currentPhase: undefined,
    phase: undefined,
    activeAgent: undefined,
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

describe("DeltaStatePersistence", () => {
  let persistence: DeltaStatePersistence;

  beforeEach(() => {
    persistence = new DeltaStatePersistence({
      baseDir: TEST_DIR,
      snapshotInterval: 5,
      maxDeltasPerSnapshot: 50,
    });
  });

  afterEach(async () => {
    await persistence.dispose();
    try {
      await fs.rm(TEST_DIR, { recursive: true, force: true });
    } catch {}
  });

  it("should initialize with no state", async () => {
    await persistence.initialize();
    const state = await persistence.getCurrentState();
    expect(state).toBeNull();
  });

  it("should record changes as deltas", async () => {
    await persistence.initialize();

    await persistence.recordChange(1, { activeAgent: "code-agent" });
    await persistence.recordChange(2, { phase: "CODE_GENERATION" });

    const state = await persistence.getCurrentState();
    expect(state).not.toBeNull();
    expect(state!.activeAgent).toBe("code-agent");
    expect(state!.phase).toBe("CODE_GENERATION");
  });

  it("should accumulate completed tasks across deltas", async () => {
    await persistence.initialize();

    await persistence.recordChange(1, { completedTasks: ["task-a"] });
    await persistence.recordChange(2, { completedTasks: ["task-b"] });

    const state = await persistence.getCurrentState();
    expect(state!.completedTasks).toContain("task-a");
    expect(state!.completedTasks).toContain("task-b");
  });

  it("should take a snapshot at the configured interval", async () => {
    await persistence.initialize();

    for (let i = 1; i <= 5; i++) {
      await persistence.recordChange(i, { activeAgent: `agent-${i}` });
    }

    const state = await persistence.getCurrentState();
    expect(state!.activeAgent).toBe("agent-5");
    expect(persistence.isDirty).toBe(false);
  });

  it("should restore state from snapshot and deltas", async () => {
    await persistence.initialize();

    await persistence.recordChange(1, { activeAgent: "agent-1" });
    await persistence.recordChange(2, { completedTasks: ["task-1"] });
    await persistence.recordChange(3, { phase: "CODE_GENERATION" });
    await persistence.forceFlush();

    const persistence2 = new DeltaStatePersistence({
      baseDir: TEST_DIR,
      snapshotInterval: 5,
      maxDeltasPerSnapshot: 50,
    });
    await persistence2.initialize();

    const state = await persistence2.getCurrentState();
    expect(state).not.toBeNull();
    expect(state!.activeAgent).toBe("agent-1");
    expect(state!.completedTasks).toContain("task-1");
    expect(state!.phase).toBe("CODE_GENERATION");

    await persistence2.dispose();
  });

  it("should track step counter", async () => {
    await persistence.initialize();

    await persistence.recordChange(1, {});
    await persistence.recordChange(2, {});
    await persistence.recordChange(3, {});

    expect(persistence.stepCounter).toBe(3);
  });

  it("should handle force flush", async () => {
    await persistence.initialize();

    await persistence.recordChange(1, { activeAgent: "test" });
    await persistence.forceFlush();

    expect(persistence.pendingDeltaCount).toBe(0);
  });

  it("should restore to a specific step", async () => {
    await persistence.initialize();

    await persistence.recordChange(1, { activeAgent: "agent-1" });
    await persistence.recordChange(2, { activeAgent: "agent-2" });
    await persistence.recordChange(3, { activeAgent: "agent-3" });
    await persistence.forceFlush();

    const restored = await persistence.restoreState(2);
    expect(restored).not.toBeNull();
    expect(restored!.activeAgent).toBe("agent-2");
  });

  it("should handle empty delta gracefully", async () => {
    await persistence.initialize();

    const state = await persistence.getCurrentState();
    expect(state).toBeNull();
  });

  it("should persist decisions across deltas", async () => {
    await persistence.initialize();

    await persistence.recordChange(1, {
      decisions: [{ decision: "use-fastapi", rationale: "better async support", timestamp: Date.now() }],
    });

    const state = await persistence.getCurrentState();
    expect(state!.decisions).toHaveLength(1);
    expect(state!.decisions[0]!.decision).toBe("use-fastapi");
  });

  it("should persist artifacts across deltas", async () => {
    await persistence.initialize();

    await persistence.recordChange(1, {
      artifacts: [{ path: "/output/main.py", description: "Main application", timestamp: Date.now() }],
    });

    const state = await persistence.getCurrentState();
    expect(state!.artifacts).toHaveLength(1);
    expect(state!.artifacts[0]!.path).toBe("/output/main.py");
  });
});
