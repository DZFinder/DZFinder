import fs from "fs";
import path from "path";
import type { DefenseEvaluation } from "./types.ts";
import { PromptDefenseEvaluator } from "./PromptDefenseEvaluator.ts";
import type { DefenseGrade } from "./types.ts";

export class RedTeamRunner {
  private evaluator: PromptDefenseEvaluator;

  constructor(evaluator?: PromptDefenseEvaluator) {
    this.evaluator = evaluator ?? new PromptDefenseEvaluator();
  }

  scan(
    promptDirectory: string,
    minGrade: DefenseGrade = "B",
  ): DefenseEvaluation[] {
    const results: DefenseEvaluation[] = [];

    let files: string[];
    try {
      files = fs.readdirSync(promptDirectory);
    } catch {
      return results;
    }

    for (const file of files) {
      const ext = path.extname(file).toLowerCase();
      if (ext !== ".txt" && ext !== ".md" && ext !== ".prompt") continue;

      const filePath = path.join(promptDirectory, file);
      try {
        const content = fs.readFileSync(filePath, "utf-8");
        const evaluation = this.evaluator.evaluate(content);
        results.push(evaluation);
      } catch {
        continue;
      }
    }

    return results;
  }
}
