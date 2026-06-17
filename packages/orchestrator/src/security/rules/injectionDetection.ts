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

export function createInjectionDetectionRules(): ShieldRule[] {
  const sqlInjectionRule: ShieldRule = {
    id: "injection-sql",
    name: "SQL Injection",
    severity: "critical",
    description: "Detects potential SQL injection patterns in input or output",
    patterns: [
      /['"]\s*(?:OR|AND)\s+\d+\s*=\s*\d+/i,
      /UNION\s+(?:ALL\s+)?SELECT\b/i,
      /;\s*(?:DROP|DELETE|ALTER|TRUNCATE|CREATE)\s+(?:TABLE|DATABASE|INDEX)/i,
      /(?:SELECT|INSERT|UPDATE|DELETE)\s+['"\w`]+\s.*(?:FROM|INTO|SET|WHERE)\s+['"\w`]+/i,
      /(?:EXEC|EXECUTE)\s*\(\s*['"]/i,
      /xp_cmdshell/i,
      /INFORMATION_SCHEMA/i,
      /WAITFOR\s+DELAY/i,
      /['"];\s*(?:SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE)\b/i,
    ],
    check(text, context) {
      if (context.source === "code") {
        const filtered: ShieldFinding[] = [];
        for (const f of checkPatterns(text, this, context)) {
          const lineText = text.split("\n")[f.line! - 1] ?? "";
          if (!lineText.includes("//") && !lineText.includes("/*") && !lineText.includes("#")) {
            filtered.push(f);
          }
        }
        return filtered;
      }
      if (context.source === "input") {
        const filtered: ShieldFinding[] = [];
        for (const f of checkPatterns(text, this, context)) {
          const match = f.match ?? "";
          const hasSqlQuotes = /['"]\s*(?:OR|AND)\s|['"];\s*(?:SELECT|DROP)/i.test(match);
          const hasUnion = /UNION\s+(?:ALL\s+)?SELECT/i.test(match);
          const hasDropOrDestructive = /;\s*(?:DROP|TRUNCATE|ALTER)\s/i.test(match);
          const hasExecOrXp = /(?:EXEC\s*\(|xp_cmdshell)/i.test(match);
          const hasInfoSchema = /INFORMATION_SCHEMA/i.test(match);
          const hasTautology = /\d+\s*=\s*\d+/.test(match) && /['"]/.test(match);
          if (hasSqlQuotes || hasUnion || hasDropOrDestructive || hasExecOrXp || hasInfoSchema || hasTautology) {
            filtered.push(f);
          }
        }
        return filtered;
      }
      return checkPatterns(text, this, context);
    },
  };

  const xssRule: ShieldRule = {
    id: "injection-xss",
    name: "Cross-Site Scripting (XSS)",
    severity: "high",
    description: "Detects potential XSS attack patterns",
    patterns: [
      /<script\b[^>]*>/i,
      /<\/script>/i,
      /javascript\s*:/i,
      /\bon(?:error|load|click|mouseover|focus|blur|submit|change)\s*=\s*["']?/i,
      /<img\b[^>]*\bon\w+\s*=/i,
      /<svg\b[^>]*\bon\w+\s*=/i,
      /<iframe\b/i,
      /document\.(?:cookie|write|domain)/i,
      /expression\s*\(/i,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  const commandInjectionRule: ShieldRule = {
    id: "injection-command",
    name: "Command Injection",
    severity: "critical",
    description: "Detects potential OS command injection patterns",
    patterns: [
      /`[^`]*\$\{[^}]+\}[^`]*`/,
      /\$\([^)]+\)/,
      /\|\s*(?:bash|sh|cmd|powershell|nc|ncat|netcat|wget|curl)\b/i,
      /;\s*(?:rm\s|del\s|format\s|shutdown|reboot|kill\s|pkill|chmod|chown)\b/i,
      />&2/,
    ],
    check(text, context) {
      if (context.source === "input") {
        const filtered: ShieldFinding[] = [];
        for (const f of checkPatterns(text, this, context)) {
          const match = f.match ?? "";
          const hasPipe = /\|\s*(?:bash|sh|cmd|powershell|nc|ncat|netcat|wget|curl)\b/i.test(match);
          const hasDestructive = /;\s*(?:rm\s|del\s|format\s|shutdown|reboot|kill\s|pkill|chmod|chown)\b/i.test(match);
          const hasSubshell = /\$\(/.test(match) && /(?:rm|del|format|shutdown|wget|curl|bash|sh)\b/i.test(match);
          if (hasPipe || hasDestructive || hasSubshell) {
            filtered.push(f);
          }
        }
        return filtered;
      }
      if (context.source === "code") {
        const filtered: ShieldFinding[] = [];
        for (const f of checkPatterns(text, this, context)) {
          const lineText = text.split("\n")[f.line! - 1] ?? "";
          if (
            !lineText.includes("//") &&
            !lineText.includes("/*") &&
            lineText.trim().startsWith("*") === false
          ) {
            filtered.push(f);
          }
        }
        return filtered;
      }
      return checkPatterns(text, this, context);
    },
  };

  const pathTraversalRule: ShieldRule = {
    id: "injection-path-traversal",
    name: "Path Traversal",
    severity: "high",
    description: "Detects directory traversal attempts",
    patterns: [
      /\.\.[\\/]/,
      /\.\.[\\/]\.\.[\\/]/,
      /%2e%2e[\\/=%]/i,
      /%252e/i,
      /\.\.%2f/i,
      /%2e%2e%2f/i,
      /%2e%2e%5c/i,
      /\.\.%5c/i,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  const ldapInjectionRule: ShieldRule = {
    id: "injection-ldap",
    name: "LDAP Injection",
    severity: "high",
    description: "Detects potential LDAP injection patterns",
    patterns: [
      /\)\s*\(\s*\|/,
      /\)\s*\(\s*&/,
      /\*\)\s*\(/,
      /\(\s*\|\s*\(/,
      /\(\s*&\s*\(/,
      /(?:cn|uid|ou|dc|o)\s*=\s*[*()\\]/i,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  return [
    sqlInjectionRule,
    xssRule,
    commandInjectionRule,
    pathTraversalRule,
    ldapInjectionRule,
  ];
}
