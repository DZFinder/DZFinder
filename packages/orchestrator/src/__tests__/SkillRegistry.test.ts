import { describe, it, expect, beforeEach } from "vitest";
import type { SkillDefinition, SkillMetadata } from "../types.ts";
import { SkillRegistry } from "../skills/SkillRegistry.ts";

function makeSkill(overrides: Partial<SkillDefinition> = {}): SkillDefinition {
  return {
    name: "test-skill",
    description: "A test skill",
    domain: "battery",
    origin: "agentix",
    tags: ["test", "example"],
    subdomain: "",
    body: "Test skill body",
    location: "/mnt/skills/battery/test-skill/SKILL.md",
    ...overrides,
  };
}

describe("SkillRegistry", () => {
  let registry: SkillRegistry;

  beforeEach(() => {
    registry = new SkillRegistry();
  });

  it("registers a skill", () => {
    const skill = makeSkill({ name: "my-skill" });
    registry.register(skill);
    expect(registry.size).toBe(1);
    expect(registry.get("my-skill")).toBe(skill);
  });

  it("overwrites a skill when re-registered with the same name", () => {
    registry.register(makeSkill({ name: "dup", description: "first" }));
    registry.register(makeSkill({ name: "dup", description: "second" }));
    expect(registry.size).toBe(1);
    expect(registry.get("dup")!.description).toBe("second");
  });

  it("gets a skill by name", () => {
    registry.register(makeSkill({ name: "find-me" }));
    expect(registry.get("find-me")).toBeDefined();
    expect(registry.get("nonexistent")).toBeUndefined();
  });

  it("gets skills by domain", () => {
    registry.register(makeSkill({ name: "sec1", domain: "security" }));
    registry.register(makeSkill({ name: "dev1", domain: "devops" }));
    registry.register(makeSkill({ name: "sec2", domain: "security" }));

    const securitySkills = registry.getByDomain("security");
    expect(securitySkills).toHaveLength(2);
    expect(securitySkills.map((s) => s.name).sort()).toEqual(["sec1", "sec2"]);
    expect(registry.getByDomain("devops")).toHaveLength(1);
    expect(registry.getByDomain("documentation")).toEqual([]);
  });

  it("lists all registered skills", () => {
    registry.register(makeSkill({ name: "a" }));
    registry.register(makeSkill({ name: "b" }));
    registry.register(makeSkill({ name: "c" }));
    expect(registry.list()).toHaveLength(3);
    expect(registry.list().map((s) => s.name).sort()).toEqual(["a", "b", "c"]);
  });

  describe("search", () => {
    beforeEach(() => {
      registry.register(
        makeSkill({
          name: "linter",
          description: "Runs code linting",
          tags: ["lint"],
        }),
      );
      registry.register(
        makeSkill({
          name: "deployer",
          description: "Deploys to cloud",
          tags: ["deploy"],
        }),
      );
      registry.register(
        makeSkill({
          name: "tester",
          description: "Runs test suite",
          tags: ["test"],
        }),
      );
    });

    it("matches by name", () => {
      const results = registry.search("linter");
      expect(results).toHaveLength(1);
      expect(results[0]!.name).toBe("linter");
    });

    it("matches by description", () => {
      const results = registry.search("cloud");
      expect(results).toHaveLength(1);
      expect(results[0]!.name).toBe("deployer");
    });

    it("matches by tag", () => {
      const results = registry.search("deploy");
      expect(results).toHaveLength(1);
      expect(results[0]!.name).toBe("deployer");
    });

    it("is case-insensitive", () => {
      expect(registry.search("LINTER")).toHaveLength(1);
      expect(registry.search("Cloud")).toHaveLength(1);
      expect(registry.search("DEPLOY")).toHaveLength(1);
    });

    it("returns empty when nothing matches", () => {
      expect(registry.search("nonexistent")).toEqual([]);
    });
  });

  describe("matchTags", () => {
    beforeEach(() => {
      registry.register(
        makeSkill({ name: "lint", tags: ["lint my code", "check style"] }),
      );
      registry.register(
        makeSkill({ name: "deploy", tags: ["deploy to production"] }),
      );
    });

    it("finds skills whose tag appears in user message", () => {
      const matches = registry.matchTags("Please lint my code for me");
      expect(matches).toHaveLength(1);
      expect(matches[0]!.name).toBe("lint");
    });

    it("matches different tag for same skill", () => {
      const matches = registry.matchTags("Can you check style?");
      expect(matches).toHaveLength(1);
      expect(matches[0]!.name).toBe("lint");
    });

    it("matches deploy tag", () => {
      const matches = registry.matchTags(
        "I want to deploy to production now",
      );
      expect(matches).toHaveLength(1);
      expect(matches[0]!.name).toBe("deploy");
    });

    it("returns empty when no tags match", () => {
      expect(registry.matchTags("something unrelated")).toHaveLength(0);
    });

    it("is case-insensitive", () => {
      const matches = registry.matchTags("LINT MY CODE PLEASE");
      expect(matches).toHaveLength(1);
    });
  });

  it("toA2ASkills converts properly", () => {
    registry.register(
      makeSkill({
        name: "my-skill",
        description: "desc",
        domain: "security",
        origin: "community",
      }),
    );
    registry.register(
      makeSkill({
        name: "other",
        description: "other desc",
        domain: "devops",
        origin: "agentix",
      }),
    );

    const a2a = registry.toA2ASkills();
    expect(a2a).toHaveLength(2);

    const mySkill = a2a.find((s) => s.id === "my-skill")!;
    expect(mySkill).toEqual({
      id: "my-skill",
      name: "my-skill",
      description: "desc",
      tags: ["security", "test", "example"],
    });

    const other = a2a.find((s) => s.id === "other")!;
    expect(other.tags).toEqual(["devops", "test", "example"]);
  });

  it("getDomains returns unique domains", () => {
    registry.register(makeSkill({ name: "a", domain: "security" }));
    registry.register(makeSkill({ name: "b", domain: "devops" }));
    registry.register(makeSkill({ name: "c", domain: "security" }));

    const domains = registry.getDomains().sort();
    expect(domains).toEqual(["devops", "security"]);
  });

  it("fromDir creates registry from directory (empty for nonexistent path)", async () => {
    const reg = await SkillRegistry.fromDir("/nonexistent/path/abc123");
    expect(reg.size).toBe(0);
    expect(reg.list()).toEqual([]);
  });

  describe("metadata methods", () => {
    beforeEach(() => {
      registry.register(makeSkill({
        name: "sparc-methodology",
        description: "SPARC workflow",
        domain: "code",
        tags: ["sparc", "specification"],
        location: "/mnt/skills/code/sparc-methodology/SKILL.md",
      }));
      registry.register(makeSkill({
        name: "vulnerability-assessment",
        description: "Security vulnerability assessment",
        domain: "security",
        tags: ["vulnerability", "security scan"],
        location: "/mnt/skills/security/vulnerability-assessment/SKILL.md",
      }));
      registry.register(makeSkill({
        name: "tdd-workflow",
        description: "Test-driven development",
        domain: "code",
        tags: ["tdd", "test first"],
        location: "/mnt/skills/code/tdd-workflow/SKILL.md",
      }));
    });

    it("toMetadata strips body from SkillDefinition", () => {
      const skill = registry.get("sparc-methodology")!;
      const meta = registry.toMetadata(skill);
      expect(meta.name).toBe("sparc-methodology");
      expect(meta.description).toBe("SPARC workflow");
      expect(meta.domain).toBe("code");
      expect(meta.location).toBe("/mnt/skills/code/sparc-methodology/SKILL.md");
      expect((meta as any).body).toBeUndefined();
    });

    it("listMetadata returns all skills without body", () => {
      const metas = registry.listMetadata();
      expect(metas).toHaveLength(3);
      for (const m of metas) {
        expect((m as any).body).toBeUndefined();
      }
    });

    it("getByDomainMetadata returns metadata for a domain", () => {
      const metas = registry.getByDomainMetadata("code");
      expect(metas).toHaveLength(2);
      const names = metas.map((m) => m.name).sort();
      expect(names).toEqual(["sparc-methodology", "tdd-workflow"]);
    });

    it("matchTagsMetadata returns metadata for tag matches", () => {
      const metas = registry.matchTagsMetadata("I want to use sparc methodology");
      expect(metas).toHaveLength(1);
      expect(metas[0]!.name).toBe("sparc-methodology");
      expect((metas[0] as any).body).toBeUndefined();
    });

    it("searchMetadata returns metadata for search results", () => {
      const metas = registry.searchMetadata("vulnerability");
      expect(metas).toHaveLength(1);
      expect(metas[0]!.name).toBe("vulnerability-assessment");
    });
  });
});
