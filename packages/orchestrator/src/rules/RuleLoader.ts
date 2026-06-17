import * as fs from "fs/promises";
import * as path from "path";

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/;

export interface RuleFile {
  name: string;
  language: string;
  paths: string[];
  body: string;
}

function parseFrontmatter(raw: string): { meta: Record<string, unknown>; body: string } {
  const m = raw.match(FRONTMATTER_RE);
  if (!m) return { meta: {}, body: raw };
  const meta: Record<string, unknown> = {};
  for (const line of m[1]!.split("\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val: unknown = line.slice(idx + 1).trim();
    if (typeof val === "string") {
      if (val.startsWith("[") && val.endsWith("]")) {
        val = val
          .slice(1, -1)
          .split(",")
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ""));
      }
    }
    meta[key] = val;
  }
  return { meta, body: m[2]!.trim() };
}

export async function loadRulesFromDir(rootDir: string): Promise<RuleFile[]> {
  const rules: RuleFile[] = [];
  let languages: string[];
  try {
    languages = await fs.readdir(rootDir);
  } catch {
    return rules;
  }

  for (const lang of languages) {
    const langDir = path.join(rootDir, lang);
    const stat = await fs.stat(langDir).catch(() => null);
    if (!stat?.isDirectory()) continue;

    const files = await fs.readdir(langDir);
    for (const file of files) {
      if (!file.endsWith(".md")) continue;
      const filePath = path.join(langDir, file);
      try {
        const raw = await fs.readFile(filePath, "utf-8");
        const { meta, body } = parseFrontmatter(raw);
        const paths = Array.isArray(meta.paths) ? (meta.paths as string[]) : [];
        const name = file.replace(/\.md$/, "");
        rules.push({ name, language: lang, paths, body });
      } catch {}
    }
  }

  return rules;
}

export function matchRulesByFilePath(rules: RuleFile[], filePath: string): RuleFile[] {
  const normalized = filePath.replace(/\\/g, "/");
  return rules.filter((rule) => {
    if (rule.language === "common") return true;
    return rule.paths.some((pattern) => {
      const regex = globToRegex(pattern);
      return regex.test(normalized);
    });
  });
}

export function getRulesForLanguage(rules: RuleFile[], language: string): RuleFile[] {
  const common = rules.filter((r) => r.language === "common");
  const specific = rules.filter((r) => r.language === language);
  return [...common, ...specific];
}

function globToRegex(glob: string): RegExp {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "{{GLOBSTAR}}")
    .replace(/\*/g, "{{STAR}}")
    .replace(/\?/g, "{{QMARK}}")
    .replace(/\{\{GLOBSTAR\}\}/g, ".*")
    .replace(/\{\{STAR\}\}/g, "[^/]*")
    .replace(/\{\{QMARK\}\}/g, "[^/]");
  return new RegExp(`^${escaped}$`);
}
