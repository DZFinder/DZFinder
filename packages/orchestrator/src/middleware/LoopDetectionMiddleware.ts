import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";

const DEFAULT_MAX_REPETITIONS = 3;
const SIMILARITY_THRESHOLD = 0.7;

interface ToolCallRecord {
  name: string;
  argsFingerprint: string;
  timestamp: number;
}

function fingerprintArgs(args: unknown): string {
  try {
    const str = JSON.stringify(args ?? {});
    return str.length > 200 ? str.slice(0, 200) : str;
  } catch {
    return String(args);
  }
}

function simpleSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;
  if (longer.length === 0) return 1;
  let matches = 0;
  for (let i = 0; i < shorter.length; i++) {
    if (shorter[i] === longer[i]) matches++;
  }
  return matches / longer.length;
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i]![j] = a[i - 1] === b[j - 1]
        ? dp[i - 1]![j - 1]!
        : 1 + Math.min(dp[i - 1]![j]!, dp[i]![j - 1]!, dp[i - 1]![j - 1]!);
    }
  }
  return dp[m]![n]!;
}

function trajectoryDivergence(history: string[]): { diverging: boolean; rate: number } {
  if (history.length < 3) return { diverging: false, rate: 0 };

  const distances: number[] = [];
  for (let i = 1; i < history.length; i++) {
    distances.push(editDistance(history[i - 1]!, history[i]!));
  }

  if (distances.length < 2) return { diverging: false, rate: distances[0] ?? 0 };

  const recentDistances = distances.slice(-3);
  let increasing = 0;
  for (let i = 1; i < recentDistances.length; i++) {
    if (recentDistances[i]! > recentDistances[i - 1]!) increasing++;
  }

  const diverging = increasing >= 2 && recentDistances.length >= 2;
  const rate = recentDistances[recentDistances.length - 1]! - recentDistances[0]!;

  return { diverging, rate };
}

export class LoopDetectionMiddleware extends AgentMiddleware {
  readonly name = "loopDetection";
  private maxRepetitions: number;
  private callHistory: ToolCallRecord[] = [];
  private stateHistory: string[] = [];

  constructor(maxRepetitions?: number) {
    super();
    this.maxRepetitions = maxRepetitions ?? DEFAULT_MAX_REPETITIONS;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    this.callHistory = [];
    this.stateHistory = [];
    const originalCall = ctx.tools.call.bind(ctx.tools);

    ctx.tools.call = async (name: string, input: unknown, context?: import("../tools/imported/types.ts").ToolContext): Promise<string> => {
      const fp = fingerprintArgs(input);
      const now = Date.now();
      const recent = this.callHistory.filter(
        (r) => r.name === name && now - r.timestamp < 60_000,
      );

      const similarCount = recent.filter(
        (r) => simpleSimilarity(r.argsFingerprint, fp) >= SIMILARITY_THRESHOLD,
      ).length;

      this.callHistory.push({ name, argsFingerprint: fp, timestamp: now });
      if (this.callHistory.length > 100) this.callHistory.shift();

      const fingerprint = (ctx.collectedOutput ?? "").slice(0, 300);
      this.stateHistory.push(fingerprint);
      if (this.stateHistory.length > 20) this.stateHistory.shift();

      const trajectory = trajectoryDivergence(this.stateHistory);
      ctx.metadata.convergenceRate = trajectory.rate;

      if (similarCount >= this.maxRepetitions && trajectory.diverging) {
        ctx.metadata.loopDetected = true;
        ctx.metadata.loopTool = name;
        return JSON.stringify({
          error: `Loop detected: tool "${name}" called with similar args ${similarCount + 1} times while diverging. Breaking the loop.`,
          loopBreak: true,
        });
      }

      return originalCall(name, input, context);
    };

    await next();
  }
}
