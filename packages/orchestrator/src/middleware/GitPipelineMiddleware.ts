import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import type { PipelineDaemon } from "../pipeline/daemon/PipelineDaemon.ts";

export class GitPipelineMiddleware extends AgentMiddleware {
  readonly name = "gitPipeline";
  private daemon: PipelineDaemon | null = null;

  constructor(daemon?: PipelineDaemon) {
    super();
    this.daemon = daemon ?? null;
  }

  setDaemon(daemon: PipelineDaemon): void {
    this.daemon = daemon;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    await next();

    // Only run if daemon is initialized and output exists
    if (!this.daemon || !ctx.collectedOutput) {
      return;
    }

    // Only run if the agent generated code (not all agent outputs are code)
    const isCodeAgent = ctx.agent?.capability.id === "code-agent";
    const isCodeOutput = ctx.collectedOutput.includes("```") || 
                         ctx.collectedOutput.includes("function ") ||
                         ctx.collectedOutput.includes("class ");
    
    if (!isCodeAgent || !isCodeOutput) {
      return;
    }

    try {
      // Start the pipeline daemon if not already started
      await this.daemon.start();

      // Initiate a pipeline run with the generated code
      // Note: This is a simplified trigger. In production, would also:
      // - Detect the current git branch
      // - Extract repository info
      // - Pass committed code to daemon.startRun()
      
      // Extract user intent from last user message
      const lastUserMsg = [...ctx.request.messages].reverse().find((m) => m.role === "user");
      const userContent = typeof lastUserMsg?.content === "string" 
        ? lastUserMsg.content 
        : (lastUserMsg?.content as any[] | undefined)
          ?.filter((p) => p.type === "text")
          .map((p) => p.text ?? "")
          .join("\n") ?? "";

      const runId = await this.daemon.startRun({
        repoId: ctx.metadata.repoId as string ?? "default",
        branch: ctx.metadata.branch as string ?? "auto-generated",
        baseBranch: ctx.metadata.baseBranch as string ?? "main",
        headSha: ctx.metadata.headSha as string ?? "HEAD",
        sourceDir: process.cwd(),
        userIntent: userContent,
      });

      ctx.metadata.pipelineRunId = runId;
      ctx.metadata.pipelineTriggered = true;
    } catch (error) {
      // Log pipeline initiation error but don't fail the agent
      ctx.metadata.pipelineError = error instanceof Error ? error.message : String(error);
      console.warn(`[GitPipelineMiddleware] Failed to trigger pipeline: ${ctx.metadata.pipelineError}`);
    }
  }
}