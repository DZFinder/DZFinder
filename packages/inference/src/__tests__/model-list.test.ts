import { describe, it, expect } from "vitest";
import {
  estimateCost,
  estimateCO2g,
  MODEL_PRICING,
  MODEL_CO2_G_PER_M_TOKENS,
  MODEL_LIST,
  DEFAULT_MODEL_ID,
  DEFAULT_DTYPE,
} from "../model-list.ts";

describe("estimateCost", () => {
  it("returns correct cost for a known model", () => {
    const cost = estimateCost("azure-gpt-4o", 1_000_000, 1_000_000);
    expect(cost).toBeCloseTo(12.50, 2);
  });

  it("returns 0 for zero tokens", () => {
    const cost = estimateCost("azure-gpt-4o", 0, 0);
    expect(cost).toBe(0);
  });

  it("returns null for unknown model", () => {
    expect(estimateCost("nonexistent-model", 100, 100)).toBeNull();
  });

  it("calculates accurately with known pricing (azure-gpt-4o: input 2.50, output 10.00)", () => {
    const cost = estimateCost("azure-gpt-4o", 500_000, 200_000);
    expect(cost).toBeCloseTo((0.5 * 2.5) + (0.2 * 10.0), 4);
  });
});

describe("estimateCO2g", () => {
  it("returns a number for a known model", () => {
    const co2 = estimateCO2g("azure-gpt-4o", 1_000_000);
    expect(co2).toBe(900);
  });

  it("returns null for unknown model", () => {
    expect(estimateCO2g("nonexistent-model", 1_000)).toBeNull();
  });

  it("returns 0 for zero tokens", () => {
    expect(estimateCO2g("azure-gpt-4o", 0)).toBe(0);
  });
});

describe("MODEL_PRICING", () => {
  it("has entries for all expected models", () => {
    const expected = [
      "azure-gpt-4o",
      "llama-33-70b",
      "deepseek-r1-70b",
      "phi-4-17b",
      "qwen3-32b",
      "qwen3-30b-a3b",
      "qwen25-coder-32b",
      "gemma-3-27b-it",
      "claude-opus-4-5",
      "claude-sonnet-4-5",
      "claude-haiku-4-5",
    ];
    for (const id of expected) {
      expect(MODEL_PRICING[id]).toBeDefined();
    }
  });
});

describe("MODEL_CO2_G_PER_M_TOKENS", () => {
  it("has entries for expected models", () => {
    const expected = [
      "phi-4-17b",
      "azure-gpt-4o",
      "claude-opus-4-5",
      "llama-33-70b",
    ];
    for (const id of expected) {
      expect(MODEL_CO2_G_PER_M_TOKENS[id]).toBeDefined();
    }
  });
});

describe("DEFAULT_MODEL_ID and DEFAULT_DTYPE", () => {
  it("DEFAULT_MODEL_ID equals azure-gpt-4o", () => {
    expect(DEFAULT_MODEL_ID).toBe("azure-gpt-4o");
  });

  it("DEFAULT_DTYPE equals cloud", () => {
    expect(DEFAULT_DTYPE).toBe("cloud");
  });
});

describe("MODEL_LIST", () => {
  it("is a non-empty array", () => {
    expect(Array.isArray(MODEL_LIST)).toBe(true);
    expect(MODEL_LIST.length).toBeGreaterThan(0);
  });

  it("each entry has required fields", () => {
    const required: (keyof (typeof MODEL_LIST)[number])[] = [
      "id",
      "displayName",
      "family",
      "task",
      "variants",
      "minVramMB",
      "supportsVision",
      "supportsAudio",
      "supportsReasoning",
      "supportsImageGeneration",
      "huggingFaceRepo",
    ];
    for (const entry of MODEL_LIST) {
      for (const key of required) {
        expect(entry).toHaveProperty(key);
      }
    }
  });
});
