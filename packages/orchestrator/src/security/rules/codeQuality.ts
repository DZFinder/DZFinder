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

export function createCodeQualitySecurityRules(): ShieldRule[] {
  const evalRule: ShieldRule = {
    id: "codequality-eval",
    name: "eval() Usage",
    severity: "high",
    description: "Detects usage of eval() which can execute arbitrary code",
    patterns: [
      /\beval\s*\(/,
      /new\s+Function\s*\(/,
    ],
    check(text, context) {
      if (context.source !== "code") return [];
      const findings: ShieldFinding[] = [];
      for (const f of checkPatterns(text, this, context)) {
        const lineText = text.split("\n")[f.line! - 1] ?? "";
        if (
          !lineText.includes("//") &&
          !lineText.includes("/*") &&
          lineText.trim().startsWith("*") === false &&
          !lineText.includes("no-eval") &&
          !lineText.includes("eslint-disable")
        ) {
          findings.push(f);
        }
      }
      return findings;
    },
  };

  const innerHTMLRule: ShieldRule = {
    id: "codequality-innerhtml",
    name: "innerHTML Assignment",
    severity: "high",
    description: "Detects innerHTML assignment which can lead to XSS",
    patterns: [
      /\.innerHTML\s*=/,
    ],
    check(text, context) {
      if (context.source !== "code") return [];
      const findings: ShieldFinding[] = [];
      for (const f of checkPatterns(text, this, context)) {
        const lineText = text.split("\n")[f.line! - 1] ?? "";
        if (
          !lineText.includes("//") &&
          !lineText.includes("/*") &&
          lineText.trim().startsWith("*") === false &&
          !lineText.includes("sanitize") &&
          !lineText.includes("DOMPurify")
        ) {
          findings.push(f);
        }
      }
      return findings;
    },
  };

  const dangerouslySetInnerHTMLRule: ShieldRule = {
    id: "codequality-dangerously-set-innerhtml",
    name: "dangerouslySetInnerHTML Usage",
    severity: "high",
    description: "Detects React dangerouslySetInnerHTML which bypasses XSS protections",
    patterns: [
      /dangerouslySetInnerHTML/,
    ],
    check(text, context) {
      if (context.source !== "code") return [];
      const findings: ShieldFinding[] = [];
      for (const f of checkPatterns(text, this, context)) {
        const lineText = text.split("\n")[f.line! - 1] ?? "";
        if (
          !lineText.includes("sanitize") &&
          !lineText.includes("DOMPurify") &&
          !lineText.includes("eslint-disable")
        ) {
          findings.push(f);
        }
      }
      return findings;
    },
  };

  const anyTypeRule: ShieldRule = {
    id: "codequality-any-type",
    name: "TypeScript 'any' Type Assertion",
    severity: "medium",
    description: "Detects usage of 'any' type which circumvents type safety",
    patterns: [
      /:\s*any\b/,
      /as\s+any\b/,
      /<any>/,
    ],
    check(text, context) {
      if (context.source !== "code" || (context.language && context.language !== "typescript")) {
        if (context.language && context.language !== "typescript") return [];
      }
      const findings: ShieldFinding[] = [];
      for (const f of checkPatterns(text, this, context)) {
        const lineText = text.split("\n")[f.line! - 1] ?? "";
        if (
          !lineText.includes("//") &&
          !lineText.includes("/*") &&
          lineText.trim().startsWith("*") === false &&
          !lineText.includes("@ts-ignore") &&
          !lineText.includes("eslint-disable")
        ) {
          findings.push(f);
        }
      }
      return findings;
    },
  };

  const tlsValidationRule: ShieldRule = {
    id: "codequality-tls-reject",
    name: "Disabled TLS Validation",
    severity: "high",
    description: "Detects disabled TLS certificate validation which enables MITM attacks",
    patterns: [
      /NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0["']?/,
      /rejectUnauthorized\s*:\s*false/,
      /verify\s*:\s*false/,
      /SSL_VERIFYPEER\s*=\s*false/i,
      /CURLOPT_SSL_VERIFYPEER\s*=\s*false/i,
    ],
    check(text, context) {
      return checkPatterns(text, this, context);
    },
  };

  const hardcodedInternalUrlRule: ShieldRule = {
    id: "codequality-hardcoded-internal-url",
    name: "Hardcoded Internal URL",
    severity: "medium",
    description: "Detects hardcoded URLs with internal hostnames that may expose infrastructure",
    patterns: [
      /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/i,
      /https?:\/\/[a-zA-Z][\w\-]*\.internal\b/i,
      /https?:\/\/[a-zA-Z][\w\-]*\.corp\b/i,
      /https?:\/\/[a-zA-Z][\w\-]*\.local\b/i,
    ],
    check(text, context) {
      if (context.source !== "code") return [];
      const findings: ShieldFinding[] = [];
      for (const f of checkPatterns(text, this, context)) {
        const lineText = text.split("\n")[f.line! - 1] ?? "";
        if (
          !lineText.includes("//") &&
          !lineText.includes("/*") &&
          lineText.trim().startsWith("*") === false &&
          !lineText.includes("example.com") &&
          !lineText.includes("test") &&
          !lineText.includes("spec") &&
          !lineText.includes("fixture") &&
          !lineText.includes("mock")
        ) {
          findings.push(f);
        }
      }
      return findings;
    },
  };

  return [
    evalRule,
    innerHTMLRule,
    dangerouslySetInnerHTMLRule,
    anyTypeRule,
    tlsValidationRule,
    hardcodedInternalUrlRule,
  ];
}
