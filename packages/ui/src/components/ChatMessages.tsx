"use client";

import * as React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ChatBubble, type ChatBubbleMessage } from "./ChatBubble";

interface ChatMessagesProps {
  messages: ChatBubbleMessage[];
  onFeedback?: (messageId: string, verdict: "validate" | "reject", comment?: string) => void;
}

/**
 * Virtualized message list using TanStack Virtual v3.
 * Efficiently renders thousands of messages without DOM bloat.
 */
export function ChatMessages({ messages, onFeedback }: ChatMessagesProps) {
  const parentRef = React.useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 120,
    overscan: 5,
  });

  // Auto-scroll to bottom on new messages
  React.useEffect(() => {
    if (messages.length > 0) {
      virtualizer.scrollToIndex(messages.length - 1, { behavior: "smooth" });
    }
  }, [messages.length, virtualizer]);

  return (
    <div ref={parentRef} className="flex-1 overflow-y-auto">
      <div
        style={{ height: `${virtualizer.getTotalSize()}px`, position: "relative" }}
      >
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const message = messages[virtualItem.index];
          if (!message) return null;
          return (
            <div
              key={virtualItem.key}
              data-index={virtualItem.index}
              ref={virtualizer.measureElement}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${virtualItem.start}px)`,
              }}
            >
              <ChatBubble message={message} onFeedback={onFeedback} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
