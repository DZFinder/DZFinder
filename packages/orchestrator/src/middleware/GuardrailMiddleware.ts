import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import { createDefaultShieldScanner, type ShieldScanner, type ShieldFinding } from "../security/index.ts";
import { PromptDefenseEvaluator } from "../governance/prompt-defense/PromptDefenseEvaluator.ts";

export class GuardrailMiddleware extends AgentMiddleware {
  readonly name = "guardrail";
  private scanner: ShieldScanner;
  private defenseEvaluator: PromptDefenseEvaluator | null;

  constructor(scanner?: ShieldScanner, defenseEvaluator?: PromptDefenseEvaluator) {
    super();
    this.scanner = scanner ?? createDefaultShieldScanner();
    this.defenseEvaluator = defenseEvaluator ?? null;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    await next();

    if (!ctx.collectedOutput) return;

    let findings: ShieldFinding[];
    try {
      findings = this.scanner.scan(ctx.collectedOutput, {
        source: "output",
      });
    } catch {
      ctx.collectedOutput +=
        "\n\n--- Content Safety Error: Output blocked due to scan failure ---";
      ctx.metadata.guardrailError = true;
      return;
    }

    if (ctx.metadata.promptDefenseEnabled && this.defenseEvaluator) {
      const evaluation = this.defenseEvaluator.evaluate(ctx.collectedOutput);
      if (evaluation.grade === "F" || evaluation.grade === "D") {
        findings.push({
          ruleId: "prompt-defense",
          severity: "critical",
          message: `Prompt defense grade: ${evaluation.grade} (${evaluation.failedTests} failed tests)`,
          match: `Grade ${evaluation.grade}`,
        });
      }
    }

    const critical = findings.filter((f) => f.severity === "critical" || f.severity === "high");
    if (critical.length > 0) {
      ctx.metadata.guardrailFindings = critical;
      const messages = critical
        .map((f: ShieldFinding) => `[${f.severity}] ${f.message}`)
        .join("; ");
      ctx.collectedOutput += `\n\n--- Content Safety Warning ---\n${messages}`;
    }
  }
}
