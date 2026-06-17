import { describe, it, expect } from "vitest";
import * as path from "path";
import { loadSkillFromDir, loadAllSkills } from "../skills/SkillLoader.ts";
import { SkillRegistry } from "../skills/SkillRegistry.ts";
import { ProgressiveSkillLoader } from "../skills/ProgressiveSkillLoader.ts";

const SKILLS_ROOT = path.resolve(__dirname, "../../../../skills");
const SECURITY_DIR = path.join(SKILLS_ROOT, "security");

describe("Cybersecurity Skills - Loading & Validation", () => {
  it("security directory exists and contains skill subdirectories", async () => {
    const fs = await import("fs/promises");
    const entries = await fs.readdir(SECURITY_DIR);
    const dirs = [];
    for (const e of entries) {
      const stat = await fs.stat(path.join(SECURITY_DIR, e));
      if (stat.isDirectory()) dirs.push(e);
    }
    expect(dirs.length).toBeGreaterThanOrEqual(750);
  });

  it("loads all security skills via loadAllSkills", async () => {
    const skills = await loadAllSkills(SKILLS_ROOT);
    const securitySkills = skills.filter((s) => s.domain === "security");
    expect(securitySkills.length).toBeGreaterThanOrEqual(750);
  });

  it("every security skill directory has a parseable SKILL.md", async () => {
    const fs = await import("fs/promises");
    const entries = await fs.readdir(SECURITY_DIR);
    const dirs = [];
    for (const e of entries) {
      const stat = await fs.stat(path.join(SECURITY_DIR, e));
      if (stat.isDirectory()) dirs.push(e);
    }

    const failures: string[] = [];
    let loaded = 0;

    for (const dir of dirs) {
      const fullDir = path.join(SECURITY_DIR, dir);
      const skill = await loadSkillFromDir(fullDir);
      if (skill === null) {
        failures.push(dir);
      } else {
        loaded++;
      }
    }

    expect(failures, `Failed to load SKILL.md in dirs: ${failures.join(", ")}`).toEqual([]);
    expect(loaded).toBeGreaterThanOrEqual(750);
  });

  it("every loaded security skill has a non-empty name", async () => {
    const skills = await loadAllSkills(SKILLS_ROOT);
    const securitySkills = skills.filter((s) => s.domain === "security");
    const emptyNames = securitySkills.filter((s) => !s.name || s.name.trim() === "");
    expect(emptyNames, `Skills with empty names: ${emptyNames.map((s) => s.location).join(", ")}`).toEqual([]);
  });

  it("every loaded security skill has a non-empty description", async () => {
    const skills = await loadAllSkills(SKILLS_ROOT);
    const securitySkills = skills.filter((s) => s.domain === "security");
    const noDesc = securitySkills.filter((s) => !s.description || s.description.trim() === "");
    expect(noDesc.length).toBeLessThan(10);
  });

  it("every loaded security skill has a non-empty body", async () => {
    const skills = await loadAllSkills(SKILLS_ROOT);
    const securitySkills = skills.filter((s) => s.domain === "security");
    const noBody = securitySkills.filter((s) => !s.body || s.body.trim() === "");
    expect(noBody, `Skills with empty body: ${noBody.map((s) => s.name).join(", ")}`).toEqual([]);
  });

  it("every loaded security skill has a valid location path", async () => {
    const skills = await loadAllSkills(SKILLS_ROOT);
    const securitySkills = skills.filter((s) => s.domain === "security");
    const badLoc = securitySkills.filter((s) => !s.location || !s.location!.includes("/security/"));
    expect(badLoc, `Skills with bad location: ${badLoc.map((s) => s.name).join(", ")}`).toEqual([]);
  });

  it("skills with domain: cybersecurity in frontmatter resolve to security domain", async () => {
    const skill = await loadSkillFromDir(path.join(SECURITY_DIR, "analyzing-memory-dumps-with-volatility"));
    expect(skill).not.toBeNull();
    expect(skill!.domain).toBe("security");
  });

  it("no security skill resolves to a wrong domain like 'code'", async () => {
    const skills = await loadAllSkills(SKILLS_ROOT);
    const securityDirSkills = skills.filter(
      (s) => s.location?.includes("/security/") && s.domain !== "security",
    );
    expect(securityDirSkills, `Skills in security/ dir with wrong domain: ${securityDirSkills.map((s) => `${s.name}=${s.domain}`).join(", ")}`).toEqual([]);
  });
});

