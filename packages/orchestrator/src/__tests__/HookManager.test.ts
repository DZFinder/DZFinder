import { describe, it, expect, vi, beforeEach } from "vitest";
import { HookManager } from "../hooks/HookManager.ts";
import type { HookContext } from "../hooks/HookManager.ts";

describe("HookManager", () => {
  let manager: HookManager;

  beforeEach(() => {
    manager = new HookManager();
  });

  it("should register and emit hooks", async () => {
    const handler = vi.fn();
    manager.register({
      id: "test-hook",
      event: "session:start",
      handler,
    });

    const ctx: HookContext = {
      sessionId: "test-123",
      event: "session:start",
      timestamp: Date.now(),
    };

    await manager.emit(ctx);
    expect(handler).toHaveBeenCalledWith(ctx);
  });

  it("should respect priority order", async () => {
    const order: number[] = [];

    manager.register({
      id: "low",
      event: "session:start",
      priority: 100,
      handler: () => { order.push(100); },
    });

    manager.register({
      id: "high",
      event: "session:start",
      priority: 10,
      handler: () => { order.push(10); },
    });

    manager.register({
      id: "medium",
      event: "session:start",
      priority: 50,
      handler: () => { order.push(50); },
    });

    await manager.emit({
      sessionId: "test",
      event: "session:start",
      timestamp: Date.now(),
    });

    expect(order).toEqual([10, 50, 100]);
  });

  it("should unregister hooks", async () => {
    const handler = vi.fn();
    manager.register({
      id: "removable",
      event: "session:start",
      handler,
    });

    manager.unregister("removable");

    await manager.emit({
      sessionId: "test",
      event: "session:start",
      timestamp: Date.now(),
    });

    expect(handler).not.toHaveBeenCalled();
  });

  it("should handle hook errors gracefully", async () => {
    const errorHandler = vi.fn(() => { throw new Error("test error"); });
    const successHandler = vi.fn();

    manager.register({
      id: "error-hook",
      event: "session:start",
      priority: 10,
      handler: errorHandler,
    });

    manager.register({
      id: "success-hook",
      event: "session:start",
      priority: 20,
      handler: successHandler,
    });

    // Should not throw
    await manager.emit({
      sessionId: "test",
      event: "session:start",
      timestamp: Date.now(),
    });

    expect(errorHandler).toHaveBeenCalled();
    expect(successHandler).toHaveBeenCalled();
  });
});
