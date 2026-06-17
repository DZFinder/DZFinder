import * as path from "path";
import * as fs from "fs";
import type { PolicyDocument } from "./types.ts";
import { loadPolicyFromYaml, loadPolicyFromJson } from "./loader.ts";

export function discoverPolicies(actionPath: string, rootDir: string): PolicyDocument[] {
  const resolvedAction = path.resolve(rootDir, actionPath);
  const resolvedRoot = path.resolve(rootDir);

  const relative = path.relative(resolvedRoot, resolvedAction);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return [];
  }

  const discovered: PolicyDocument[] = [];
  let current = resolvedAction;

  while (true) {
    for (const filename of ["governance.yaml", "governance.yml"]) {
      const filePath = path.join(current, filename);
      if (fs.existsSync(filePath)) {
        try {
          const doc = loadPolicyFromYaml(filePath);
          discovered.push(doc);
          if (!doc.inherit) {
            discovered.reverse();
            return discovered;
          }
        } catch {}
      }
    }

    if (path.normalize(current) === path.normalize(resolvedRoot)) break;

    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  discovered.reverse();
  return discovered;
}
