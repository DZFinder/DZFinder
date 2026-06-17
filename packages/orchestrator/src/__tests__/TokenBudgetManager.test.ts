import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { TokenBudgetManager, estimateTokens } from "../context/TokenBudgetManager.ts";

describe("TokenBudgetManager", () => {
  let manager: TokenBudgetManager;

  beforeEach(() => {
    manager = new TokenBudgetManager({
      maxContextTokens: 10000,
      outputReserve: 1000,
      systemReserve: 500,
    });
  });

  describe("estimateTokens", () => {
    it("should estimate tokens roughly 4 chars per token", () => {
      expect(estimateTokens("hello")).toBe(2); // 5 chars -> 2 tokens
      expect(estimateTokens("hello world")).toBe(3); // 11 chars -> 3 tokens
    });
  });

  describe("calculateBudget", () => {
    it("should calculate available tokens correctly", () => {
      const budget = manager.calculateBudget(1000);
      
      expect(budget.maxTokens).toBe(10000);
      expect(budget.reservedForOutput).toBe(1000);
      expect(budget.reservedForSystem).toBe(500);
      expect(budget.usedTokens).toBe(1000);
      expect(budget.availableTokens).toBe(7500); // 10000 - 1000 - 500 - 1000
    });

    it("should not return negative available tokens", () => {
      const budget = manager.calculateBudget(20000);
      expect(budget.availableTokens).toBe(0);
    });
  });

  describe("allocateBudget", () => {
    it("should allocate budget proportionally", () => {
      const allocation = manager.allocateBudget(10000);
      
      expect(allocation.systemPrompt).toBe(500);
      expect(allocation.conversation).toBeGreaterThan(0);
      expect(allocation.skills).toBeGreaterThan(0);
      expect(allocation.rules).toBeGreaterThan(0);
      expect(allocation.memory).toBeGreaterThan(0);
      expect(allocation.tools).toBeGreaterThan(0);
    });
  });

  describe("trimMessages", () => {
    it("should always keep the last message", () => {
      const messages = [
        { id: "1", role: "user" as const, content: "first", timestamp: 1 },
        { id: "2", role: "assistant" as const, content: "second", timestamp: 2 },
        { id: "3", role: "user" as const, content: "last", timestamp: 3 },
      ];

      const trimmed = manager.trimMessages(messages, 5);
      expect(trimmed[trimmed.length - 1]?.content).toBe("last");
    });

    it("should add truncation marker when trimming", () => {
      const longMessage = "x".repeat(1000);
      const messages = [
        { id: "1", role: "user" as const, content: longMessage, timestamp: 1 },
        { id: "2", role: "user" as const, content: "last", timestamp: 2 },
      ];

      const trimmed = manager.trimMessages(messages, 10);
      expect(trimmed.some(m => (typeof m.content === "string" ? m.content : JSON.stringify(m.content)).includes("truncated"))).toBe(true);
    });
  });

  describe("compressContent", () => {
    it("should return content unchanged if under budget", () => {
      const content = "short content";
      expect(manager.compressContent(content, 100)).toBe(content);
    });

    it("should compress whitespace first", () => {
      // "lots   of    spaces" = 19 chars = ~5 tokens
      // "lots of spaces" = 14 chars = ~4 tokens
      // Use budget of 4 tokens - forces compression but not truncation
      const content = "lots   of    spaces";
      const compressed = manager.compressContent(content, 4);
      expect(compressed).toBe("lots of spaces");
    });

    it("should truncate if still too long", () => {
      const content = "x".repeat(1000);
      const compressed = manager.compressContent(content, 50);
      expect(compressed.includes("[truncated]")).toBe(true);
    });
  });
});
