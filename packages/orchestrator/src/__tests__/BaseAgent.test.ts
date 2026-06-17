import { describe, it, expect } from "vitest";
import type { SkillDefinition } from "../types.ts";
import { BaseAgent } from "../agents/BaseAgent.ts";
import type { AgentCapability, AgentRequest } from "../types.ts";
import type { Token } from "@agentix/inference";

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

  testBuildSkillContext(skills: SkillDefinition[]): string {
    return this.buildSkillContext(skills);
  }

  testBuildSkillContextFull(skills: SkillDefinition[]): string {
    return this.buildSkillContextFull(skills);
  }

  async *execute(_request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    yield { text: "test", isFinal: true };
  }
}

function makeProvider() {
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

function makeSkill(overrides: Partial<SkillDefinition> = {}): SkillDefinition {
  return {
    name: "sparc-methodology",
    description: "SPARC workflow",
    domain: "code",
    origin: "agentix",
    tags: ["sparc"],
    subdomain: "",
    body: "## SPARC Methodology\nStep 1: Specification...",
    location: "/mnt/skills/code/sparc-methodology/SKILL.md",
    ...overrides,
  };
}

describe("BaseAgent skill context", () => {
  const agent = new TestAgent(makeProvider());

  describe("buildSkillContext (progressive/metadata)", () => {
    it("returns empty string for empty skills", () => {
      expect(agent.testBuildSkillContext([])).toBe("");
    });

    it("outputs markdown-formatted summary without body", () => {
      const skills = [makeSkill()];
      const result = agent.testBuildSkillContext(skills);
      expect(result).toContain("<available_skills>");
      expect(result).toContain("</available_skills>");
      expect(result).toContain("**sparc-methodology**");
      expect(result).toContain("SPARC workflow");
      expect(result).toContain("/mnt/skills/code/sparc-methodology/SKILL.md");
      expect(result).not.toContain("Step 1: Specification");
    });

    it("includes read_skill_file instruction", () => {
      const skills = [makeSkill()];
      const result = agent.testBuildSkillContext(skills);
      expect(result).toContain("read_skill_file");
      expect(result).toContain("SKILL.md");
    });

    it("lists multiple skills as separate lines", () => {
      const skills = [
        makeSkill({ name: "sparc-methodology", description: "SPARC workflow", domain: "code", location: "/mnt/skills/code/sparc-methodology/SKILL.md" }),
        makeSkill({ name: "tdd-workflow", description: "TDD", domain: "code", location: "/mnt/skills/code/tdd-workflow/SKILL.md" }),
      ];
      const result = agent.testBuildSkillContext(skills);
      expect(result).toContain("**sparc-methodology**");
      expect(result).toContain("**tdd-workflow**");
    });

    it("uses inferred location when location is undefined", () => {
      const skills = [makeSkill({ name: "my-skill", domain: "security", location: undefined })];
      const result = agent.testBuildSkillContext(skills);
      expect(result).toContain("/mnt/skills/security/my-skill/SKILL.md");
    });
  });

  describe("buildSkillContextFull (fallback)", () => {
    it("returns empty string for empty skills", () => {
      expect(agent.testBuildSkillContextFull([])).toBe("");
    });

    it("includes full body content", () => {
      const skills = [makeSkill()];
      const result = agent.testBuildSkillContextFull(skills);
      expect(result).toContain("## SPARC Methodology");
      expect(result).toContain("Step 1: Specification");
      expect(result).toContain("Skill: sparc-methodology");
    });

    it("includes all skills with bodies", () => {
      const skills = [
        makeSkill({ name: "a", body: "Body A" }),
        makeSkill({ name: "b", body: "Body B" }),
      ];
      const result = agent.testBuildSkillContextFull(skills);
      expect(result).toContain("Body A");
      expect(result).toContain("Body B");
    });
  });
});
