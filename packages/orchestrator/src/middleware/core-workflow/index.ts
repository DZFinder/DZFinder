import type { MiddlewareContext, NextFn } from "../AgentMiddleware.ts";
import { PipelineState } from "../PipelineState.ts";
import { CoreWorkflowMiddleware } from "../CoreWorkflowMiddleware.ts";
import { ActivationMiddleware } from "./ActivationMiddleware.ts";
import { RationaleMiddleware } from "./RationaleMiddleware.ts";
import { IntentDiscoveryMiddleware } from "./IntentDiscoveryMiddleware.ts";
import { ReferenceEngineMiddleware } from "./ReferenceEngineMiddleware.ts";
import { CompletionGateMiddleware } from "./CompletionGateMiddleware.ts";
import { AgentMiddleware } from "../AgentMiddleware.ts";

export { ActivationMiddleware } from "./ActivationMiddleware.ts";
export { RationaleMiddleware } from "./RationaleMiddleware.ts";
export { IntentDiscoveryMiddleware } from "./IntentDiscoveryMiddleware.ts";
export { ReferenceEngineMiddleware } from "./ReferenceEngineMiddleware.ts";
export { CompletionGateMiddleware } from "./CompletionGateMiddleware.ts";
export { CoreWorkflowMiddleware } from "../CoreWorkflowMiddleware.ts";
export type { BeforeAgentResult, AfterAgentResult, ModifyRequestResult, HookName, CoreWorkflowContext } from "../CoreWorkflowMiddleware.ts";
export { PipelineState } from "../PipelineState.ts";
export type { TaskComplexity, PipelinePhase, RationaleResult, ValidatedPlan, PipelinePlanStep, ReferenceResult } from "../PipelineState.ts";

const CORE_WORKFLOW_ORDER = [
  "core-activation",
  "core-rationale",
  "core-intent-discovery",
  "core-reference-engine",
  "core-completion-gate",
] as const;

const NON_REMOVABLE_MIDDLEWARE = new Set([
  "governance",
  "killSwitch",
  "toolErrorHandling",
  "loopDetection",
]);

export interface CoreWorkflowConfig {
  enabled?: boolean;
  skipRationale?: boolean;
  skipIntentDiscovery?: boolean;
  skipReferenceEngine?: boolean;
  skipCompletionGate?: boolean;
}

export class CoreWorkflowRunner extends AgentMiddleware {
  readonly name = "core-workflow";

  private beforeMiddlewares: CoreWorkflowMiddleware[] = [];
  private afterMiddlewares: CoreWorkflowMiddleware[] = [];

  constructor(private config: CoreWorkflowConfig = {}) {
    super();
    this.buildMiddlewareStack();
  }

  private buildMiddlewareStack(): void {
    const activation = new ActivationMiddleware();
    const rationale = new RationaleMiddleware();
    const intentDiscovery = new IntentDiscoveryMiddleware();
    const referenceEngine = new ReferenceEngineMiddleware();
    const completionGate = new CompletionGateMiddleware();

    const allMiddlewares: CoreWorkflowMiddleware[] = [activation, rationale, intentDiscovery, referenceEngine, completionGate];

    const enabledMiddlewares = allMiddlewares.filter((mw) => {
      if (this.config.skipRationale && mw.phaseName === "rationale") return false;
      if (this.config.skipIntentDiscovery && mw.phaseName === "intent-discovery") return false;
      if (this.config.skipReferenceEngine && mw.phaseName === "reference-engine") return false;
      if (this.config.skipCompletionGate && mw.phaseName === "completion-gate") return false;
      return true;
    });

    this.beforeMiddlewares = enabledMiddlewares.filter((mw) => mw.hook === "before_agent");
    this.afterMiddlewares = enabledMiddlewares.filter((mw) => mw.hook === "after_agent");

    const beforeNames = this.beforeMiddlewares.map((m) => m.phaseName);
    const afterNames = this.afterMiddlewares.map((m) => m.phaseName);
    const expectedBefore = ["activation", "rationale", "intent-discovery", "reference-engine"];
    for (const expected of expectedBefore) {
      if (!beforeNames.includes(expected) && !this.isSkipped(expected)) continue;
    }
  }

  private isSkipped(phase: string): boolean {
    switch (phase) {
      case "rationale": return this.config.skipRationale ?? false;
      case "intent-discovery": return this.config.skipIntentDiscovery ?? false;
      case "reference-engine": return this.config.skipReferenceEngine ?? false;
      case "completion-gate": return this.config.skipCompletionGate ?? false;
      default: return false;
    }
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    if (!ctx.metadata.pipelineState) {
      ctx.metadata.pipelineState = new PipelineState();
    }
    const state = ctx.metadata.pipelineState as PipelineState;

    for (const mw of this.beforeMiddlewares) {
      if (ctx.request.signal?.aborted) break;
      await mw.handle(ctx, async () => {});
    }

    if (ctx.metadata.coreWorkflowBlocked) {
      ctx.collectedOutput = "";
    }

    await next();

    if (ctx.collectedOutput && ctx.collectedOutput.trim().length > 0) {
      for (const mw of this.afterMiddlewares) {
        if (ctx.request.signal?.aborted) break;
        await mw.handle(ctx, async () => {});
      }
    }

    ctx.metadata.pipelineStateJSON = state.toJSON();
  }

  getMiddlewareNames(): string[] {
    return [
      ...this.beforeMiddlewares.map((m) => m.name),
      ...this.afterMiddlewares.map((m) => m.name),
    ];
  }

  getBeforeMiddlewareNames(): string[] {
    return this.beforeMiddlewares.map((m) => m.name);
  }

  getAfterMiddlewareNames(): string[] {
    return this.afterMiddlewares.map((m) => m.name);
  }
}

export function validateNonRemovableMiddleware(enabledFeatures: Record<string, boolean>): string[] {
  const missing: string[] = [];
  for (const name of NON_REMOVABLE_MIDDLEWARE) {
    if (enabledFeatures[name] === false) {
      missing.push(name);
    }
  }
  return missing;
}

export function createCoreWorkflowMiddlewares(config?: CoreWorkflowConfig): CoreWorkflowRunner {
  return new CoreWorkflowRunner(config);
}
