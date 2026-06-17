export interface EnvValidationResult {
  valid: boolean;
  errors: Array<{ variable: string; issue: string; severity: "critical" | "warning" }>;
}

const PLACEHOLDER_VALUES = [
  /^changeme$/i,
  /^your[_-]?key[_-]?here$/i,
  /^dummy$/i,
  /^test$/i,
  /^sk-dummy/i,
  /^example/i,
  /^replace[_-]?me$/i,
  /^insert[_-]?here$/i,
  /^todo$/i,
  /^xxx+$/i,
  /^default$/i,
  /^placeholder$/i,
  /^\<.*\>$/,
];

const SECRET_VALUE_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\bAKIA[A-Z0-9]{16}\b/,
  /\b(?:api[_-]?key|apikey|secret|token|password|passwd|pwd)\s*[=:]/i,
  /-----BEGIN\s+[A-Z\s]*PRIVATE KEY-----/,
  /\b(?:postgresql|mysql|mongodb|redis):\/\/[^\s"'<>]+/,
];

const WEAK_PASSWORDS = [
  "password",
  "admin",
  "root",
  "postgres",
  "123456",
  "qwerty",
  "letmein",
  "welcome",
  "monkey",
  "dragon",
  "master",
  "abc123",
];

function isPlaceholderValue(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0) return true;
  return PLACEHOLDER_VALUES.some((p) => p.test(trimmed));
}

export function validateEnvSecure(
  requiredVars: string[],
  optionalVars?: string[],
): EnvValidationResult {
  const errors: EnvValidationResult["errors"] = [];

  for (const varName of requiredVars) {
    const value = process.env[varName];

    if (value === undefined || value === null) {
      errors.push({
        variable: varName,
        issue: "Required environment variable is not set",
        severity: "critical",
      });
      continue;
    }

    if (value.trim().length === 0) {
      errors.push({
        variable: varName,
        issue: "Required environment variable is empty",
        severity: "critical",
      });
      continue;
    }

    if (isPlaceholderValue(value)) {
      errors.push({
        variable: varName,
        issue: `Environment variable contains a placeholder value: "${value.slice(0, 20)}${value.length > 20 ? "..." : ""}"`,
        severity: "critical",
      });
    }
  }

  if (optionalVars) {
    for (const varName of optionalVars) {
      const value = process.env[varName];
      if (value !== undefined && value !== null && isPlaceholderValue(value)) {
        errors.push({
          variable: varName,
          issue: `Optional environment variable contains a placeholder value: "${value.slice(0, 20)}${value.length > 20 ? "..." : ""}"`,
          severity: "warning",
        });
      }
    }
  }

  return {
    valid: errors.filter((e) => e.severity === "critical").length === 0,
    errors,
  };
}

export function checkForViteSecrets(
  envVars: Record<string, string>,
): Array<{ variable: string; issue: string }> {
  const issues: Array<{ variable: string; issue: string }> = [];

  for (const [key, value] of Object.entries(envVars)) {
    if (!key.startsWith("VITE_")) continue;

    for (const pattern of SECRET_VALUE_PATTERNS) {
      if (pattern.test(value)) {
        issues.push({
          variable: key,
          issue: `VITE_ prefixed variable exposes a secret value — VITE_ variables are embedded in client-side bundles and are publicly visible`,
        });
        break;
      }
    }
  }

  return issues;
}

export function checkForWeakSecrets(
  envVars: Record<string, string>,
): Array<{ variable: string; issue: string }> {
  const issues: Array<{ variable: string; issue: string }> = [];

  for (const [key, value] of Object.entries(envVars)) {
    const upperKey = key.toUpperCase();

    if (upperKey === "AUTH_SECRET" || upperKey === "NEXTAUTH_SECRET" || upperKey === "SESSION_SECRET") {
      if (value.length < 32) {
        issues.push({
          variable: key,
          issue: `Secret is too short (${value.length} chars) — should be at least 32 characters for cryptographic security`,
        });
      }

      if (WEAK_PASSWORDS.some((weak) => value.toLowerCase().includes(weak))) {
        issues.push({
          variable: key,
          issue: "Secret contains a common/weak password pattern",
        });
      }

      const uniqueChars = new Set(value).size;
      if (uniqueChars < 8) {
        issues.push({
          variable: key,
          issue: `Secret has low entropy (only ${uniqueChars} unique characters) — use a cryptographically random value`,
        });
      }
    }

    if (
      upperKey.includes("POSTGRES") &&
      (upperKey.includes("URL") || upperKey.includes("CONNECTION"))
    ) {
      try {
        const url = new URL(value);
        const password = decodeURIComponent(url.password ?? "");
        if (password.length > 0 && WEAK_PASSWORDS.includes(password.toLowerCase())) {
          issues.push({
            variable: key,
            issue: `Database connection uses a weak default password: "${password}"`,
          });
        }
        if (password.length > 0 && (password === "postgres" || password === "admin")) {
          issues.push({
            variable: key,
            issue: `Database connection uses the default "${password}" password — change this in production`,
          });
        }
      } catch {
        if (value.includes("postgres:postgres@") || value.includes("admin:admin@")) {
          issues.push({
            variable: key,
            issue: "Database connection string contains default credentials",
          });
        }
      }
    }

    if (upperKey.includes("JWT") && upperKey.includes("SECRET")) {
      if (value.length < 32) {
        issues.push({
          variable: key,
          issue: `JWT secret is too short (${value.length} chars) — should be at least 32 characters`,
        });
      }
    }

    if (upperKey === "NODE_ENV") {
      if (value === "production") {
        for (const [otherKey, otherValue] of Object.entries(envVars)) {
          if (otherKey.toUpperCase() === "AUTH_SECRET" && otherValue === "development-secret") {
            issues.push({
              variable: otherKey,
              issue: "Production environment is using a development secret value",
            });
          }
        }
      }
    }
  }

  return issues;
}
