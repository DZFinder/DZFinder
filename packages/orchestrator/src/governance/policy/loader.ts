import * as fs from "fs";
import * as path from "path";
import { parse as yamlParse } from "yaml";
import type { PolicyDocument, PolicyRule, PolicyDefaults, PolicyCondition } from "./types.ts";

function validateCondition(raw: any): PolicyCondition {
  return {
    field: String(raw.field ?? ""),
    operator: raw.operator ?? "eq",
    value: raw.value,
  };
}

function validateRule(raw: any): PolicyRule {
  return {
    name: String(raw.name ?? "unnamed"),
    condition: validateCondition(raw.condition ?? {}),
    action: raw.action ?? "deny",
    priority: Number(raw.priority ?? 0),
    message: String(raw.message ?? ""),
    override: Boolean(raw.override ?? false),
    scope: raw.scope ?? "global",
  };
}

function validateDefaults(raw: any): PolicyDefaults {
  return {
    action: raw.action ?? "allow",
    maxTokens: Number(raw.maxTokens ?? 4096),
    maxToolCalls: Number(raw.maxToolCalls ?? 50),
    confidenceThreshold: Number(raw.confidenceThreshold ?? 0.8),
  };
}

function validateDocument(raw: any): PolicyDocument {
  const rules = Array.isArray(raw.rules) ? raw.rules.map(validateRule) : [];
  return {
    version: String(raw.version ?? "1.0"),
    name: String(raw.name ?? "unnamed"),
    description: String(raw.description ?? ""),
    rules,
    defaults: validateDefaults(raw.defaults ?? {}),
    inherit: raw.inherit !== false,
    scope: raw.scope ?? null,
  };
}

export function loadPolicyFromYaml(filePath: string): PolicyDocument {
  const content = fs.readFileSync(filePath, "utf-8");
  const parsed = yamlParse(content);
  if (!parsed || typeof parsed !== "object") {
    throw new Error(`Failed to parse YAML policy: ${filePath}`);
  }
  return validateDocument(parsed);
}

export function loadPolicyFromJson(filePath: string): PolicyDocument {
  const content = fs.readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(content);
  return validateDocument(parsed);
}

export function loadPoliciesFromDir(dirPath: string): PolicyDocument[] {
  const policies: PolicyDocument[] = [];

  if (!fs.existsSync(dirPath)) return policies;

  const entries = fs.readdirSync(dirPath);
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry);
    const stat = fs.statSync(fullPath);
    if (stat.isFile()) {
      const ext = path.extname(entry).toLowerCase();
      try {
        if (ext === ".yaml" || ext === ".yml") {
          policies.push(loadPolicyFromYaml(fullPath));
        } else if (ext === ".json") {
          policies.push(loadPolicyFromJson(fullPath));
        }
      } catch (err) {
        console.error(`[PolicyLoader] Failed to load ${fullPath}:`, err);
      }
    }
  }

  return policies;
}
