import type { RuleFile } from "./RuleLoader.ts";
import { loadRulesFromDir, getRulesForLanguage, matchRulesByFilePath } from "./RuleLoader.ts";

export class RuleRegistry {
  private rules: RuleFile[] = [];

  get size(): number {
    return this.rules.length;
  }

  static async fromDir(rootDir: string): Promise<RuleRegistry> {
    const registry = new RuleRegistry();
    const rules = await loadRulesFromDir(rootDir);
    registry.rules = rules;
    return registry;
  }

  getByLanguage(language: string): RuleFile[] {
    return getRulesForLanguage(this.rules, language);
  }

  matchByFilePath(filePath: string): RuleFile[] {
    return matchRulesByFilePath(this.rules, filePath);
  }

  list(): RuleFile[] {
    return [...this.rules];
  }

  getLanguages(): string[] {
    return [...new Set(this.rules.map((r) => r.language))];
  }

  buildRuleContext(language?: string, filePath?: string): string {
    let applicable: RuleFile[];
    if (filePath) {
      applicable = this.matchByFilePath(filePath);
    } else if (language) {
      applicable = this.getByLanguage(language);
    } else {
      applicable = this.getByLanguage("common");
    }

    if (applicable.length === 0) return "";

    const parts = applicable.map(
      (r) => `## Rules: ${r.name} (${r.language})\n${r.body}`
    );
    return `\n\n---\n# Active Rules\n${parts.join("\n\n---\n")}`;
  }
}
