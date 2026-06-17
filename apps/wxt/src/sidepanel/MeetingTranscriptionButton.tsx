/**
 * MeetingTranscriptionButton - Button component for recording and transcribing meetings
 * 
 * Features:
 * - Pulsing animation when recording is active
 * - Duration display while recording
 * - Automatic summary generation when stopped
 */

import React, { useState, useCallback } from "react";
import { Radio, Loader2, X } from "lucide-react";
import { cn } from "@agentix/ui";
import { useMeetingTranscription, type MeetingSummary } from "../hooks/useMeetingTranscription";
import { MeetingSummaryModal } from "./MeetingSummaryModal";

interface MeetingTranscriptionButtonProps {
  className?: string;
  /** Model ID to use for generating the meeting summary */
  summaryModelId?: string;
}

export function MeetingTranscriptionButton({ className, summaryModelId }: MeetingTranscriptionButtonProps) {
  const [showSummary, setShowSummary] = useState(false);

  const {
    isActive,
    isGeneratingSummary,
    duration,
    startMeeting,
    stopMeeting,
    summary,
    error,
    reset,
  } = useMeetingTranscription({
    summaryModelId,
    onSummaryReady: () => {
      setShowSummary(true);
    },
    onError: (err) => {
      console.error("[Meeting] Error:", err);
    },
  });

  const formatDuration = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }, []);

  const handleClick = useCallback(async () => {
    if (isActive) {
      await stopMeeting();
    } else {
      await startMeeting();
    }
  }, [isActive, startMeeting, stopMeeting]);

  const handleCloseSummary = useCallback(() => {
    setShowSummary(false);
  }, []);

  const handleDismissError = useCallback(() => {
    reset();
  }, [reset]);

  // Show loading state while generating summary
  if (isGeneratingSummary) {
    return (
      <button
        disabled
        className={cn(
          "relative flex items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-colors",
          "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400",
          className
        )}
        title="Generating meeting summary..."
      >
        <Loader2 className="h-[18px] w-[18px] animate-spin" />
        <span className="text-xs font-medium">Summarizing...</span>
      </button>
    );
  }

  return (
    <>
      {/* Main button */}
      <button
        onClick={handleClick}
        className={cn(
          "relative flex items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-all",
          isActive
            ? "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400"
            : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-300",
          className
        )}
        title={isActive ? "Stop recording and generate summary" : "Start meeting transcription"}
      >
        {/* Pulsing ring animation when active */}
        {isActive && (
          <>
            <span className="absolute inset-0 rounded-full animate-ping bg-red-400/30" />
            <span className="absolute inset-0 rounded-full animate-pulse bg-red-400/20" />
          </>
        )}
        
        <Radio 
          className={cn(
            "h-[18px] w-[18px] relative z-10",
            isActive && "animate-pulse"
          )} 
        />
        
        {isActive && (
          <span className="text-xs font-medium tabular-nums relative z-10">
            {formatDuration(duration)}
          </span>
        )}
      </button>

      {/* Error toast */}
      {error && !isActive && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3 shadow-lg dark:bg-red-950/90 dark:border-red-800">
          <span className="text-sm text-red-700 dark:text-red-300 max-w-xs">
            {error.message}
          </span>
          <button
            onClick={handleDismissError}
            className="p-1 hover:bg-red-100 rounded dark:hover:bg-red-900/50"
          >
            <X className="h-4 w-4 text-red-500" />
          </button>
        </div>
      )}

      {/* Summary modal */}
      {showSummary && summary && (
        <MeetingSummaryModal
          summary={summary}
          onClose={handleCloseSummary}
        />
      )}
    </>
  );
}
