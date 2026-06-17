import type { StepName, StepContext, StepOutcome } from "./types.ts";

export abstract class PipelineStep {
  abstract name(): StepName;

  abstract execute(ctx: StepContext): Promise<StepOutcome>;
}
