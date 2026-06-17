"use client";

import * as React from "react";
import { Sparkles, CircleUser, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { ThinkingBlock } from "./ThinkingBlock";
import { FeedbackButtons } from "./FeedbackButtons";
import { TpsWidget } from "./TpsWidget";
import type { ProviderMetrics } from "@agentix/inference";

export interface AgentStepStatus {
  index: number;
  /** Not known upfront in ReAct mode */
  total?: number;
  label: string;
  agentId: string;
  /** "running" while the agent is working, "done" when finished */
  status: "running" | "done";
}

export interface ChatBubbleMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  thinkingContent?: string;
  isStreaming?: boolean;
  metrics?: Partial<ProviderMetrics>;
  attachments?: Array<{ name: string; type: string }>;
  /** Base64 native image data URLs to pass directly to vision models */
  nativeImages?: string[];
  /** Parsed text from attached documents — injected into LLM context but not displayed */
  documentText?: string;
  timestamp: number;
  /** Present during / after a multi-agent plan execution */
  agentSteps?: AgentStepStatus[];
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

          {/* Multi-agent step progress */}
          {message.agentSteps && message.agentSteps.length > 0 && (
            <div className="flex flex-col gap-1 rounded-xl border border-slate-200/60 dark:border-slate-700/60 bg-slate-50/60 dark:bg-slate-900/40 px-4 py-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
                Multi-agent plan
              </p>
              {message.agentSteps.map((s) => (
                <div key={s.index} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  {s.status === "done" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 text-blue-500 animate-spin" />
                  )}
                  <span className="font-medium">{s.index + 1}.</span>
                  <span>{s.label}</span>
                  {s.status === "running" && (
                    <span className="text-xs text-slate-400 italic">working…</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Main response content */}
          <div className="prose prose-sm dark:prose-invert max-w-none text-[14.5px] leading-[1.7]">
            {message.isStreaming && !message.content ? (
              /* Loading animation while waiting for first token */
              <div className="flex flex-col gap-3 py-1">
                {/* Animated dots with text */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-amber-400 animate-bounce [animation-delay:-0.3s]" />
                    <span className="h-2 w-2 rounded-full bg-amber-500 animate-bounce [animation-delay:-0.15s]" />
                    <span className="h-2 w-2 rounded-full bg-amber-600 animate-bounce" />
                  </div>
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Thinking...
                  </span>
                </div>
                {/* Skeleton lines to show content is loading */}
                <div className="flex flex-col gap-2 animate-pulse">
                  <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-full" />
                  <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-[90%]" />
                  <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-[75%]" />
                </div>
              </div>
            ) : (
              <>
                <MarkdownRenderer content={message.content} />
                {message.isStreaming && message.content && (
                  <span className="inline-block w-1.5 h-4 bg-amber-500 ml-0.5 animate-pulse rounded-sm align-middle" />
                )}
              </>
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