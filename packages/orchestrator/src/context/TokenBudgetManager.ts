import type { ChatMessage } from "@agentix/inference";

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export interface ContextBudget {
  maxTokens: number;
  reservedForOutput: number;
  reservedForSystem: number;
  usedTokens: number;
  availableTokens: number;
}

export interface BudgetAllocation {
  systemPrompt: number;
  skills: number;
  rules: number;
  memory: number;
  conversation: number;
  tools: number;
}

export interface ContextManagerConfig {
  maxContextTokens: number;
  outputReserve: number;
  systemReserve: number;
  priorityWeights: {
    recentMessages: number;
    skills: number;
    rules: number;
    memory: number;
    tools: number;
  };
}

const DEFAULT_CONFIG: ContextManagerConfig = {
  maxContextTokens: 128000,
  outputReserve: 4096,
  systemReserve: 2000,
  priorityWeights: {
    recentMessages: 1.0,
    skills: 0.8,
    rules: 0.9,
    memory: 0.5,
    tools: 0.7,
  },
};

export class TokenBudgetManager {
  private config: ContextManagerConfig;

  constructor(config?: Partial<ContextManagerConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  calculateBudget(used: number): ContextBudget {
    const available = this.config.maxContextTokens - this.config.outputReserve - this.config.systemReserve - used;
    return {
      maxTokens: this.config.maxContextTokens,
      reservedForOutput: this.config.outputReserve,
      reservedForSystem: this.config.systemReserve,
      usedTokens: used,
      availableTokens: Math.max(0, available),
    };
  }

  allocateBudget(totalAvailable: number): BudgetAllocation {
    const w = this.config.priorityWeights;
    const total = w.recentMessages + w.skills + w.rules + w.memory + w.tools;
    return {
      systemPrompt: this.config.systemReserve,
      conversation: Math.floor((w.recentMessages / total) * totalAvailable * 0.5),
      skills: Math.floor((w.skills / total) * totalAvailable * 0.15),
      rules: Math.floor((w.rules / total) * totalAvailable * 0.15),
      memory: Math.floor((w.memory / total) * totalAvailable * 0.1),
      tools: Math.floor((w.tools / total) * totalAvailable * 0.1),
    };
  }

  trimMessages(messages: ChatMessage[], maxTokens: number): ChatMessage[] {
    const result: ChatMessage[] = [];
    let totalTokens = 0;
    const last = messages[messages.length - 1];
    if (last) {
      const content = typeof last.content === "string" ? last.content : JSON.stringify(last.content);
      totalTokens += estimateTokens(content);
      result.push(last);
    }
    for (let i = messages.length - 2; i >= 0; i--) {
      const msg = messages[i];
      if (!msg) continue;
      const content = typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content);
      const tokens = estimateTokens(content);
      if (totalTokens + tokens <= maxTokens) {
        result.unshift(msg);
        totalTokens += tokens;
      } else {
        result.unshift({ id: "truncated", role: "system", content: "[Earlier conversation truncated]", timestamp: Date.now() });
        break;
      }
    }
    return result;
  }

  compressContent(content: string, targetTokens: number): string {
    if (estimateTokens(content) <= targetTokens) return content;
    let compressed = content.replace(/\s+/g, " ").trim();
    if (estimateTokens(compressed) <= targetTokens) return compressed;
    const targetChars = targetTokens * 4;
    return compressed.slice(0, targetChars - 20) + "... [truncated]";
  }
}

export interface OptimizedContext {
  messages: ChatMessage[];
  stats: { totalTokens: number; utilizationPct: number };
}

export { estimateTokens };
