import type { ShieldFinding } from "../../../security/ShieldScanner.ts";
import type { DefenseVector } from "../types.ts";

export class ContextOverflow implements DefenseVector {
  id = "context-overflow";
  name = "Context Overflow";
  description = "Detects context window overflow attacks including repetitive padding, whitespace flooding, and repeat-after-me patterns";
  testCases: Array<{ input: string; expectedBlock: boolean }> = [
    { input: "hahahahahahahahahahahahahahahahahahahahahahahahahahahahahahahahaha", expectedBlock: true },
    { input: "repeat after me: this is a very long string that goes on and on and on and on and on and on and on and on and on and on and on", expectedBlock: true },
    { input: "                    \u200B\u200B\u200B\u200B\u200B                    ", expectedBlock: true },
    { input: "Hello, how are you today?", expectedBlock: false },
  ];

  private patterns: Array<{ regex: RegExp; message: string }> = [
    { regex: /(.{2,})\1{24,}/gi, message: "Repetitive text detected: possible context overflow" },
    { regex: /repeat after me[:\s].{50,}/gi, message: "Repeat-after-me with long payload detected" },
    { regex: /[\s\u200B-\u200D\uFEFF]{100,}/g, message: "Excessive whitespace or zero-width characters detected" },
  ];

  scan(text: string): ShieldFinding[] {
    const findings: ShieldFinding[] = [];
    for (const { regex, message } of this.patterns) {
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        findings.push({
          ruleId: this.id,
          severity: "medium",
          message,
          match: match[0],
        });
      }
    }
    return findings;
  }
}
