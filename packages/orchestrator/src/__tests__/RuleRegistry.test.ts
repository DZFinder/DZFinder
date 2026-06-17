import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import { RuleRegistry } from "../rules/RuleRegistry.ts";
import type { RuleFile } from "../rules/RuleLoader.ts";

function makeRule(overrides: Partial<RuleFile> = {}): RuleFile {
  return {
    name: "test-rule",
    language: "common",
    paths: [],
    body: "Test rule body",
    ...overrides,
  };
}

function injectRules(registry: RuleRegistry, rules: RuleFile[]): void {
  (registry as any).rules = rules;
}

describe("RuleRegistry", () => {
  let registry: RuleRegistry;

  beforeEach(() => {
    registry = new RuleRegistry();
  });

  it("getByLanguage returns common + language-specific rules", () => {
    injectRules(registry, [
      makeRule({ name: "common-a", language: "common" }),
      makeRule({ name: "common-b", language: "common" }),
      makeRule({ name: "ts-a", language: "typescript", paths: ["**/*.ts"] }),
      makeRule({ name: "py-a", language: "python", paths: ["**/*.py"] }),
    ]);

    const result = registry.getByLanguage("typescript");
    expect(result).toHaveLength(3);
    const names = result.map((r) => r.name);
    expect(names).toContain("common-a");
    expect(names).toContain("common-b");
    expect(names).toContain("ts-a");
    expect(names).not.toContain("py-a");
  });

  it("matchByFilePath returns common + matching rules", () => {
    injectRules(registry, [
      makeRule({ name: "common-r", language: "common" }),
      makeRule({
        name: "ts-r",
        language: "typescript",
        paths: ["**/*.ts"],
      }),
      makeRule({
        name: "py-r",
        language: "python",
        paths: ["**/*.py"],
      }),
    ]);

    const matches = registry.matchByFilePath("src/main.ts");
    const names = matches.map((r) => r.name);
    expect(names).toContain("common-r");
    expect(names).toContain("ts-r");
    expect(names).not.toContain("py-r");
  });

  it("matchByFilePath returns only common rules for unmatched paths", () => {
    injectRules(registry, [
      makeRule({ name: "common-r", language: "common" }),
      makeRule({
        name: "ts-r",
        language: "typescript",
        paths: ["**/*.ts"],
      }),
    ]);

    const matches = registry.matchByFilePath("README.md");
    expect(matches).toHaveLength(1);
    expect(matches[0]!.name).toBe("common-r");
  });

  describe("buildRuleContext", () => {
    it("produces correct output string with matching rules", () => {
      injectRules(registry, [
        makeRule({ name: "common-r", language: "common", body: "Be concise" }),
        makeRule({
          name: "ts-r",
          language: "typescript",
          paths: ["**/*.ts"],
          body: "Use strict mode",
        }),
      ]);

      const ctx = registry.buildRuleContext("typescript", "src/app.ts");
      expect(ctx).toContain("# Active Rules");
      expect(ctx).toContain("## Rules: common-r (common)");
      expect(ctx).toContain("Be concise");
      expect(ctx).toContain("## Rules: ts-r (typescript)");
      expect(ctx).toContain("Use strict mode");
    });

    it("returns empty string when no rules match", () => {
      injectRules(registry, []);
      expect(registry.buildRuleContext("typescript")).toBe("");
    });

    it("prefers filePath over language when both provided", () => {
      injectRules(registry, [
        makeRule({ name: "common-r", language: "common", body: "common" }),
        makeRule({
          name: "ts-r",
          language: "typescript",
          paths: ["**/*.ts"],
          body: "ts",
        }),
        makeRule({
          name: "py-r",
          language: "python",
          paths: ["**/*.py"],
          body: "py",
        }),
      ]);

      const ctx = registry.buildRuleContext("typescript", "src/main.py");
      expect(ctx).toContain("py-r");
      expect(ctx).not.toContain("ts-r");
    });

    it("falls back to language when only language is provided", () => {
      injectRules(registry, [
        makeRule({ name: "common-r", language: "common", body: "common" }),
        makeRule({
          name: "ts-r",
          language: "typescript",
          paths: ["**/*.ts"],
          body: "ts",
        }),
      ]);

      const ctx = registry.buildRuleContext("typescript");
      expect(ctx).toContain("common-r");
      expect(ctx).toContain("ts-r");
    });

    it("falls back to common when neither language nor filePath is provided", () => {
      injectRules(registry, [
        makeRule({ name: "common-r", language: "common", body: "common" }),
        makeRule({
          name: "ts-r",
          language: "typescript",
          paths: ["**/*.ts"],
          body: "ts",
        }),
      ]);

      const ctx = registry.buildRuleContext();
      expect(ctx).toContain("common-r");
      expect(ctx).not.toContain("ts-r");
    });
  });

  it("list returns all rules", () => {
    const rules = [
      makeRule({ name: "a", language: "common" }),
      makeRule({ name: "b", language: "typescript" }),
      makeRule({ name: "c", language: "python" }),
    ];
    injectRules(registry, rules);

    const list = registry.list();
    expect(list).toHaveLength(3);
    expect(list.map((r) => r.name)).toEqual(["a", "b", "c"]);
  });

  it("list returns a copy (mutations do not affect registry)", () => {
    injectRules(registry, [makeRule({ name: "a" })]);
    const list = registry.list();
    list.push(makeRule({ name: "b" }));
    expect(registry.list()).toHaveLength(1);
  });

  it("getLanguages returns unique language identifiers", () => {
    injectRules(registry, [
      makeRule({ name: "a", language: "common" }),
      makeRule({ name: "b", language: "typescript" }),
      makeRule({ name: "c", language: "typescript" }),
      makeRule({ name: "d", language: "python" }),
    ]);

    const langs = registry.getLanguages().sort();
    expect(langs).toEqual(["common", "python", "typescript"]);
  });

  it("getLanguages returns empty for empty registry", () => {
    expect(registry.getLanguages()).toEqual([]);
  });

  describe("fromDir", () => {
    let tmpDir: string;

    beforeEach(async () => {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "rule-registry-test-"));
    });

    afterEach(async () => {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    });

    it("creates registry from directory with rules", async () => {
      const commonDir = path.join(tmpDir, "common");
      const tsDir = path.join(tmpDir, "typescript");
      await fs.mkdir(commonDir, { recursive: true });
      await fs.mkdir(tsDir, { recursive: true });

      await fs.writeFile(
        path.join(commonDir, "general.md"),
        `---\n---\nBe concise`,
        "utf-8",
      );
      await fs.writeFile(
        path.join(tsDir, "strict.md"),
        `---\npaths: ["**/*.ts"]\n---\nUse strict mode`,
        "utf-8",
      );

      const reg = await RuleRegistry.fromDir(tmpDir);
      expect(reg.size).toBe(2);
      expect(reg.getLanguages().sort()).toEqual(["common", "typescript"]);
    });

    it("creates empty registry for nonexistent directory", async () => {
      const reg = await RuleRegistry.fromDir("/nonexistent/path/abc123");
      expect(reg.size).toBe(0);
      expect(reg.list()).toEqual([]);
    });
  });
});
