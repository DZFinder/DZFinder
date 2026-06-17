import type { ChatMessage } from "@agentix/inference";
import { estimateTokens } from "./TokenBudgetManager.ts";

export interface OffloadRecord {
  messageId: string;
  originalRole: ChatMessage["role"];
  originalContent: string;
  offloadedAt: number;
  path: string;
  tokenCount: number;
  reason: "tool-arg-truncation" | "conversation-summarization" | "tool-result-eviction" | "human-message-eviction";
}

export interface SummarizationStats {
  totalOffloads: number;
  toolArgTruncations: number;
  conversationSummarizations: number;
  toolResultEvictions: number;
  humanMessageEvictions: number;
  tokensSaved: number;
  lastSummarizationAt: number | null;
  overflowRetries: number;
}

export class SummarizationState {
  private _originalMessages: ChatMessage[] = [];
  private _offloads: OffloadRecord[] = [];
  private _stats: SummarizationStats = {
    totalOffloads: 0,
    toolArgTruncations: 0,
    conversationSummarizations: 0,
    toolResultEvictions: 0,
    humanMessageEvictions: 0,
    tokensSaved: 0,
    lastSummarizationAt: null,
    overflowRetries: 0,
  };
  private _stepCounter = 0;

  get stats(): Readonly<SummarizationStats> {
    return this._stats;
  }

  get offloads(): ReadonlyArray<OffloadRecord> {
    return this._offloads;
  }

  get originalMessages(): ReadonlyArray<ChatMessage> {
    return this._originalMessages;
  }

  preserveOriginals(messages: ChatMessage[]): void {
    if (this._originalMessages.length === 0) {
      this._originalMessages = messages.map((m) => ({ ...m }));
    }
  }

  recordOffload(record: Omit<OffloadRecord, "offloadedAt" | "tokenCount">): void {
    const tokenCount = estimateTokens(record.originalContent);
    const offload: OffloadRecord = {
      ...record,
      offloadedAt: Date.now(),
      tokenCount,
    };
    this._offloads.push(offload);
    this._stats.totalOffloads++;
    this._stats.tokensSaved += tokenCount;

    switch (record.reason) {
      case "tool-arg-truncation":
        this._stats.toolArgTruncations++;
        break;
      case "conversation-summarization":
        this._stats.conversationSummarizations++;
        break;
      case "tool-result-eviction":
        this._stats.toolResultEvictions++;
        break;
      case "human-message-eviction":
        this._stats.humanMessageEvictions++;
        break;
    }

    this._stats.lastSummarizationAt = Date.now();
  }

  recordOverflowRetry(): void {
    this._stats.overflowRetries++;
  }

  incrementStep(): void {
    this._stepCounter++;
  }

  get stepCount(): number {
    return this._stepCounter;
  }

  getOffloadForMessage(messageId: string): OffloadRecord | undefined {
    return this._offloads.find((o) => o.messageId === messageId);
  }

  getOffloadsByReason(reason: OffloadRecord["reason"]): OffloadRecord[] {
    return this._offloads.filter((o) => o.reason === reason);
  }

  reset(): void {
    this._originalMessages = [];
    this._offloads = [];
    this._stats = {
      totalOffloads: 0,
      toolArgTruncations: 0,
      conversationSummarizations: 0,
      toolResultEvictions: 0,
      humanMessageEvictions: 0,
      tokensSaved: 0,
      lastSummarizationAt: null,
      overflowRetries: 0,
    };
    this._stepCounter = 0;
  }

  toJSON(): { stats: SummarizationStats; offloads: OffloadRecord[]; stepCounter: number } {
    return {
      stats: { ...this._stats },
      offloads: this._offloads.map((o) => ({ ...o })),
      stepCounter: this._stepCounter,
    };
  }

  static fromJSON(data: { stats: SummarizationStats; offloads: OffloadRecord[]; stepCounter: number }): SummarizationState {
    const state = new SummarizationState();
    state._stats = { ...data.stats };
    state._offloads = data.offloads.map((o) => ({ ...o }));
    state._stepCounter = data.stepCounter;
    return state;
  }
}
