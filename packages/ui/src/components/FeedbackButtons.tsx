"use client";

import * as React from "react";
import { CheckCircle, XCircle } from "lucide-react";
import { cn } from "../lib/utils";

interface FeedbackButtonsProps {
  messageId: string;
  onFeedback?: (verdict: "validate" | "reject", comment?: string) => void;
  className?: string;
}

export function FeedbackButtons({ messageId: _messageId, onFeedback, className }: FeedbackButtonsProps) {
  const [verdict, setVerdict] = React.useState<"validate" | "reject" | null>(null);
  const [showComment, setShowComment] = React.useState(false);
  const [comment, setComment] = React.useState("");

  const handleVerdict = (v: "validate" | "reject") => {
    setVerdict(v);
    setShowComment(true);
    if (!showComment) {
      onFeedback?.(v);
    }
  };

  const handleSubmit = () => {
    if (verdict) {
      onFeedback?.(verdict, comment || undefined);
      setShowComment(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-2 mt-2", className)}>
      <div className="flex items-center gap-2">
        <button
          onClick={() => handleVerdict("validate")}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            verdict === "validate"
              ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
              : "bg-muted text-muted-foreground hover:bg-green-50 hover:text-green-700",
          )}
        >
          <CheckCircle className="h-3.5 w-3.5" />
          Validate
        </button>
        <button
          onClick={() => handleVerdict("reject")}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            verdict === "reject"
              ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
              : "bg-muted text-muted-foreground hover:bg-red-50 hover:text-red-700",
          )}
        >
          <XCircle className="h-3.5 w-3.5" />
          Reject
        </button>
      </div>
      {showComment && (
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Add comment (optional)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            className="flex-1 rounded-md border border-input bg-background px-3 py-1 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <button
            onClick={handleSubmit}
            className="rounded-md bg-primary px-2.5 py-1 text-xs text-primary-foreground hover:opacity-90"
          >
            Submit
          </button>
        </div>
      )}
    </div>
  );
}
