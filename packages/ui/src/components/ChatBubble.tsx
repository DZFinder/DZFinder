"use client";

import * as React from "react";
import { Sparkles, CircleUser } from "lucide-react";
import { cn } from "../lib/utils";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { ThinkingBlock } from "./ThinkingBlock";
import { FeedbackButtons } from "./FeedbackButtons";
import { TpsWidget } from "./TpsWidget";
import type { ProviderMetrics } from "@agentix/inference";

export interface ChatBubbleMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  thinkingContent?: string;
  isStreaming?: boolean;
  metrics?: Partial<ProviderMetrics>;
  attachments?: Array<{ name: string; type: string }>;
  timestamp: number;
}

interface ChatBubbleProps {
  message: ChatBubbleMessage;
  onFeedback?: (messageId: string, verdict: "validate" | "reject", comment?: string) => void;
  className?: string;
}

export function ChatBubble({ message, onFeedback, className }: ChatBubbleProps) {
  const isAssistant = message.role === "assistant";

  // ── Assistant ────────────────────────────────────────────────────────────
  if (isAssistant) {
    return (
      <div
        className={cn(
          "group flex w-full gap-3 px-4 pt-6 pb-2 animate-in slide-in-from-bottom-2 fade-in duration-300",
          className,
        )}
      >
        {/* Avatar */}
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 text-amber-500 dark:text-amber-400 ring-2 ring-amber-400 dark:ring-amber-500 mt-0.5">
          <Sparkles className="h-[18px] w-[18px]" />
        </div>

        {/* Content column */}
        <div className="flex flex-col gap-2 min-w-0 flex-1">
          {/* Thinking block */}
          {message.thinkingContent && (
            <ThinkingBlock
              content={message.thinkingContent}
              isStreaming={message.isStreaming}
            />
          )}

          {/* Content — no bubble, straight text */}
          <div className="px-6 py-4 text-[16px] leading-[1.85] w-full min-w-0 flow-root">
            <MarkdownRenderer content={message.content} />
            {message.isStreaming && (
              <span className="inline-block w-1.5 h-4 bg-blue-500 ml-0.5 animate-pulse rounded-sm align-middle" />
            )}
          </div>

          {/* Attachments */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {message.attachments.map((att) => (
                <span
                  key={att.name}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200/60 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
                >
                  {att.name}
                </span>
              ))}
            </div>
          )}

          {/* Metrics */}
          {!message.isStreaming && message.metrics && (
            <TpsWidget metrics={message.metrics} />
          )}

          {/* Feedback */}
          {!message.isStreaming && (
            <FeedbackButtons
              messageId={message.id}
              onFeedback={(verdict, comment) => onFeedback?.(message.id, verdict, comment)}
            />
          )}
        </div>
      </div>
    );
  }

  // ── User ─────────────────────────────────────────────────────────────────
  return (
    <div
      className={cn(
        "group flex w-full gap-3 px-4 pt-6 pb-2 animate-in slide-in-from-bottom-2 fade-in duration-300",
        className,
      )}
    >
      {/* ml-auto pushes bubble + avatar to the far right */}
      <div className="flex flex-col gap-1.5 items-end max-w-[78%] ml-auto">
        {/* Content bubble */}
        <div className="rounded-2xl rounded-tr-sm bg-blue-600 dark:bg-blue-700 px-4 py-2.5 text-[14.5px] leading-[1.7] text-white shadow-sm">
          <p className="whitespace-pre-wrap">{message.content}</p>
          {message.isStreaming && (
            <span className="inline-block w-1.5 h-4 bg-current ml-0.5 animate-pulse rounded-sm align-middle" />
          )}
        </div>

        {/* Attachments */}
        {message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 justify-end">
            {message.attachments.map((att) => (
              <span
                key={att.name}
                className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200/60 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
              >
                {att.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Avatar — always rightmost */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-cyan-100 to-blue-200 text-blue-700 shadow-sm ring-1 ring-blue-300/40 mt-0.5 dark:from-slate-700 dark:to-slate-800 dark:text-cyan-400 dark:ring-slate-600">
        <CircleUser className="h-[20px] w-[20px]" strokeWidth={2.25} />
      </div>
    </div>
  );
}