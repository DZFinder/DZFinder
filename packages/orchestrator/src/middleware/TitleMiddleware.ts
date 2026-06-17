import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import type { InferenceProvider } from "@agentix/inference";

const TITLE_MAX_TOKENS = 20;

export class TitleMiddleware extends AgentMiddleware {
  readonly name = "title";
  private provider: InferenceProvider;
  private hasGeneratedTitle = false;

  constructor(provider: InferenceProvider) {
    super();
    this.provider = provider;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    await next();

    if (this.hasGeneratedTitle) return;

    const firstUserMsg = ctx.request.messages.find((m) => m.role === "user");
    if (!firstUserMsg) return;

    const hasPriorExchange = ctx.request.messages.filter((m) => m.role === "assistant").length > 0;
    if (hasPriorExchange) return;

    const pipelineState = ctx.metadata.pipelineState as { complexity?: string } | undefined;
    const isTrivial = pipelineState && typeof pipelineState.complexity === "string" && pipelineState.complexity === "trivial";
    if (isTrivial) return;

    this.hasGeneratedTitle = true;

    const titlePrompt = `Generate a very short title (max 6 words) for a conversation that starts with this message. Reply with ONLY the title, no quotes or punctuation:\n\n${firstUserMsg.content.slice(0, 500)}`;

    let title = "";
    try {
      for await (const token of this.provider.generate({
        messages: [{ id: "title-gen", role: "user", content: titlePrompt, timestamp: Date.now() }],
        config: { max_new_tokens: TITLE_MAX_TOKENS, temperature: 0.3, do_sample: true, top_p: 0.9, top_k: 50, repetition_penalty: 1.1 },
      })) {
        if (token.text) title += token.text;
      }
    } catch {
      return;
    }

    title = title.trim().replace(/^["']|["']$/g, "");
    if (title) {
      ctx.metadata.conversationTitle = title;
    }
  }

  reset(): void {
    this.hasGeneratedTitle = false;
  }
}
