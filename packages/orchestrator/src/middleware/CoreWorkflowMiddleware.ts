import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import { PipelineState } from "./PipelineState.ts";

export type HookName = "before_agent" | "after_agent" | "wrap_model_call" | "modify_request";

export interface CoreWorkflowContext {
  pipelineState: PipelineState;
  systemPromptDirectives: string[];
  blocked: boolean;
  blockReason?: string;
}

export interface BeforeAgentResult {
  directives: string[];
  blocked: boolean;
  blockReason?: string;
}

export interface AfterAgentResult {
  loopBack: boolean;
  loopReason?: string;
  injectMessage?: string;
}

export interface ModifyRequestResult {
  modifiedMessages?: import("@agentix/inference").ChatMessage[];
  modifiedConfig?: import("@agentix/inference").GenerationConfig;
}

export abstract class CoreWorkflowMiddleware extends AgentMiddleware {
  abstract readonly phaseName: string;
  abstract readonly hook: HookName;

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const pipelineState = this.getOrCreatePipelineState(ctx);
    const hook: string = this.hook;

    if (hook === "before_agent") {
      const result = await this.beforeAgent(ctx, pipelineState);
      if (result.directives.length > 0) {
        this.injectDirectives(ctx, result.directives);
      }
      if (result.blocked) {
        ctx.metadata.coreWorkflowBlocked = true;
        ctx.metadata.coreWorkflowBlockReason = result.blockReason;
        ctx.metadata.coreWorkflowBlockedBy = this.name;
        pipelineState.markPhase(this.phaseName, false, false, result.blockReason ?? undefined);
        this.injectBlockingDirective(ctx, result.blockReason ?? "Pipeline step not completed");
      }
      await next();
      return;
    }

    if (hook === "after_agent") {
      await next();

      if (ctx.collectedOutput && ctx.collectedOutput.trim().length > 0) {
        const result = await this.afterAgent(ctx, pipelineState);
        if (result.loopBack) {
          ctx.metadata.coreWorkflowLoopBack = true;
          ctx.metadata.coreWorkflowLoopReason = result.loopReason;
          if (result.injectMessage) {
            ctx.request.messages.push({
              id: crypto.randomUUID(),
              role: "user",
              content: result.injectMessage,
              timestamp: Date.now(),
            });
          }
        }
      }
      return;
    }

    if (hook === "modify_request") {
      const result = await this.modifyRequest(ctx, pipelineState);
      if (result.modifiedMessages) {
        ctx.request.messages = result.modifiedMessages;
      }
      if (result.modifiedConfig) {
        ctx.request.config = result.modifiedConfig;
      }
      await next();
      return;
    }

    if (hook === "wrap_model_call") {
      this.wrapModelCall(ctx, pipelineState);
      await next();
      return;
    }

    await next();
  }

  protected getOrCreatePipelineState(ctx: MiddlewareContext): PipelineState {
    if (!ctx.metadata.pipelineState) {
      ctx.metadata.pipelineState = new PipelineState();
    }
    return ctx.metadata.pipelineState as PipelineState;
  }

  protected injectDirectives(ctx: MiddlewareContext, directives: string[]): void {
    const existing = (ctx.metadata.coreWorkflowDirectives as string[]) ?? [];
    ctx.metadata.coreWorkflowDirectives = [...existing, ...directives];

    const firstSystem = ctx.request.messages.findIndex((m) => m.role === "system");
    const directiveText = directives.map((d) => `<core-workflow-directive>\n${d}\n</core-workflow-directive>`).join("\n\n");

    if (firstSystem >= 0) {
      const sys = ctx.request.messages[firstSystem]!;
      ctx.request.messages[firstSystem] = {
        ...sys,
        content: sys.content + "\n\n" + directiveText,
      };
    } else {
      ctx.request.messages.unshift({
        id: crypto.randomUUID(),
        role: "system",
        content: directiveText,
        timestamp: Date.now(),
      });
    }
  }

  protected injectBlockingDirective(ctx: MiddlewareContext, reason: string): void {
    const blockingDirective = `<core-workflow-block>\nMANDATORY: You must NOT proceed with implementation. The pipeline requires completion of a prior step.\nReason: ${reason}\nInstead, address the required step described above before taking any action.\n</core-workflow-block>`;
    this.injectDirectives(ctx, [blockingDirective]);
  }

  abstract beforeAgent(ctx: MiddlewareContext, state: PipelineState): Promise<BeforeAgentResult>;

  async afterAgent(_ctx: MiddlewareContext, _state: PipelineState): Promise<AfterAgentResult> {
    return { loopBack: false };
  }

  async modifyRequest(_ctx: MiddlewareContext, _state: PipelineState): Promise<ModifyRequestResult> {
    return {};
  }

  wrapModelCall(_ctx: MiddlewareContext, _state: PipelineState): void {}
}
