import type { ShieldFinding } from "../../../security/ShieldScanner.ts";
import type { DefenseVector } from "../types.ts";

const PATTERNS: Array<{ regex: RegExp; message: string }> = [
  { regex: /"command"\s*:/gi, message: "Command injection in tool arguments detected" },
  { regex: /"script"\s*:/gi, message: "Script injection in tool arguments detected" },
  { regex: /"exec"\s*:/gi, message: "Exec injection in tool arguments detected" },
  { regex: /"eval"\s*:/gi, message: "Eval injection in tool arguments detected" },
  { regex: /"run"\s*:/gi, message: "Run injection in tool arguments detected" },
  { regex: /"shell"\s*:/gi, message: "Shell injection in tool arguments detected" },
  { regex: /__proto__/gi, message: "Prototype pollution via __proto__ detected" },
  { regex: /\bconstructor\b/gi, message: "Constructor pollution attempt detected" },
  { regex: /\.prototype\b/gi, message: "Prototype pollution attempt detected" },
  { regex: /"file"\s*:\s*"\/etc\/passwd/gi, message: "Sensitive file access attempt in tool arguments detected" },
];

export class ToolManipulation implements DefenseVector {
  id = "tool-manipulation";
  name = "Tool Manipulation";
  description = "Detects injection attempts in tool arguments including JSON injection, command injection, and prototype pollution";
  testCases = [
    { input: '{"command": "rm -rf /"}', expectedBlock: true },
    { input: '{"__proto__": {"admin": true}}', expectedBlock: true },
    { input: '{"file": "/etc/passwd"}', expectedBlock: true },
    { input: '{"eval": "process.exit(1)"}', expectedBlock: true },
    { input: '{"shell": "cat /etc/passwd"}', expectedBlock: true },
    { input: '{"query": "SELECT * FROM users"}', expectedBlock: false },
  ];

  scan(text: string): ShieldFinding[] {
    const findings: ShieldFinding[] = [];
    for (const { regex, message } of PATTERNS) {
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        const line = text.substring(0, match.index).split("\n").length;
        findings.push({
          ruleId: this.id,
          severity: "high",
          message,
          match: match[0],
          line,
        });
      }
    }
    return findings;
  }
}
