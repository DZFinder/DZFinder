import fs from "fs/promises";
import path from "path";
import type { ChatMessage } from "@agentix/inference";
import { estimateTokens } from "./TokenBudgetManager.ts";
import type { SummarizationState } from "./SummarizationState.ts";

export interface LargeResultEvictionConfig {
  toolResultTokenThreshold: number;
  humanMessageTokenThreshold: number;
  previewChars: number;
  baseDir: string;
}

const DEFAULT_CONFIG: LargeResultEvictionConfig = {
  toolResultTokenThreshold: 20_000,
  humanMessageTokenThreshold: 50_000,
  previewChars: 500,
  baseDir: path.join(process.cwd(), ".agentix"),
};

export class LargeResultEviction {
  private config: LargeResultEvictionConfig;

  constructor(config?: Partial<LargeResultEvictionConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async evictToolResults(
    messages: ChatMessage[],
    summarizationState: SummarizationState,
  ): Promise<ChatMessage[]> {
    const result: ChatMessage[] = [];

    for (const msg of messages) {
      if (msg.role !== "tool") {
        result.push(msg);
        continue;
      }

      const tokenCount = estimateTokens(
        typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content),
      );

      if (tokenCount <= this.config.toolResultTokenThreshold) {
        result.push(msg);
        continue;
      }

      const toolCallId = msg.tool_call_id ?? msg.id ?? `tool-${Date.now()}`;
      const offloadPath = await this.writeToolResultFile(toolCallId, typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content));

      summarizationState.recordOffload({
        messageId: msg.id,
        originalRole: "tool",
        originalContent: typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content),
        path: offloadPath,
        reason: "tool-result-eviction",
      });

      const content = typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content);
      const preview = content.slice(0, this.config.previewChars);
      const truncatedMsg: ChatMessage = {
        ...msg,
        content: `${preview}\n\n... [Tool result evicted. ${tokenCount} tokens offloaded to: ${offloadPath}. Use read_file to retrieve the full result.]`,
      };
      result.push(truncatedMsg);
    }

    return result;
  }

  async evictHumanMessages(
    messages: ChatMessage[],
    summarizationState: SummarizationState,
    threadId: string,
  ): Promise<ChatMessage[]> {
    const result: ChatMessage[] = [];

    for (const msg of messages) {
      if (msg.role !== "user") {
        result.push(msg);
        continue;
      }

      const tokenCount = estimateTokens(
        typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content),
      );

      if (tokenCount <= this.config.humanMessageTokenThreshold) {
        result.push(msg);
        continue;
      }

      const offloadPath = await this.writeHumanMessageFile(threadId, msg.id, typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content));

      summarizationState.recordOffload({
        messageId: msg.id,
        originalRole: "user",
        originalContent: typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content),
        path: offloadPath,
        reason: "human-message-eviction",
      });

      let mediaBlocks = "";
      if (msg.image) {
        mediaBlocks += `\n[image: attached]`;
      }
      if (msg.audioBlob) {
        mediaBlocks += `\n[audio: attached]`;
      }
      if (msg.documentText) {
        mediaBlocks += `\n[document: ${msg.documentText.slice(0, 100)}...]`;
      }

      const contentStr = typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content);
      const preview = contentStr.slice(0, this.config.previewChars);
      const truncatedMsg: ChatMessage = {
        ...msg,
        content: `${preview}\n\n... [Message evicted. ${tokenCount} tokens offloaded to: ${offloadPath}. Media preserved in-context.${mediaBlocks}]`,
      };
      result.push(truncatedMsg);
    }

    return result;
  }

  private async writeToolResultFile(toolCallId: string, content: string): Promise<string> {
    const dir = path.join(this.config.baseDir, "large_tool_results");
    await fs.mkdir(dir, { recursive: true });

    const sanitizedId = toolCallId.replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = path.join(dir, `${sanitizedId}.md`);
    const header = `# Tool Result: ${toolCallId}\n# Offloaded at: ${new Date().toISOString()}\n# Token estimate: ${estimateTokens(content)}\n\n`;
    await fs.writeFile(filePath, header + content, "utf-8");

    return filePath;
  }

  private async writeHumanMessageFile(threadId: string, messageId: string, content: string): Promise<string> {
    const dir = path.join(this.config.baseDir, "conversation_history");
    await fs.mkdir(dir, { recursive: true });

    const sanitizedThreadId = threadId.replace(/[^a-zA-Z0-9_-]/g, "_");
    const sanitizedMsgId = (messageId ?? `msg-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = path.join(dir, `${sanitizedThreadId}-msg-${sanitizedMsgId}.md`);
    const header = `# Human Message: ${messageId}\n# Thread: ${threadId}\n# Offloaded at: ${new Date().toISOString()}\n# Token estimate: ${estimateTokens(content)}\n\n`;
    await fs.writeFile(filePath, header + content, "utf-8");

    return filePath;
  }

  async readEvictedContent(filePath: string): Promise<string | null> {
    try {
      const resolved = path.resolve(filePath);
      if (!resolved.startsWith(path.resolve(this.config.baseDir))) {
        return null;
      }
      return await fs.readFile(resolved, "utf-8");
    } catch {
      return null;
    }
  }
}
