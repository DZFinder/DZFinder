export interface ShieldRule {
  id: string;
  name: string;
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  patterns: RegExp[];
  check(text: string, context: ScanContext): ShieldFinding[];
}

export interface ShieldFinding {
  ruleId: string;
  severity: "critical" | "high" | "medium" | "low";
  message: string;
  match: string;
  line?: number;
}

export interface ScanContext {
  filePath?: string;
  language?: string;
  source: "input" | "output" | "code";
}

const SEVERITY_ORDER: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function getLineNumber(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text[i] === "\n") line++;
  }
  return line;
}

export class ShieldScanner {
  private rules: Map<string, ShieldRule> = new Map();

  register(rule: ShieldRule): void {
    this.rules.set(rule.id, rule);
  }

  registerDefenseVectors(vectors: Array<import("../governance/prompt-defense/types.ts").DefenseVector>): void {
    for (const vector of vectors) {
      const rule: ShieldRule = {
        id: `prompt-defense-${vector.id}`,
        name: vector.name,
        severity: "high",
        description: vector.description,
        patterns: [],
        check: (text: string, _context: ScanContext): ShieldFinding[] => {
          return vector.scan(text);
        },
      };
      this.rules.set(rule.id, rule);
    }
  }

  scan(text: string, context: ScanContext): ShieldFinding[] {
    const findings: ShieldFinding[] = [];
    for (const rule of this.rules.values()) {
      try {
        findings.push(...rule.check(text, context));
      } catch (err) {
        console.warn(
          `[ShieldScanner] Rule "${rule.id}" (${rule.name}) failed:`,
          err,
        );
      }
    }
    findings.sort(
      (a, b) => (SEVERITY_ORDER[a.severity] ?? 99) - (SEVERITY_ORDER[b.severity] ?? 99)
    );
    return findings;
  }

  scanFile(
    content: string,
    filePath: string,
    language?: string
  ): ShieldFinding[] {
    const ext = filePath.split(".").pop()?.toLowerCase();
    const langMap: Record<string, string> = {
      ts: "typescript",
      tsx: "typescript",
      js: "javascript",
      jsx: "javascript",
      py: "python",
      rb: "ruby",
      go: "go",
      rs: "rust",
      java: "java",
      cs: "csharp",
      php: "php",
      sql: "sql",
      html: "html",
      htm: "html",
      css: "css",
      json: "json",
      yaml: "yaml",
      yml: "yaml",
      xml: "xml",
      md: "markdown",
      sh: "shell",
      bash: "shell",
    };
    return this.scan(content, {
      filePath,
      language: language ?? langMap[ext ?? ""] ?? ext,
      source: "code",
    });
  }

  getRules(): ShieldRule[] {
    return Array.from(this.rules.values());
  }

  getRulesBySeverity(severity: string): ShieldRule[] {
    return this.getRules().filter((r) => r.severity === severity);
  }
}

export { SEVERITY_ORDER, getLineNumber };
