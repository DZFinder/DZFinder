import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import {
  loadRulesFromDir,
  matchRulesByFilePath,
  getRulesForLanguage,
} from "../rules/RuleLoader.ts";
import type { RuleFile } from "../rules/RuleLoader.ts";

describe("RuleLoader", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "rule-loader-test-"));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  });

  describe("parseFrontmatter (exercised via loadRulesFromDir)", () => {
    it("parses frontmatter with paths globs", async () => {
      const langDir = path.join(tmpDir, "typescript");
      await fs.mkdir(langDir, { recursive: true });
      await fs.writeFile(
        path.join(langDir, "imports.md"),
        `---\npaths: ["**/*.ts", "**/*.tsx"]\n---\nUse strict imports.`,
        "utf-8",
      );

      const rules = await loadRulesFromDir(tmpDir);
      expect(rules).toHaveLength(1);
      expect(rules[0]!.paths).toEqual(["**/*.ts", "**/*.tsx"]);
      expect(rules[0]!.body).toBe("Use strict imports.");
    });

    it("defaults paths to empty array when omitted", async () => {
      const langDir = path.join(tmpDir, "common");
      await fs.mkdir(langDir, { recursive: true });
      await fs.writeFile(
        path.join(langDir, "general.md"),
        `---\n---\nGeneral rule body.`,
        "utf-8",
      );

      const rules = await loadRulesFromDir(tmpDir);
      expect(rules).toHaveLength(1);
      expect(rules[0]!.paths).toEqual([]);
    });

    it("handles content with no frontmatter (entire content is body)", async () => {
      const langDir = path.join(tmpDir, "common");
      await fs.mkdir(langDir, { recursive: true });
      await fs.writeFile(
        path.join(langDir, "nofm.md"),
        "Just a plain rule body.",
        "utf-8",
      );

      const rules = await loadRulesFromDir(tmpDir);
      expect(rules).toHaveLength(1);
      expect(rules[0]!.body).toBe("Just a plain rule body.");
      expect(rules[0]!.paths).toEqual([]);
    });

    it("parses multiple path entries in array", async () => {
      const langDir = path.join(tmpDir, "python");
      await fs.mkdir(langDir, { recursive: true });
      await fs.writeFile(
        path.join(langDir, "multi.md"),
        `---\npaths: [src/**/*.py, tests/**/*.py]\n---\nBody`,
        "utf-8",
      );

      const rules = await loadRulesFromDir(tmpDir);
      expect(rules[0]!.paths).toEqual(["src/**/*.py", "tests/**/*.py"]);
    });
  });

  describe("loadRulesFromDir", () => {
    it("loads rules from nested language directories", async () => {
      for (const [lang, file, body] of [
        ["typescript", "types.md", "TS rule"],
        ["python", "style.md", "Py rule"],
        ["common", "general.md", "Common rule"],
      ] as const) {
        const langDir = path.join(tmpDir, lang);
        await fs.mkdir(langDir, { recursive: true });
        await fs.writeFile(
          path.join(langDir, file),
          `---\n---\n${body}`,
          "utf-8",
        );
      }

      const rules = await loadRulesFromDir(tmpDir);
      expect(rules).toHaveLength(3);
      const languages = rules.map((r) => r.language).sort();
      expect(languages).toEqual(["common", "python", "typescript"]);
    });

    it("skips non-markdown files", async () => {
      const langDir = path.join(tmpDir, "common");
      await fs.mkdir(langDir, { recursive: true });
      await fs.writeFile(path.join(langDir, "notes.txt"), "Not a rule", "utf-8");
      await fs.writeFile(
        path.join(langDir, "real.md"),
        `---\n---\nReal rule`,
        "utf-8",
      );

      const rules = await loadRulesFromDir(tmpDir);
      expect(rules).toHaveLength(1);
      expect(rules[0]!.name).toBe("real");
    });

    it("skips non-directory entries at root level", async () => {
      await fs.writeFile(
        path.join(tmpDir, "stray.md"),
        `---\n---\nStray`,
        "utf-8",
      );
      const rules = await loadRulesFromDir(tmpDir);
      expect(rules).toEqual([]);
    });

    it("returns empty array for nonexistent directory", async () => {
      const rules = await loadRulesFromDir("/nonexistent/path/abc123");
      expect(rules).toEqual([]);
    });

    it("derives rule name from filename (strips .md)", async () => {
      const langDir = path.join(tmpDir, "common");
      await fs.mkdir(langDir, { recursive: true });
      await fs.writeFile(
        path.join(langDir, "naming-convention.md"),
        `---\n---\nBody`,
        "utf-8",
      );

      const rules = await loadRulesFromDir(tmpDir);
      expect(rules[0]!.name).toBe("naming-convention");
    });

    it("loads multiple rules from the same language directory", async () => {
      const langDir = path.join(tmpDir, "typescript");
      await fs.mkdir(langDir, { recursive: true });
      await fs.writeFile(
        path.join(langDir, "imports.md"),
        `---\n---\nImports rule`,
        "utf-8",
      );
      await fs.writeFile(
        path.join(langDir, "types.md"),
        `---\n---\nTypes rule`,
        "utf-8",
      );

      const rules = await loadRulesFromDir(tmpDir);
      expect(rules).toHaveLength(2);
      expect(rules.every((r) => r.language === "typescript")).toBe(true);
    });
  });

  describe("matchRulesByFilePath", () => {
    const rules: RuleFile[] = [
      { name: "common-rule", language: "common", paths: [], body: "common" },
      {
        name: "ts-rule",
        language: "typescript",
        paths: ["**/*.ts"],
        body: "ts",
      },
      {
        name: "test-rule",
        language: "typescript",
        paths: ["**/*.test.ts"],
        body: "test",
      },
      {
        name: "py-rule",
        language: "python",
        paths: ["**/*.py"],
        body: "py",
      },
    ];

    it("always includes common rules regardless of file path", () => {
      const matches = matchRulesByFilePath(rules, "src/foo.txt");
      expect(matches.some((r) => r.name === "common-rule")).toBe(true);
    });

    it("matches **/*.ts against a .ts file", () => {
      const matches = matchRulesByFilePath(rules, "src/utils/helper.ts");
      expect(matches.some((r) => r.name === "ts-rule")).toBe(true);
      expect(matches.some((r) => r.name === "py-rule")).toBe(false);
    });

    it("matches **/*.test.ts specifically", () => {
      const matches = matchRulesByFilePath(
        rules,
        "src/utils/helper.test.ts",
      );
      const names = matches.map((r) => r.name);
      expect(names).toContain("common-rule");
      expect(names).toContain("ts-rule");
      expect(names).toContain("test-rule");
    });

    it("does not match .ts pattern for .js file", () => {
      const matches = matchRulesByFilePath(rules, "src/utils/helper.js");
      const names = matches.map((r) => r.name);
      expect(names).not.toContain("ts-rule");
    });

    it("normalizes backslash paths to forward slashes", () => {
      const matches = matchRulesByFilePath(rules, "src\\utils\\helper.ts");
      expect(matches.some((r) => r.name === "ts-rule")).toBe(true);
    });

    it("matches python paths", () => {
      const matches = matchRulesByFilePath(rules, "src/main.py");
      expect(matches.some((r) => r.name === "py-rule")).toBe(true);
    });
  });

  describe("globToRegex (exercised via matchRulesByFilePath)", () => {
    function singleRule(
      pattern: string,
      language = "typescript",
    ): RuleFile[] {
      return [{ name: "r", language, paths: [pattern], body: "b" }];
    }

    it("**/*.ts matches deeply nested paths", () => {
      const rules = singleRule("**/*.ts");
      expect(matchRulesByFilePath(rules, "deep/nested/path/file.ts")).toHaveLength(1);
      expect(matchRulesByFilePath(rules, "src/file.ts")).toHaveLength(1);
      expect(matchRulesByFilePath(rules, "file.ts")).toHaveLength(0);
    });

    it("**/*.ts does not match .js files", () => {
      const rules = singleRule("**/*.ts");
      expect(matchRulesByFilePath(rules, "file.js")).toHaveLength(0);
    });

    it("**/*.test.ts matches only test files", () => {
      const rules = singleRule("**/*.test.ts");
      expect(matchRulesByFilePath(rules, "src/foo.test.ts")).toHaveLength(1);
      expect(matchRulesByFilePath(rules, "src/foo.ts")).toHaveLength(0);
    });

    it("specific prefix pattern restricts matches", () => {
      const rules = singleRule("cmd/**/*.go", "go");
      expect(matchRulesByFilePath(rules, "cmd/server/main.go")).toHaveLength(1);
      expect(matchRulesByFilePath(rules, "pkg/server/main.go")).toHaveLength(0);
    });

    it("top-level glob without ** matches only root level", () => {
      const rules = singleRule("*.ts");
      expect(matchRulesByFilePath(rules, "file.ts")).toHaveLength(1);
      expect(matchRulesByFilePath(rules, "src/file.ts")).toHaveLength(0);
    });
  });

  describe("getRulesForLanguage", () => {
    const rules: RuleFile[] = [
      { name: "common-a", language: "common", paths: [], body: "ca" },
      { name: "common-b", language: "common", paths: [], body: "cb" },
      { name: "ts-a", language: "typescript", paths: [], body: "ta" },
      { name: "py-a", language: "python", paths: [], body: "pa" },
    ];

    it("returns common + language-specific rules", () => {
      const result = getRulesForLanguage(rules, "typescript");
      expect(result).toHaveLength(3);
      const names = result.map((r) => r.name);
      expect(names).toContain("common-a");
      expect(names).toContain("common-b");
      expect(names).toContain("ts-a");
      expect(names).not.toContain("py-a");
    });

    it("returns only common rules when no specific language matches", () => {
      const result = getRulesForLanguage(rules, "rust");
      expect(result).toHaveLength(2);
      expect(result.every((r) => r.language === "common")).toBe(true);
    });

    it("returns empty when no rules match", () => {
      expect(getRulesForLanguage([], "typescript")).toEqual([]);
    });

    it("returns only language-specific if no common rules exist", () => {
      const onlyTs: RuleFile[] = [
        { name: "ts-only", language: "typescript", paths: [], body: "t" },
      ];
      const result = getRulesForLanguage(onlyTs, "typescript");
      expect(result).toHaveLength(1);
      expect(result[0]!.name).toBe("ts-only");
    });
  });
});
