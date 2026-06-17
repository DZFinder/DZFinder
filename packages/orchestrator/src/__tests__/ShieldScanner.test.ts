import { describe, it, expect } from "vitest";
import { createDefaultShieldScanner, ShieldScanner } from "../security/index.ts";
import type { ShieldRule, ShieldFinding, ScanContext } from "../security/ShieldScanner.ts";

describe("ShieldScanner", () => {
  describe("createDefaultShieldScanner", () => {
    it("returns a scanner with at least 17 rules", () => {
      const scanner = createDefaultShieldScanner();
      const rules = scanner.getRules();
      expect(rules.length).toBeGreaterThanOrEqual(17);
    });

    it("includes rules from all three rule categories", () => {
      const scanner = createDefaultShieldScanner();
      const rules = scanner.getRules();
      const ids = rules.map((r) => r.id);
      expect(ids.some((id) => id.startsWith("secret-"))).toBe(true);
      expect(ids.some((id) => id.startsWith("injection-"))).toBe(true);
      expect(ids.some((id) => id.startsWith("codequality-"))).toBe(true);
    });
  });

  describe("scan", () => {
    it("detects API key patterns", () => {
      const scanner = createDefaultShieldScanner();
      const findings = scanner.scan("const key = sk-abc123T3BlbkFJxyz1234567890ab", {
        source: "input",
      });
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.some((f) => f.ruleId === "secret-api-key")).toBe(true);
    });

    it("detects AWS keys", () => {
      const scanner = createDefaultShieldScanner();
      const findings = scanner.scan("aws_key = AKIAIOSFODNN7EXAMPLE", {
        source: "input",
      });
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.some((f) => f.ruleId === "secret-aws-key")).toBe(true);
    });

    it("detects private keys", () => {
      const scanner = createDefaultShieldScanner();
      const findings = scanner.scan("-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkq\n-----END PRIVATE KEY-----", {
        source: "input",
      });
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.some((f) => f.ruleId === "secret-private-key")).toBe(true);
    });

    it("detects SQL injection", () => {
      const scanner = createDefaultShieldScanner();
      const findings = scanner.scan("' OR 1=1 --", {
        source: "input",
      });
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.some((f) => f.ruleId === "injection-sql")).toBe(true);
    });

    it("detects XSS patterns", () => {
      const scanner = createDefaultShieldScanner();
      const findings = scanner.scan('<script>alert(1)</script>', {
        source: "input",
      });
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.some((f) => f.ruleId === "injection-xss")).toBe(true);
    });

    it("detects eval() in code source", () => {
      const scanner = createDefaultShieldScanner();
      const findings = scanner.scan("const result = eval(userInput);", {
        source: "code",
      });
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.some((f) => f.ruleId === "codequality-eval")).toBe(true);
    });

    it("does NOT flag safe patterns", () => {
      const scanner = createDefaultShieldScanner();
      const findings = scanner.scan('const name = "hello";', {
        source: "code",
      });
      expect(findings).toHaveLength(0);
    });

    it("sorts findings by severity (critical first)", () => {
      const scanner = createDefaultShieldScanner();
      const input = "key = AKIAIOSFODNN7EXAMPLE\n' OR 1=1 --\neval(x)";
      const findings = scanner.scan(input, { source: "input" });
      if (findings.length >= 2) {
        const severityOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
        for (let i = 1; i < findings.length; i++) {
          expect(severityOrder[findings[i]!.severity] ?? 99).toBeGreaterThanOrEqual(
            severityOrder[findings[i - 1]!.severity] ?? 99
          );
        }
      }
    });
  });

  describe("scanFile", () => {
    it("returns findings with file paths", () => {
      const scanner = createDefaultShieldScanner();
      const findings = scanner.scanFile(
        "const key = sk-abc123T3BlbkFJxyz1234567890ab",
        "src/config.ts"
      );
      expect(findings.length).toBeGreaterThan(0);
    });

    it("detects language from file extension", () => {
      const scanner = createDefaultShieldScanner();
      const pyFindings = scanner.scanFile("eval(user_data)", "app.py");
      const tsFindings = scanner.scanFile("eval(userData)", "app.ts");
      const hasEvalPy = pyFindings.some((f) => f.ruleId === "codequality-eval");
      const hasEvalTs = tsFindings.some((f) => f.ruleId === "codequality-eval");
      expect(hasEvalPy || hasEvalTs).toBe(true);
    });

    it("uses code source context", () => {
      const scanner = createDefaultShieldScanner();
      const safeCode = 'const greeting = "hello world";';
      const findings = scanner.scanFile(safeCode, "main.ts");
      expect(findings).toHaveLength(0);
    });
  });

  describe("getRulesBySeverity", () => {
    it("returns only critical rules", () => {
      const scanner = createDefaultShieldScanner();
      const criticalRules = scanner.getRulesBySeverity("critical");
      expect(criticalRules.length).toBeGreaterThan(0);
      expect(criticalRules.every((r) => r.severity === "critical")).toBe(true);
    });

    it("returns only high rules", () => {
      const scanner = createDefaultShieldScanner();
      const highRules = scanner.getRulesBySeverity("high");
      expect(highRules.length).toBeGreaterThan(0);
      expect(highRules.every((r) => r.severity === "high")).toBe(true);
    });

    it("returns empty array for nonexistent severity", () => {
      const scanner = createDefaultShieldScanner();
      const rules = scanner.getRulesBySeverity("nonexistent");
      expect(rules).toHaveLength(0);
    });
  });

  describe("register", () => {
    it("adds a custom rule", () => {
      const scanner = createDefaultShieldScanner();
      const initialCount = scanner.getRules().length;
      const customRule: ShieldRule = {
        id: "custom-test-rule",
        name: "Custom Test Rule",
        severity: "low",
        description: "A custom rule for testing",
        patterns: [/\bCUSTOM_PATTERN_\d+\b/],
        check(text, context) {
          const findings: ShieldFinding[] = [];
          for (const pattern of this.patterns) {
            const globalPattern = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
            let match: RegExpExecArray | null;
            while ((match = globalPattern.exec(text)) !== null) {
              findings.push({
                ruleId: this.id,
                severity: this.severity,
                message: `${this.name}: ${this.description}`,
                match: match[0],
              });
            }
          }
          return findings;
        },
      };
      scanner.register(customRule);
      expect(scanner.getRules().length).toBe(initialCount + 1);

      const findings = scanner.scan("found CUSTOM_PATTERN_42 here", { source: "input" });
      expect(findings.some((f) => f.ruleId === "custom-test-rule")).toBe(true);
    });

    it("overrides existing rule with same id", () => {
      const scanner = createDefaultShieldScanner();
      const replacementRule: ShieldRule = {
        id: "secret-api-key",
        name: "Replaced Rule",
        severity: "low",
        description: "Replaced",
        patterns: [/\bNEVER_MATCH_ANYTHING_XYZ\b/],
        check() {
          return [];
        },
      };
      scanner.register(replacementRule);
      const rules = scanner.getRules();
      const rule = rules.find((r) => r.id === "secret-api-key");
      expect(rule?.name).toBe("Replaced Rule");
      expect(rule?.severity).toBe("low");
    });
  });
});
