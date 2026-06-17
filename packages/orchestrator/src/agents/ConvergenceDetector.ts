import type { InferenceProvider, GenerationConfig } from "@agentix/inference";

export interface ConvergenceResult {
  converged: boolean;
  deltaScore: number;
  textualSimilarity: number;
  semanticScore: number;
}

const CONVERGENCE_GENERATION_CONFIG: GenerationConfig = {
  max_new_tokens: 16,
  temperature: 0.0,
  top_p: 1.0,
  top_k: 1,
  repetition_penalty: 1.0,
  do_sample: false,
};

function extractWordBigrams(text: string): Set<string> {
  const words = text.toLowerCase().split(/\s+/).filter((w) => w.length > 0);
  const bigrams = new Set<string>();
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.add(`${words[i]!} ${words[i + 1]!}`);
  }
  return bigrams;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 1 : intersection / union;
}

export class ConvergenceDetector {
  private provider: InferenceProvider | null;
  private textualThreshold: number;
  private semanticThreshold: number;

  constructor(options?: {
    provider?: InferenceProvider;
    textualThreshold?: number;
    semanticThreshold?: number;
  }) {
    this.provider = options?.provider ?? null;
    this.textualThreshold = options?.textualThreshold ?? 0.92;
    this.semanticThreshold = options?.semanticThreshold ?? 2;
  }

  async hasConverged(
    prevOutput: string,
    currentOutput: string,
  ): Promise<ConvergenceResult> {
    const prevBigrams = extractWordBigrams(prevOutput);
    const currBigrams = extractWordBigrams(currentOutput);
    const textualSimilarity = jaccardSimilarity(prevBigrams, currBigrams);

    let semanticScore = 10;
    if (this.provider) {
      semanticScore = await this.computeSemanticScore(prevOutput, currentOutput);
    }

    const converged =
      textualSimilarity > this.textualThreshold &&
      semanticScore <= this.semanticThreshold;

    const deltaScore = (1 - textualSimilarity) * 10 + semanticScore;

    return {
      converged,
      deltaScore,
      textualSimilarity,
      semanticScore,
    };
  }

  private async computeSemanticScore(
    prevOutput: string,
    currentOutput: string,
  ): Promise<number> {
    const truncatedPrev = prevOutput.length > 1000
      ? prevOutput.slice(0, 1000) + "...[truncated]"
      : prevOutput;
    const truncatedCurr = currentOutput.length > 1000
      ? currentOutput.slice(0, 1000) + "...[truncated]"
      : currentOutput;

    const prompt = `Rate how much IMPROVEMENT the second version has over the first on a scale 0-10. Output ONLY a number.

VERSION 1:
${truncatedPrev}

VERSION 2:
${truncatedCurr}

IMPROVEMENT SCORE (0-10):`;

    try {
      let response = "";
      for await (const token of this.provider!.generate({
        messages: [
          {
            id: crypto.randomUUID(),
            role: "user",
            content: prompt,
            timestamp: Date.now(),
          },
        ],
        config: CONVERGENCE_GENERATION_CONFIG,
      })) {
        if (token.text) response += token.text;
      }

      const match = response.trim().match(/(\d+(?:\.\d+)?)/);
      if (match) {
        const score = parseFloat(match[1]!);
        return Math.max(0, Math.min(10, score));
      }
    } catch {}

    return 5;
  }
}
