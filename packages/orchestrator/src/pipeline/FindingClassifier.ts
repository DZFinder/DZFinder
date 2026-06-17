import type { Finding, FindingAction, FindingSeverity } from "./types.ts";

export interface ClassifiableIssue {
  severity: FindingSeverity;
  message: string;
  file?: string;
  line?: number;
}

const BUSINESS_LOGIC_PATTERNS = [
  /\b(if|else|switch|case)\s*\(.*balance/i,
  /\b(if|else|switch|case)\s*\(.*amount/i,
  /\b(if|else|switch|case)\s*\(.*price/i,
  /\b(if|else|switch|case)\s*\(.*discount/i,
  /\b(if|else|switch|case)\s*\(.*permission/i,
  /\b(if|else|switch|case)\s*\(.*auth(oriz|entic)?at/i,
  /\breturn\s+(true|false)\s*;/i,
  /\b(!==?|===?)\s*(0|null|undefined|""|'')\s*\)/i,
];

const FORMATTING_PATTERNS = [
  /\bformatting\b/i,
  /\bindentation\b/i,
  /\btrailing\s+space/i,
  /\bmissing\s+semicolon/i,
  /\bextra\s+semicolon/i,
  /\bline\s+length\b/i,
  /\bwhite\s*space\b/i,
  /\bbrace\s+style/i,
  /\bquote\s+style/i,
];

const IMPORT_PATTERNS = [
  /\bmissing\s+import/i,
  /\bunused\s+import/i,
  /\bimport\s+not\s+found/i,
  /\bimport\s+order/i,
];

const LINT_PATTERNS = [
  /\blint\b/i,
  /\beslint\b/i,
  /\bnaming\s+convention/i,
  /\bno-unused-var/i,
  /\bno-console/i,
  /\bprefer-const/i,
  /\bno-redeclare/i,
];

const SECURITY_PATTERNS = [
  /\bsecurity\b/i,
  /\bvulnerabilit/i,
  /\bXSS\b/i,
  /\bCSRF\b/i,
  /\binject(i|o)n\b/i,
  /\bsanitiz/i,
  /\bescap(e|ing)\b/i,
  /\bhardcoded\s+(secret|key|password|token|credential)/i,
];

const ERROR_HANDLING_PATTERNS = [
  /\berror\s+handling\b/i,
  /\bmissing\s+(error|exception|catch|try)/i,
  /\bunhandled\s+(error|exception|promise\s+rejection)/i,
  /\bcatch\s+block\b/i,
  /\bedge\s+case/i,
  /\bnull\s+check/i,
  /\bundefined\s+check/i,
];

const INTENT_CHALLENGE_PATTERNS = [
  /\bseems\s+unnecessary\b/i,
  /\bappears\s+unused\b/i,
  /\bthis\s+(feature|function|method)\s+(is\s+)?not\s+needed/i,
  /\bconsider\s+removing\b/i,
  /\bunnecessary\s+(code|complexity|abstraction)/i,
  /\bduplicate\s+(logic|functionality|code)/i,
  /\bthis\s+deletion\s+(looks|seems)/i,
  /\bwrong\s+(direction|approach|design)/i,
];

export class FindingClassifier {
  static classify(issue: ClassifiableIssue, userIntent: string): FindingAction {
    if (this.challengesIntent(issue, userIntent)) return "ask-user";
    if (this.changesBusinessLogic(issue)) return "ask-user";
    if (this.isProductDecision(issue)) return "ask-user";
    if (issue.severity === "error") return "ask-user";

    if (this.isFormatting(issue)) return "auto-fix";
    if (this.isMissingImport(issue)) return "auto-fix";
    if (this.isLintViolation(issue)) return "auto-fix";
    if (this.isSecurityHardening(issue)) return "auto-fix";
    if (this.isErrorHandling(issue)) return "auto-fix";

    if (issue.severity === "info") return "no-op";

    return "auto-fix";
  }

  static classifyFindings(
    issues: ClassifiableIssue[],
    userIntent: string,
  ): import("./types.ts").Finding[] {
    return issues.map((issue, index) => ({
      id: `finding-${crypto.randomUUID().slice(0, 8)}-${index}`,
      severity: issue.severity,
      file: issue.file,
      line: issue.line,
      description: issue.message,
      action: this.classify(issue, userIntent),
      source: "agent" as const,
    }));
  }

  static hasAskUserFindings(findings: import("./types.ts").Finding[]): boolean {
    return findings.some((f) => f.action === "ask-user");
  }

  static hasActionableFindings(findings: import("./types.ts").Finding[]): boolean {
    return findings.some((f) => f.action !== "no-op");
  }

  static autoFixableFindings(findings: import("./types.ts").Finding[]): import("./types.ts").Finding[] {
    return findings.filter((f) => f.action === "auto-fix");
  }

  static askUserFindings(findings: import("./types.ts").Finding[]): import("./types.ts").Finding[] {
    return findings.filter((f) => f.action === "ask-user");
  }

  static mergeUserOverrides(
    findings: import("./types.ts").Finding[],
    instructions: Record<string, string>,
    added: import("./types.ts").Finding[],
  ): import("./types.ts").Finding[] {
    const merged = findings.map((f) => {
      if (instructions[f.id]) {
        return { ...f, userInstructions: instructions[f.id], source: "user" as const };
      }
      return f;
    });
    return [...merged, ...added];
  }

  private static challengesIntent(issue: ClassifiableIssue, userIntent: string): boolean {
    if (!userIntent) return false;
    return INTENT_CHALLENGE_PATTERNS.some((p) => p.test(issue.message));
  }

  private static changesBusinessLogic(issue: ClassifiableIssue): boolean {
    return BUSINESS_LOGIC_PATTERNS.some((p) => p.test(issue.message));
  }

  private static isProductDecision(issue: ClassifiableIssue): boolean {
    const productKeywords = /\b(feature|requirement|product|business\s+rule|user\s+experience|UX)\b/i;
    return productKeywords.test(issue.message) && issue.severity !== "info";
  }

  private static isFormatting(issue: ClassifiableIssue): boolean {
    return FORMATTING_PATTERNS.some((p) => p.test(issue.message));
  }

  private static isMissingImport(issue: ClassifiableIssue): boolean {
    return IMPORT_PATTERNS.some((p) => p.test(issue.message));
  }

  private static isLintViolation(issue: ClassifiableIssue): boolean {
    return LINT_PATTERNS.some((p) => p.test(issue.message));
  }

  private static isSecurityHardening(issue: ClassifiableIssue): boolean {
    return SECURITY_PATTERNS.some((p) => p.test(issue.message));
  }

  private static isErrorHandling(issue: ClassifiableIssue): boolean {
    return ERROR_HANDLING_PATTERNS.some((p) => p.test(issue.message));
  }
}
