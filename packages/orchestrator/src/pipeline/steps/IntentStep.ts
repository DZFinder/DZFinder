import { PipelineStep } from "../Step.ts";
import type { StepName, StepContext, StepOutcome, Finding } from "../types.ts";

export class IntentStep extends PipelineStep {
  name(): StepName {
    return "intent";
  }

  async execute(ctx: StepContext): Promise<StepOutcome> {
    ctx.log("Extracting user intent from conversation history");

    const intentSummary = ctx.userIntent || await this.extractIntent(ctx);

    const findings: Finding[] = [];
    if (!intentSummary || intentSummary.trim().length === 0) {
      findings.push({
        id: `finding-${crypto.randomUUID().slice(0, 8)}`,
        severity: "warning",
        description: "Could not extract a clear intent from conversation history. Review step will proceed without intent context.",
        action: "no-op",
        source: "agent",
      });
    }

    return {
      needsApproval: false,
      autoFixable: false,
      findings,
      exitCode: 0,
      skipped: false,
      skipRemaining: false,
      fixSummary: intentSummary,
    };
  }

  private async extractIntent(ctx: StepContext): Promise<string> {
    const prompt = `Analyze the following conversation and extract a concise intent summary.

Focus on:
1. What the user asked for
2. What decisions were made during the conversation
3. What tradeoffs were accepted

Respond with a single paragraph (max 200 words) summarizing the user's intent.

Conversation context: ${ctx.userIntent || "No prior conversation available. Branch: " + ctx.branch}

Current branch: ${ctx.branch}
Base branch: ${ctx.baseBranch}`;

    let response = "";
    try {
      for await (const token of ctx.provider.generate({
        messages: [{ role: "user", content: prompt, id: "1", timestamp: Date.now() }],
        config: { temperature: 0, max_new_tokens: 300, do_sample: false, top_p: 1.0, top_k: 50, repetition_penalty: 1.1 },
      })) {
        if (token.text) response += token.text;
      }
    } catch {
      return ctx.userIntent || `Changes on branch ${ctx.branch}`;
    }

    return response.trim() || ctx.userIntent || `Changes on branch ${ctx.branch}`;
  }
}
