import { Command } from "commander";
import chalk from "chalk";
import * as fs from "fs";
import * as path from "path";

export const rulesCommand = new Command("rules")
  .description("List and validate rules")
  .option("-d, --dir <directory>", "Rules directory", "./rules")
  .option("-l, --language <language>", "Filter by language")
  .option("--validate", "Validate rule files")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    const dir = path.resolve(options.dir);
    
    if (!fs.existsSync(dir)) {
      console.log(chalk.yellow("Rules directory not found: " + dir));
      return;
    }

    const rules = loadRules(dir);
    
    let filtered = rules;
    if (options.language) {
      filtered = rules.filter((r) => r.language === options.language);
    }

    if (options.validate) {
      validateRules(filtered);
    }

    if (options.json) {
      console.log(JSON.stringify(filtered, null, 2));
    } else {
      printRulesList(filtered);
    }
  });

interface RuleInfo {
  name: string;
  language: string;
  description: string;
  keywords: string[];
  file: string;
  valid: boolean;
  errors: string[];
}

function loadRules(dir: string): RuleInfo[] {
  const rules: RuleInfo[] = [];

  const walk = (d: string) => {
    if (!fs.existsSync(d)) return;
    const entries = fs.readdirSync(d, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith(".md") && entry.name !== "RULES.md") {
        const rule = parseRuleFile(fullPath);
        if (rule) rules.push(rule);
      }
    }
  };

  walk(dir);
  return rules;
}

function parseRuleFile(filePath: string): RuleInfo | null {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  
  if (!lines[0]?.startsWith("---")) return null;
  
  const endIdx = lines.slice(1).findIndex((l) => l.startsWith("---"));
  if (endIdx === -1) return null;
  
  const frontmatter = lines.slice(1, endIdx + 1).join("\n");
  const body = lines.slice(endIdx + 2).join("\n");
  
  const errors: string[] = [];
  
  const getName = (fm: string) => {
    const match = fm.match(/name:\s*(.+)/);
    return match ? match[1].trim() : path.basename(filePath, ".md");
  };
  
  const getLanguage = (fm: string) => {
    const match = fm.match(/language:\s*(.+)/);
    return match ? match[1].trim() : "common";
  };
  
  const getDescription = (fm: string) => {
    const match = fm.match(/description:\s*(.+)/);
    return match ? match[1].trim() : "";
  };
  
  const getKeywords = (fm: string): string[] => {
    const pattern = /keywords:\s*\n((?:\s+-\s+.+\n?)+)/m;
    const match = fm.match(pattern);
    if (!match) return [];
    return match[1]
      .split("\n")
      .filter((l) => l.trim().startsWith("-"))
      .map((l) => l.replace(/^\s*-\s*/, "").trim());
  };

  // Validate RFC 2119 keywords
  const hasRFC2119 = /\b(MUST|MUST NOT|SHOULD|SHOULD NOT|MAY|SHALL|SHALL NOT|REQUIRED|RECOMMENDED)\b/.test(body);
  if (!hasRFC2119) {
    errors.push("Missing RFC 2119 keywords (MUST, SHOULD, etc.)");
  }

  // Check for examples
  const hasWrongExample = body.includes("WRONG") || body.includes("Bad:");
  const hasCorrectExample = body.includes("CORRECT") || body.includes("Good:");
  if (!hasWrongExample || !hasCorrectExample) {
    errors.push("Missing WRONG/CORRECT code examples");
  }

  return {
    name: getName(frontmatter),
    language: getLanguage(frontmatter),
    description: getDescription(frontmatter),
    keywords: getKeywords(frontmatter),
    file: path.relative(process.cwd(), filePath),
    valid: errors.length === 0,
    errors,
  };
}

function validateRules(rules: RuleInfo[]): void {
  console.log("\n" + chalk.bold("Validating Rules..."));
  let valid = 0;
  let invalid = 0;

  for (const rule of rules) {
    if (rule.valid) {
      valid++;
      console.log(chalk.green("  OK: " + rule.name));
    } else {
      invalid++;
      console.log(chalk.red("  FAIL: " + rule.name));
      for (const err of rule.errors) {
        console.log(chalk.gray("    - " + err));
      }
    }
  }

  console.log("");
  console.log("Valid: " + valid + ", Invalid: " + invalid);
}

function printRulesList(rules: RuleInfo[]): void {
  if (rules.length === 0) {
    console.log(chalk.yellow("No rules found"));
    return;
  }

  console.log("\n" + chalk.bold("Available Rules: " + rules.length));
  console.log("");

  const byLanguage = new Map<string, RuleInfo[]>();
  for (const rule of rules) {
    const lang = rule.language;
    if (!byLanguage.has(lang)) byLanguage.set(lang, []);
    byLanguage.get(lang)!.push(rule);
  }

  for (const [language, langRules] of byLanguage) {
    console.log(chalk.cyan.bold(language.toUpperCase()) + " (" + langRules.length + ")");
    for (const rule of langRules) {
      const status = rule.valid ? chalk.green("OK") : chalk.red("INVALID");
      console.log("  " + chalk.bold(rule.name) + " [" + status + "]");
      if (rule.description) {
        console.log("    " + chalk.gray(rule.description));
      }
    }
    console.log("");
  }
}
