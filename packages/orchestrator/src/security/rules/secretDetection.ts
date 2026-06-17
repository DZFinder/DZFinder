import type { ShieldRule, ShieldFinding, ScanContext } from "../ShieldScanner.ts";
import { getLineNumber } from "../ShieldScanner.ts";

function checkPatterns(
  text: string,
  rule: ShieldRule,
  context: ScanContext
): ShieldFinding[] {
  const findings: ShieldFinding[] = [];
  for (const pattern of rule.patterns) {
    const globalPattern = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
    let match: RegExpExecArray | null;
    while ((match = globalPattern.exec(text)) !== null) {
      const line = getLineNumber(text, match.index);
      findings.push({
        ruleId: rule.id,
        severity: rule.severity,
        message: `${rule.name}: ${rule.description}`,
        match: match[0],
        line,
      });
    }
  }
  return findings;
}

export function createSecretDetectionRules(): ShieldRule[] {
  const apiKeyRule: ShieldRule = {
    id: "secret-api-key",
    name: "API Key Exposure",
    severity: "critical",
    description: "Detects exposed API keys in source or output",
    patterns: [
      /\bsk-[a-zA-Z0-9]{20,}\b/,
      /\bkey-[a-zA-Z0-9]{16,}\b/,
      /(?:api[_-]?key|apikey)\s*[:=]\s*["'][a-zA-Z0-9_\-]{16,}["']/i,
      /\b(?:API_KEY|APIKEY)\s*[:=]\s*["'][^"']{16,}["']/,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  const awsKeyRule: ShieldRule = {
    id: "secret-aws-key",
    name: "AWS Access Key Exposure",
    severity: "critical",
    description: "Detects AWS access keys or secret access keys",
    patterns: [
      /\bAKIA[0-9A-Z]{16}\b/,
      /\bASIA[0-9A-Z]{16}\b/,
      /(?:aws[_-]?secret[_-]?access[_-]?key|AWS_SECRET_ACCESS_KEY)\s*[:=]\s*["'][a-zA-Z0-9/+=]{40}["']/i,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  const dbConnectionStringRule: ShieldRule = {
    id: "secret-db-connection",
    name: "Database Connection String with Password",
    severity: "critical",
    description: "Detects database connection strings containing embedded passwords",
    patterns: [
      /(?:mongodb|postgres|mysql|redis|mssql|postgresql|rediss):\/\/[^\s:]+:[^\s@]+@[^\s"']+/i,
      /(?:Server|Data Source)\s*=[^;]+;.*(?:Password|Pwd)\s*=[^;]+/i,
      /(?:password|pwd)\s*=\s*[^;\s"']+/i,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  const privateKeyRule: ShieldRule = {
    id: "secret-private-key",
    name: "Private Key Exposure",
    severity: "critical",
    description: "Detects private keys in PEM format",
    patterns: [
      /-----BEGIN\s+(?:RSA\s+)?PRIVATE KEY-----/,
      /-----BEGIN\s+EC\s+PRIVATE KEY-----/,
      /-----BEGIN\s+DSA\s+PRIVATE KEY-----/,
      /-----BEGIN\s+OPENSSH\s+PRIVATE KEY-----/,
      /-----BEGIN\s+PGP\s+PRIVATE KEY BLOCK-----/,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  const bearerTokenRule: ShieldRule = {
    id: "secret-bearer-token",
    name: "Bearer Token in URL",
    severity: "high",
    description: "Detects bearer tokens passed in URLs or query parameters",
    patterns: [
      /[?&]access_token=[a-zA-Z0-9_\-\.]+/i,
      /[?&]token=[a-zA-Z0-9_\-\.]{20,}/i,
      /Authorization:\s*Bearer\s+[a-zA-Z0-9_\-\.]{20,}/i,
      /bearer\s+[a-zA-Z0-9_\-\.]{20,}/i,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  const genericSecretRule: ShieldRule = {
    id: "secret-generic-assignment",
    name: "Hardcoded Secret Assignment",
    severity: "high",
    description: "Detects hardcoded password or secret assignments in code",
    patterns: [
      /(?:password|passwd|pass)\s*[:=]\s*["'][^"']{4,}["']/i,
      /(?:secret|token|credential)\s*[:=]\s*["'][^"']{8,}["']/i,
      /(?:SECRET|TOKEN|CREDENTIAL|PASSWORD)\s*[:=]\s*["'][^"']{4,}["']/,
    ],
    check(text, context) {
      if (context.source === "code") {
        const filtered: ShieldFinding[] = [];
        for (const f of checkPatterns(text, this, context)) {
          const lineText = text.split("\n")[f.line! - 1] ?? "";
          if (
            !lineText.includes("process.env") &&
            !lineText.includes("ENV[") &&
            !lineText.includes("os.environ") &&
            !lineText.includes("config.") &&
            !lineText.includes("getConfig") &&
            !lineText.includes("placeholder") &&
            !lineText.includes("example") &&
            !lineText.includes("your-") &&
            !lineText.includes("<") &&
            !lineText.includes("${")
          ) {
            filtered.push(f);
          }
        }
        return filtered;
      }
      return checkPatterns(text, this, context);
    },
  };

  return [
    apiKeyRule,
    awsKeyRule,
    dbConnectionStringRule,
    privateKeyRule,
    bearerTokenRule,
    genericSecretRule,
  ];
}
