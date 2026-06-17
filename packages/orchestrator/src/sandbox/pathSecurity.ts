import * as path from "path";

export const VIRTUAL_PREFIXES = [
  "/mnt/user-data/workspace",
  "/mnt/user-data/uploads",
  "/mnt/user-data/outputs",
  "/mnt/skills",
] as const;

export type VirtualPrefix = (typeof VIRTUAL_PREFIXES)[number];

export interface PathValidationResult {
  valid: boolean;
  reason?: string;
  resolvedVirtual?: string;
}

export function rejectPathTraversal(virtualPath: string): PathValidationResult {
  const normalized = path.posix.normalize(virtualPath);

  if (virtualPath.includes("..")) {
    return { valid: false, reason: `Path traversal detected: "${virtualPath}" contains ".." segment` };
  }

  if (normalized !== virtualPath && normalized !== virtualPath + "/") {
    const afterNormalize = normalized.replace(/\/$/, "");
    if (afterNormalize !== virtualPath) {
      return { valid: false, reason: `Path traversal detected: "${virtualPath}" normalizes to "${normalized}"` };
    }
  }

  const matchesPrefix = VIRTUAL_PREFIXES.some((prefix) => virtualPath === prefix || virtualPath.startsWith(prefix + "/"));
  if (!matchesPrefix) {
    return { valid: false, reason: `Path "${virtualPath}" escapes virtual prefix; must be under one of: ${VIRTUAL_PREFIXES.join(", ")}` };
  }

  return { valid: true, resolvedVirtual: virtualPath };
}

export function resolveVirtualToHost(
  virtualPath: string,
  threadBaseDir: string,
): string {
  const result = rejectPathTraversal(virtualPath);
  if (!result.valid) {
    throw new Error(result.reason);
  }

  for (const prefix of VIRTUAL_PREFIXES) {
    if (virtualPath === prefix || virtualPath.startsWith(prefix + "/")) {
      const suffix = virtualPath.slice(prefix.length);
      return path.join(threadBaseDir, prefix.slice("/mnt".length).replace(/^\//, ""), suffix.replace(/^\//, ""));
    }
  }

  throw new Error(`Cannot resolve virtual path "${virtualPath}" — no matching prefix`);
}

export function resolveHostToVirtual(
  hostPath: string,
  threadBaseDir: string,
): string | null {
  const normalizedHost = path.normalize(hostPath);
  const normalizedBase = path.normalize(threadBaseDir);

  if (!normalizedHost.startsWith(normalizedBase + path.sep) && normalizedHost !== normalizedBase) {
    return null;
  }

  const relative = path.relative(normalizedBase, normalizedHost).replace(/\\/g, "/");

  for (const prefix of VIRTUAL_PREFIXES) {
    const prefixRelative = prefix.slice("/mnt".length + 1);
    if (relative === prefixRelative || relative.startsWith(prefixRelative + "/")) {
      const suffix = relative.slice(prefixRelative.length);
      return prefix + suffix;
    }
  }

  return null;
}

export function validateLocalBashCommandPaths(command: string, threadBaseDir: string): { valid: boolean; violations: string[] } {
  const violations: string[] = [];

  const windowsPathRegex = /[A-Za-z]:\\[^\s"'<>|&;]+/g;
  const unixPathRegex = /\/(?:home|etc|var|tmp|usr|opt|root|srv)\/[^\s"'<>|&;]+/g;

  let match: RegExpExecArray | null;
  const normalizedBase = path.normalize(threadBaseDir).toLowerCase();

  while ((match = windowsPathRegex.exec(command)) !== null) {
    const candidate = path.normalize(match[0]).toLowerCase();
    if (!candidate.startsWith(normalizedBase)) {
      violations.push(`Host path outside sandbox: "${match[0]}"`);
    }
  }

  while ((match = unixPathRegex.exec(command)) !== null) {
    const resolved = resolveHostToVirtual(match[0], threadBaseDir);
    if (resolved === null) {
      violations.push(`Host path outside sandbox: "${match[0]}"`);
    }
  }

  return { valid: violations.length === 0, violations };
}

export function maskLocalPathsInOutput(output: string, threadBaseDir: string): string {
  let masked = output;
  const normalizedBase = path.normalize(threadBaseDir);

  const hostPaths: string[] = [];

  const windowsDriveRegex = /[A-Za-z]:\\[^\s"'<>|&;]*[^\s"'<>|&;.,:!?\])}]/g;
  let m: RegExpExecArray | null;
  while ((m = windowsDriveRegex.exec(output)) !== null) {
    const candidate = path.normalize(m[0]);
    if (candidate.startsWith(normalizedBase + path.sep) || candidate === normalizedBase) {
      hostPaths.push(m[0]);
    }
  }

  const unixAbsRegex = /\/(?:home|etc|var|tmp|usr|opt|root|srv|mnt)\/[^\s"'<>|&;]*[^\s"'<>|&;.,:!?\])}]/g;
  while ((m = unixAbsRegex.exec(output)) !== null) {
    hostPaths.push(m[0]);
  }

  const sorted = hostPaths.sort((a, b) => b.length - a.length);
  for (const hostPath of sorted) {
    const virtualPath = resolveHostToVirtual(hostPath, threadBaseDir);
    if (virtualPath) {
      masked = masked.split(hostPath).join(virtualPath);
    }
  }

  return masked;
}
