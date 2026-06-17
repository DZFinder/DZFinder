import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import { loadSkillFromDir, loadAllSkills } from "../skills/SkillLoader.ts";

describe("SkillLoader", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "skill-loader-test-"));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  });

  async function writeSkill(
    content: string,
    dirName = "test-skill",
  ): Promise<string> {
    const dir = path.join(tmpDir, dirName);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, "SKILL.md"), content, "utf-8");
    return dir;
  }

  describe("parseFrontmatter (exercised via loadSkillFromDir)", () => {
    it("parses valid frontmatter into skill fields", async () => {
      const dir = await writeSkill(
        `---
name: my-skill
description: A test skill
domain: security
origin: community
---
Skill body here`,
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill).not.toBeNull();
      expect(skill!.name).toBe("my-skill");
      expect(skill!.description).toBe("A test skill");
      expect(skill!.domain).toBe("security");
      expect(skill!.origin).toBe("community");
      expect(skill!.body).toBe("Skill body here");
    });

    it("returns defaults when no frontmatter is present", async () => {
      const dir = await writeSkill("Just body text");
      const skill = await loadSkillFromDir(dir);
      expect(skill).not.toBeNull();
      expect(skill!.name).toBe("test-skill");
      expect(skill!.description).toBe("");
      expect(skill!.domain).toBe("code");
      expect(skill!.origin).toBe("agentix");
      expect(skill!.tags).toEqual([]);
      expect(skill!.body).toBe("Just body text");
    });

    it("treats malformed frontmatter (missing closing ---) as no frontmatter", async () => {
      const dir = await writeSkill(
        `---
name: broken
description: No closing delimiter
This is all body`,
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill).not.toBeNull();
      expect(skill!.name).toBe("test-skill");
      expect(skill!.body).toContain("---");
      expect(skill!.body).toContain("name: broken");
    });

    it("parses arrays in frontmatter", async () => {
      const dir = await writeSkill(
        `---
name: array-skill
tags: [refactor, lint, format]
---
Body`,
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill).not.toBeNull();
      expect(skill!.tags).toEqual(["refactor", "lint", "format"]);
    });

    it("parses quoted strings in frontmatter", async () => {
      const dir = await writeSkill(
        `---
name: "quoted name"
description: 'single quoted desc'
---
Body`,
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill).not.toBeNull();
      expect(skill!.name).toBe("quoted name");
      expect(skill!.description).toBe("single quoted desc");
    });
  });

  describe("loadSkillFromDir", () => {
    it("returns null when SKILL.md is missing", async () => {
      const dir = path.join(tmpDir, "no-skill");
      await fs.mkdir(dir, { recursive: true });
      const skill = await loadSkillFromDir(dir);
      expect(skill).toBeNull();
    });

    it("defaults invalid domain to 'battery'", async () => {
      const dir = path.join(tmpDir, "bad-dom");
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        path.join(dir, "SKILL.md"),
        `---\nname: x\ndomain: invalid-category\n---\nbody`,
        "utf-8",
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill!.domain).toBe("code");
    });

    it("defaults invalid origin to 'agentix'", async () => {
      const dir = path.join(tmpDir, "bad-origin");
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        path.join(dir, "SKILL.md"),
        `---\nname: x\norigin: unknown\n---\nbody`,
        "utf-8",
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill!.origin).toBe("agentix");
    });

    it("parses tools array when present", async () => {
      const dir = path.join(tmpDir, "with-tools");
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        path.join(dir, "SKILL.md"),
        `---\nname: tool-skill\ntools: [tool-a, tool-b]\n---\nbody`,
        "utf-8",
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill!.tools).toEqual(["tool-a", "tool-b"]);
    });

    it("omits tools when not in frontmatter", async () => {
      const dir = path.join(tmpDir, "no-tools");
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        path.join(dir, "SKILL.md"),
        `---\nname: plain\n---\nbody`,
        "utf-8",
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill!.tools).toBeUndefined();
    });

    it("falls back to directory basename for name", async () => {
      const dir = path.join(tmpDir, "my-custom-dir");
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        path.join(dir, "SKILL.md"),
        "Just body",
        "utf-8",
      );
      const skill = await loadSkillFromDir(dir);
      expect(skill!.name).toBe("my-custom-dir");
    });
  });

  describe("loadAllSkills", () => {
    it("loads skills from multiple domains", async () => {
      const secDir = path.join(tmpDir, "security", "sec-skill");
      await fs.mkdir(secDir, { recursive: true });
      await fs.writeFile(
        path.join(secDir, "SKILL.md"),
        `---\nname: sec-skill\ndomain: security\n---\nsecurity body`,
        "utf-8",
      );

      const devopsDir = path.join(tmpDir, "devops", "deploy-skill");
      await fs.mkdir(devopsDir, { recursive: true });
      await fs.writeFile(
        path.join(devopsDir, "SKILL.md"),
        `---\nname: deploy-skill\ndomain: devops\n---\ndeploy body`,
        "utf-8",
      );

      const skills = await loadAllSkills(tmpDir);
      expect(skills).toHaveLength(2);
      const names = skills.map((s) => s.name).sort();
      expect(names).toEqual(["deploy-skill", "sec-skill"]);
    });

    it("skips non-directory entries at root level", async () => {
      await fs.writeFile(path.join(tmpDir, "not-a-dir.txt"), "text", "utf-8");
      const skills = await loadAllSkills(tmpDir);
      expect(skills).toEqual([]);
    });

    it("skips skill dirs without SKILL.md", async () => {
      const emptyDir = path.join(tmpDir, "battery", "empty-skill");
      await fs.mkdir(emptyDir, { recursive: true });
      const skills = await loadAllSkills(tmpDir);
      expect(skills).toEqual([]);
    });

    it("returns empty array for nonexistent directory", async () => {
      const skills = await loadAllSkills("/nonexistent/path/abc123");
      expect(skills).toEqual([]);
    });

    it("loads from a single domain with multiple skills", async () => {
      for (const name of ["skill-a", "skill-b", "skill-c"]) {
        const dir = path.join(tmpDir, "framework", name);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(
          path.join(dir, "SKILL.md"),
          `---\nname: ${name}\ndomain: framework\n---\nbody`,
          "utf-8",
        );
      }

      const skills = await loadAllSkills(tmpDir);
      expect(skills).toHaveLength(3);
      expect(skills.every((s) => s.domain === "framework")).toBe(true);
    });
  });
});
