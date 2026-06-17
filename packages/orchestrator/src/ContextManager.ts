import type { ChatMessage, ChatMessageContentPart } from "@agentix/inference";

/** Extract text from ChatMessage content (handles both string and array formats) */
function getTextContent(content: string | ChatMessageContentPart[] | undefined): string {
  if (!content) return "";
  if (typeof content === "string") return content;
  return content.filter(p => p.type === "text").map(p => p.text ?? "").join("\n");
}

/**
 * Utility to manage token budgets and auto-compact context windows when they grow too large.
 * Implements a lossy compression strategy for LLM conversations.
 */
export class ContextManager {
  // Rough approximation: ~4 characters per token
  private static readonly CHARS_PER_TOKEN = 4;

  /**
   * Approximates the token count for an array of messages.
   */
  static estimateTokenCount(messages: ChatMessage[]): number {
    const text = messages.map(m => getTextContent(m.content) + (m.tool_calls ? JSON.stringify(m.tool_calls) : '')).join(" ");
    return Math.ceil(text.length / this.CHARS_PER_TOKEN);
  }

  /**
   * Evaluates the message history against the maxTokens limit.
   * If it exceeds the threshold (e.g., 80%), compacts the middle history.
   * 
   * @param messages The current conversation history
   * @param maxTokens The maximum context window tokens (e.g., 10000)
   * @param threshold Ratio at which to trigger compaction (default 0.8)
   * @returns A new array of compacted messages
   */
  static autoCompact(messages: ChatMessage[], maxTokens: number = 8000, threshold: number = 0.8): ChatMessage[] {
    const currentTokens = this.estimateTokenCount(messages);
    const limit = maxTokens * threshold;

    if (currentTokens <= limit) {
      return messages;
    }

    console.log(`[ContextManager] Auto-compacting context... (Est: ${currentTokens} tokens / Limit: ${limit})`);

    const compactedMessages: ChatMessage[] = [];
    const systemMessages = messages.filter(m => m.role === "system");
    const nonSystem = messages.filter(m => m.role !== "system");

    // Always preserve System Prompt
    compactedMessages.push(...systemMessages);

    // Keep the most recent 4 messages to maintain immediate context
    const recentMessages = nonSystem.slice(-4);
    const olderMessages = nonSystem.slice(0, -4);

    if (olderMessages.length > 0) {
      let compactedSummary = "[Compacted History Summary]\n";
      let toolActivity = 0;

      for (const msg of olderMessages) {
        if (msg.role === "user") {
          compactedSummary += `- User asked: ${getTextContent(msg.content).substring(0, 100)}...\n`;
        } else if (msg.role === "assistant" && msg.content) {
          compactedSummary += `- Assistant responded.\n`;
        } else if (msg.tool_calls || msg.role === "tool") {
          toolActivity++;
        }
      }

      if (toolActivity > 0) {
        compactedSummary += `- The agent seamlessly executed ${toolActivity} internal tool operations and queries.\n`;
      }

      compactedMessages.push({
        id: crypto.randomUUID(),
        role: "system", // Treat summary as a system observation
        content: compactedSummary,
        timestamp: Date.now()
      });
    }

    compactedMessages.push(...recentMessages);

    const newTokens = this.estimateTokenCount(compactedMessages);
    console.log(`[ContextManager] Compaction complete. New est: ${newTokens} tokens.`);

    return compactedMessages;
  }
}