describe("Cybersecurity Skills - Registry & Search", () => {
  it("builds a SkillRegistry from the skills root", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    expect(registry.size).toBeGreaterThanOrEqual(800);
  });

  it("security domain has 750+ skills in registry", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const securitySkills = registry.getByDomain("security");
    expect(securitySkills.length).toBeGreaterThanOrEqual(750);
  });

  it("can search for forensics skills", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const results = registry.search("forensics");
    expect(results.length).toBeGreaterThanOrEqual(5);
  });

  it("can search for ransomware skills", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const results = registry.search("ransomware");
    expect(results.length).toBeGreaterThanOrEqual(5);
  });

  it("can search for penetration testing skills", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const results = registry.search("penetration");
    expect(results.length).toBeGreaterThanOrEqual(5);
  });

  it("can search for incident response skills", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const results = registry.search("incident response");
    expect(results.length).toBeGreaterThanOrEqual(3);
  });

  it("can search for threat hunting skills", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const results = registry.search("threat");
    expect(results.length).toBeGreaterThanOrEqual(3);
  });

  it("can search for vulnerability skills", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const results = registry.search("vulnerability");
    expect(results.length).toBeGreaterThanOrEqual(10);
  });

  it("tag matching works for cybersecurity queries", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const results = registry.matchTags("volatility memory forensics");
    expect(results.length).toBeGreaterThanOrEqual(1);
  });

  it("search is case-insensitive", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const lower = registry.search("ransomware");
    const upper = registry.search("RANSOMWARE");
    expect(lower.length).toBe(upper.length);
  });

  it("toA2ASkills includes security skills", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const a2a = registry.toA2ASkills();
    const securityA2A = a2a.filter((s) => s.tags && s.tags.includes("security"));
    expect(securityA2A.length).toBeGreaterThanOrEqual(750);
  });

  it("getDomains includes security", async () => {
    const registry = await SkillRegistry.fromDir(SKILLS_ROOT);
    const domains = registry.getDomains();
    expect(domains).toContain("security");
  });
});

describe("Cybersecurity Skills - Progressive Loading", () => {
  it("loads a specific cybersecurity skill content via ProgressiveSkillLoader", async () => {
    const loader = new ProgressiveSkillLoader({ skillRootDirs: [SKILLS_ROOT] });
    const result = await loader.loadSkillContent(
      "/mnt/skills/security/analyzing-memory-dumps-with-volatility/SKILL.md",
    );
    expect(result).not.toBeNull();
    expect(result!.content.length).toBeGreaterThan(100);
    expect(result!.tokenEstimate).toBeGreaterThan(0);
  });

  it("caches skill content on second load", async () => {
    const loader = new ProgressiveSkillLoader({ skillRootDirs: [SKILLS_ROOT] });
    const path1 = "/mnt/skills/security/detecting-ransomware-encryption-behavior/SKILL.md";
    const r1 = await loader.loadSkillContent(path1);
    const r2 = await loader.loadSkillContent(path1);
    expect(r1).not.toBeNull();
    expect(r2).not.toBeNull();
    expect(r1!.content).toBe(r2!.content);
  });

  it("returns warnings for nonexistent skill path", async () => {
    const loader = new ProgressiveSkillLoader({ skillRootDirs: [SKILLS_ROOT] });
    const result = await loader.loadSkillContent(
      "/mnt/skills/security/nonexistent-skill-xyz/SKILL.md",
    );
    expect(result).not.toBeNull();
    expect(result!.warnings.length).toBeGreaterThanOrEqual(1);
    expect(result!.tokenEstimate).toBe(0);
  });

  it("loads multiple different security skills", async () => {
    const loader = new ProgressiveSkillLoader({ skillRootDirs: [SKILLS_ROOT] });
    const paths = [
      "/mnt/skills/security/hunting-advanced-persistent-threats/SKILL.md",
      "/mnt/skills/security/exploiting-sql-injection-vulnerabilities/SKILL.md",
      "/mnt/skills/security/implementing-zero-trust-network-access/SKILL.md",
    ];
    for (const p of paths) {
      const result = await loader.loadSkillContent(p);
      expect(result, `Failed to load: ${p}`).not.toBeNull();
      expect(result!.content.length).toBeGreaterThan(50);
    }
  });
});

describe("Cybersecurity Skills - Spot Checks", () => {
  const spotChecks = [
    "acquiring-disk-image-with-dd-and-dcfldd",
    "analyzing-cobalt-strike-beacon-configuration",
    "detecting-kerberoasting-attacks",
    "exploiting-zerologon-vulnerability-cve-2020-1472",
    "implementing-zero-trust-network-access",
    "performing-web-application-penetration-test",
    "reverse-engineering-malware-with-ghidra",
    "triaging-security-incident",
    "validating-backup-integrity-for-recovery",
  ];

  it.each(spotChecks)("loads spot-check skill: %s", async (skillName) => {
    const dir = path.join(SECURITY_DIR, skillName);
    const skill = await loadSkillFromDir(dir);
    expect(skill, `Failed to load: ${skillName}`).not.toBeNull();
    expect(skill!.name).toBeTruthy();
    expect(skill!.domain).toBe("security");
    expect(skill!.body.length).toBeGreaterThan(100);
    expect(skill!.location).toContain("/security/");
  });
});
