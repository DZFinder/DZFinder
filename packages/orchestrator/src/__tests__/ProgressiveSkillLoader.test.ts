import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs/promises";
import path from "path";
import { ProgressiveSkillLoader, stripHtmlComments } from "../skills/ProgressiveSkillLoader.ts";
import type { SkillLoadResult } from "../skills/ProgressiveSkillLoader.ts";

const TEST_DIR = path.join(process.env.TEMP ?? "/tmp", "agentix-skill-loader-test-" + Date.now());

describe("stripHtmlComments", () => {
  it("should strip HTML comments from content", () => {
    const content = "Hello <!-- this is a comment --> World";
    expect(stripHtmlComments(content)).toBe("Hello  World");
  });

  it("should strip multi-line HTML comments", () => {
    const content = "Before <!-- line1\nline2\nline3 --> After";
    expect(stripHtmlComments(content)).toBe("Before  After");
  });

  it("should not modify content without comments", () => {
    const content = "No comments here";
    expect(stripHtmlComments(content)).toBe("No comments here");
  });

  it("should strip multiple comments", () => {
    const content = "A <!-- x --> B <!-- y --> C";
    expect(stripHtmlComments(content)).toBe("A  B  C");
  });
});

describe("ProgressiveSkillLoader", () => {
  let loader: ProgressiveSkillLoader;

  beforeEach(async () => {
    await fs.mkdir(TEST_DIR, { recursive: true });
    const skillDir = path.join(TEST_DIR, "code", "test-skill");
    await fs.mkdir(skillDir, { recursive: true });
    await fs.writeFile(
      path.join(skillDir, "SKILL.md"),
      "---\nname: test-skill\ndescription: A test skill\ndomain: code\n---\n## Test Skill\nThis is the body.\n<!-- hidden comment -->",
      "utf-8"
    );
    loader = new ProgressiveSkillLoader({
      skillRootDirs: [TEST_DIR],
      maxSkillFileSize: 10 * 1024 * 1024,
      stripHtmlComments: true,
    });
  });

  afterEach(async () => {
    loader.clearCache();
    try {
      await fs.rm(TEST_DIR, { recursive: true, force: true });
    } catch {}
  });

  it("should load skill content from a virtual path", async () => {
    const result = await loader.loadSkillContent("/mnt/skills/code/test-skill/SKILL.md");
    expect(result.name).toBe("test-skill");
    expect(result.content).toContain("Test Skill");
    expect(result.content).toContain("This is the body.");
    expect(result.tokenEstimate).toBeGreaterThan(0);
  });

  it("should strip HTML comments from loaded skill", async () => {
    const result = await loader.loadSkillContent("/mnt/skills/code/test-skill/SKILL.md");
    expect(result.content).not.toContain("hidden comment");
    expect(result.warnings).toContain("HTML comments were stripped from skill content.");
  });

  it("should strip frontmatter from loaded content", async () => {
    const result = await loader.loadSkillContent("/mnt/skills/code/test-skill/SKILL.md");
    expect(result.content).not.toContain("name: test-skill");
    expect(result.content).not.toContain("description: A test skill");
  });

  it("should return error for non-existent skill", async () => {
    const result = await loader.loadSkillContent("/mnt/skills/code/nonexistent/SKILL.md");
    expect(result.content).toContain("not found");
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("should cache loaded skills", async () => {
    await loader.loadSkillContent("/mnt/skills/code/test-skill/SKILL.md");
    expect(loader.cacheSize).toBe(1);
    await loader.loadSkillContent("/mnt/skills/code/test-skill/SKILL.md");
    expect(loader.cacheSize).toBe(1);
  });

  it("should clear cache", async () => {
    await loader.loadSkillContent("/mnt/skills/code/test-skill/SKILL.md");
    expect(loader.cacheSize).toBe(1);
    loader.clearCache();
    expect(loader.cacheSize).toBe(0);
  });

  describe("formatForInjection", () => {
    it("should format result with untrusted diagnostics for warnings", () => {
      const result: SkillLoadResult = {
        name: "test-skill",
        content: "Skill body here",
        tokenEstimate: 10,
        truncated: false,
        fileSize: 100,
        warnings: ["HTML comments were stripped from skill content."],
      };
      const formatted = loader.formatForInjection(result);
      expect(formatted).toContain("## Skill: test-skill");
      expect(formatted).toContain("Skill body here");
      expect(formatted).toContain("[UNTRUSTED DIAGNOSTICS");
      expect(formatted).toContain("HTML comments were stripped");
    });

    it("should include truncation warning as untrusted diagnostic", () => {
      const result: SkillLoadResult = {
        name: "big-skill",
        content: "truncated content",
        tokenEstimate: 5000,
        truncated: true,
        fileSize: 20_000_000,
        warnings: [],
      };
      const formatted = loader.formatForInjection(result);
      expect(formatted).toContain("[UNTRUSTED DIAGNOSTICS");
      expect(formatted).toContain("truncated");
    });

    it("should format clean result without warnings", () => {
      const result: SkillLoadResult = {
        name: "clean-skill",
        content: "Clean content",
        tokenEstimate: 5,
        truncated: false,
        fileSize: 50,
        warnings: [],
      };
      const formatted = loader.formatForInjection(result);
      expect(formatted).toContain("## Skill: clean-skill");
      expect(formatted).toContain("Clean content");
      expect(formatted).not.toContain("UNTRUSTED");
    });
  });

  describe("size limit", () => {
    it("should truncate files exceeding maxSkillFileSize", async () => {
      const smallLoader = new ProgressiveSkillLoader({
        skillRootDirs: [TEST_DIR],
        maxSkillFileSize: 50,
        stripHtmlComments: true,
      });

      const bigSkillDir = path.join(TEST_DIR, "battery", "big-skill");
      await fs.mkdir(bigSkillDir, { recursive: true });
      await fs.writeFile(
        path.join(bigSkillDir, "SKILL.md"),
        "---\nname: big-skill\ndescription: Big\n---\n" + "x".repeat(200),
        "utf-8"
      );

      const result = await smallLoader.loadSkillContent("/mnt/skills/battery/big-skill/SKILL.md");
      expect(result.truncated).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);

      smallLoader.clearCache();
    });
  });
});
