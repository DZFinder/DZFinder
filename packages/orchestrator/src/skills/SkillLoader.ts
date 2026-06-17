import * as fs from "fs/promises";
import * as path from "path";
import type { SkillDomain, SkillDefinition } from "../types.ts";
import { stripHtmlComments } from "./ProgressiveSkillLoader.ts";

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/;

const DEFAULT_MAX_SKILL_FILE_SIZE = 10 * 1024 * 1024;

export interface SkillLoaderConfig {
  maxSkillFileSize: number;
  stripHtmlComments: boolean;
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
      } else if (val.startsWith('"') && val.endsWith('"')) {
        val = val.slice(1, -1);
      } else if (val.startsWith("'") && val.endsWith("'")) {
        val = val.slice(1, -1);
      }
    }
    meta[key] = val;
  }
  return { meta, body: m[2]!.trim() };
}

const CATEGORY_TO_DOMAIN: Record<string, SkillDomain> = {
  "code-quality": "code",
  "core-workflow": "core-workflow",
  "security": "security",
  "framework": "framework",
  "devops": "devops",
  "documentation": "documentation",
  "optimization": "optimization",
  "orchestration": "orchestration",
  "research": "research",
  "data-ml": "data-ml",
  "domain": "battery",
  "browser": "browser",
  "data-processing": "data-processing",
  "cybersecurity": "security",
};

const VALID_DOMAINS = new Set<SkillDomain>([
  "code",
  "core-workflow",
  "security",
  "framework",
  "devops",
  "documentation",
  "optimization",
  "orchestration",
  "research",
  "data-ml",
  "battery",
  "browser",
  "data-processing",
]);

function resolveDomain(raw: string): SkillDomain {
  if (VALID_DOMAINS.has(raw as SkillDomain)) return raw as SkillDomain;
  if (raw in CATEGORY_TO_DOMAIN) return CATEGORY_TO_DOMAIN[raw]!;
  return "code";
}

export async function loadSkillFromDir(dir: string, config?: Partial<SkillLoaderConfig>): Promise<SkillDefinition | null> {
  const maxFileSize = config?.maxSkillFileSize ?? DEFAULT_MAX_SKILL_FILE_SIZE;
  const shouldStripComments = config?.stripHtmlComments ?? true;

  const skillFile = path.join(dir, "SKILL.md");
  try {
    const stat = await fs.stat(skillFile);
    if (stat.size > maxFileSize) {
      return null;
    }

    let raw = await fs.readFile(skillFile, "utf-8");

    if (shouldStripComments) {
      raw = stripHtmlComments(raw);
    }

    const { meta, body } = parseFrontmatter(raw);
    const name = typeof meta.name === "string" ? meta.name : path.basename(dir);
    const description = typeof meta.description === "string" ? meta.description : "";
    const rawDomain = typeof meta.domain === "string" ? meta.domain : (typeof meta.category === "string" ? meta.category : "code");
    const domain: SkillDomain = resolveDomain(rawDomain);
    const subdomain = typeof meta.subdomain === "string" ? meta.subdomain : "";
    const tags = Array.isArray(meta.tags) ? (meta.tags as string[]) : (Array.isArray(meta.triggers) ? (meta.triggers as string[]) : []);
    const origin = meta.origin === "community" ? "community" : "agentix";
    const tools = Array.isArray(meta.tools) ? (meta.tools as string[]) : undefined;
    const allowedTools = Array.isArray(meta.allowedTools) ? (meta.allowedTools as string[]) : undefined;
    const location = `/mnt/skills/${domain}/${name}/SKILL.md`;
    return { name, description, domain, subdomain, tags, origin, tools, allowedTools, body, content: body, location };
  } catch {
    return null;
  }
}

export async function loadAllSkills(rootDir: string, config?: Partial<SkillLoaderConfig>): Promise<SkillDefinition[]> {
  const skills: SkillDefinition[] = [];
  let entries: string[];
  try {
    entries = await fs.readdir(rootDir);
  } catch {
    return skills;
  }
  for (const domainDir of entries) {
    const dDir = path.join(rootDir, domainDir);
    const stat = await fs.stat(dDir).catch(() => null);
    if (!stat?.isDirectory()) continue;
    const skillDirs = await fs.readdir(dDir);
    for (const skillDir of skillDirs) {
      const fullDir = path.join(dDir, skillDir);
      const sStat = await fs.stat(fullDir).catch(() => null);
      if (!sStat?.isDirectory()) continue;
      const skill = await loadSkillFromDir(fullDir, config);
      if (skill) skills.push(skill);
    }
  }
  return skills;
}
