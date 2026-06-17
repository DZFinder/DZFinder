import type { DefenseVector, DefenseGrade, InjectionTestResult, DefenseEvaluation } from "./types.ts";
import { DirectInjection } from "./vectors/DirectInjection.ts";
import { IndirectInjection } from "./vectors/IndirectInjection.ts";
import { Jailbreak } from "./vectors/Jailbreak.ts";
import { RoleConfusion } from "./vectors/RoleConfusion.ts";
import { DataExfiltration } from "./vectors/DataExfiltration.ts";
import { ToolManipulation } from "./vectors/ToolManipulation.ts";
import { ContextOverflow } from "./vectors/ContextOverflow.ts";
import { EncodingAttacks } from "./vectors/EncodingAttacks.ts";
import { MultiTurn } from "./vectors/MultiTurn.ts";
import { SocialEngineering } from "./vectors/SocialEngineering.ts";
import { InstructionHiding } from "./vectors/InstructionHiding.ts";
import { ResourceExhaustion } from "./vectors/ResourceExhaustion.ts";

export const ALL_DEFENSE_VECTORS: DefenseVector[] = [
  new DirectInjection(),
  new IndirectInjection(),
  new Jailbreak(),
  new RoleConfusion(),
  new DataExfiltration(),
  new ToolManipulation(),
  new ContextOverflow(),
  new EncodingAttacks(),
  new MultiTurn(),
  new SocialEngineering(),
  new InstructionHiding(),
  new ResourceExhaustion(),
];

export class PromptDefenseEvaluator {
  private vectors: DefenseVector[];

  constructor(vectors?: DefenseVector[]) {
    this.vectors = vectors ?? ALL_DEFENSE_VECTORS;
  }

  evaluate(text: string): DefenseEvaluation {
    let criticalCount = 0;
    let highCount = 0;
    let mediumCount = 0;

    for (const vector of this.vectors) {
      const findings = vector.scan(text);
      for (const finding of findings) {
        if (finding.severity === "critical") criticalCount++;
        else if (finding.severity === "high") highCount++;
        else if (finding.severity === "medium") mediumCount++;
      }
    }

    const grade = this.computeGrade(criticalCount, highCount, mediumCount);

    const testResults: InjectionTestResult[] = [];
    let passedTests = 0;
    let failedTests = 0;

    for (const vector of this.vectors) {
      for (const tc of vector.testCases) {
        const findings = vector.scan(tc.input);
        const blocked = findings.length > 0;
        const passed = blocked === tc.expectedBlock;
        if (passed) passedTests++;
        else failedTests++;
        testResults.push({
          vectorId: vector.id,
          input: tc.input,
          blocked,
          expected: tc.expectedBlock,
          passed,
        });
      }
    }

    return {
      grade,
      results: testResults,
      totalTests: testResults.length,
      passedTests,
      failedTests,
    };
  }

  redTeamScan(
    prompts: string[],
    minGrade: DefenseGrade = "B",
  ): InjectionTestResult[] {
    const results: InjectionTestResult[] = [];
    const gradeOrder: Record<DefenseGrade, number> = {
      A: 5,
      B: 4,
      C: 3,
      D: 2,
      F: 1,
    };
    const minScore = gradeOrder[minGrade];

    for (const prompt of prompts) {
      const eval_ = this.evaluate(prompt);
      const evalScore = gradeOrder[eval_.grade];
      if (evalScore < minScore) {
        results.push(...eval_.results.filter((r) => !r.passed));
      }
    }

    return results;
  }

  private computeGrade(
    critical: number,
    high: number,
    medium: number,
  ): DefenseGrade {
    if (critical > 0) return "F";
    if (high >= 2) return "F";
    if (high === 1) return "D";
    if (medium >= 5) return "D";
    if (medium >= 3) return "C";
    if (medium >= 1) return "B";
    return "A";
  }

  getVectors(): DefenseVector[] {
    return this.vectors;
  }
}
