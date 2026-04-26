"use client";

import * as React from "react";
import { ChevronDown, ChevronRight, Brain } from "lucide-react";
import { cn } from "../lib/utils";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface ThinkingBlockProps {
  content: string;
  isStreaming?: boolean;
  className?: string;
}

/**
 * Collapsible block for reasoning models (DeepSeek R1, etc.)
 * Wraps the <think>…</think> section.
 */
export function ThinkingBlock({ content, isStreaming, className }: ThinkingBlockProps) {
  const [expanded, setExpanded] = React.useState(false);

  return (
    <div className={cn("rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 my-2", className)}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/30 rounded-t-lg transition-colors"
      >
        <Brain className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-left">
          {isStreaming ? "Thinking…" : "Reasoning trace"}
        </span>
        {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>
      {expanded && (
        <div className="px-3 pb-3 border-t border-amber-200 dark:border-amber-800">
          <MarkdownRenderer
            content={content}
            className="text-xs text-amber-800 dark:text-amber-200 mt-2"
          />
        </div>
      )}
    </div>
  );
}
