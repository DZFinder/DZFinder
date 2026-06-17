/**
 * useMeetingTranscription - Hook for managing meeting transcription state
 * 
 * Handles:
 * - Audio recording via useAudioRecorder
 * - Streaming transcription via backend API
 * - Meeting summary generation when recording stops
 */

import { useState, useCallback, useRef } from "react";
import { useAudioRecorder } from "./useAudioRecorder";
import { apiFetch } from "../utils/api-client";

export interface MeetingSummary {
  /** Main discussion points */
  discussionPoints: string[];
  /** Decisions made during the meeting */
  decisions: string[];
  /** Action items / tasks assigned */
  actionItems: Array<{
    task: string;
    assignee?: string;
    deadline?: string;
  }>;
  /** Next steps */
  nextSteps: string[];
  /** Key takeaways / TL;DR */
  keyTakeaways: string;
  /** Meeting duration in seconds */
  duration: number;
  /** Timestamp when meeting ended */
  timestamp: number;
}

export interface UseMeetingTranscriptionOptions {
  /** Model ID to use for generating the summary */
  summaryModelId?: string;
  /** Called when transcription is updated (internal, not shown to user) */
  onTranscriptUpdate?: (transcript: string) => void;
  /** Called when summary is ready */
  onSummaryReady?: (summary: MeetingSummary) => void;
  /** Called on error */
  onError?: (error: Error) => void;
}

export interface UseMeetingTranscriptionReturn {
  /** Whether transcription is active */
  isActive: boolean;
  /** Whether currently generating summary */
  isGeneratingSummary: boolean;
  /** Recording duration in seconds */
  duration: number;
  /** Start meeting transcription */
  startMeeting: () => Promise<void>;
  /** Stop meeting and generate summary */
  stopMeeting: () => Promise<MeetingSummary | null>;
  /** Current summary (null until meeting ends) */
  summary: MeetingSummary | null;
  /** Error if any */
  error: Error | null;
  /** Clear error and summary */
  reset: () => void;
}

export function useMeetingTranscription(
  options: UseMeetingTranscriptionOptions = {}
): UseMeetingTranscriptionReturn {
  const { summaryModelId, onTranscriptUpdate, onSummaryReady, onError } = options;

  const [isActive, setIsActive] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [summary, setSummary] = useState<MeetingSummary | null>(null);
  const [error, setError] = useState<Error | null>(null);

  // Internal transcript accumulator (not exposed to user)
  const transcriptRef = useRef<string>("");
  const pendingAudioRef = useRef<Blob | null>(null);

  // Transcribe audio chunk via backend
  const transcribeAudio = useCallback(async (audioBlob: Blob): Promise<string> => {
    try {
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.webm");

      const response = await fetch(
        `${(import.meta as any).env?.VITE_API_BASE_URL || "http://localhost:3001"}/api/transcribe`,
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        throw new Error(`Transcription failed: ${response.statusText}`);
      }

      const result = await response.json();
      return result.text || "";
    } catch (err: any) {
      console.error("[Transcription] Error:", err);
      // Don't throw - continue recording even if transcription fails
      return "";
    }
  }, []);

  // Generate meeting summary via LLM
  const generateSummary = useCallback(async (
    transcript: string,
    durationSecs: number
  ): Promise<MeetingSummary> => {
    const { data } = await apiFetch<{ summary: MeetingSummary }>("/api/meeting/summarize", {
      method: "POST",
      body: JSON.stringify({ 
        transcript, 
        duration: durationSecs,
        modelId: summaryModelId, // Pass the selected model
      }),
    });

    return {
      ...data.summary,
      duration: durationSecs,
      timestamp: Date.now(),
    };
  }, [summaryModelId]);

  const {
    isRecording,
    startRecording,
    stopRecording,
    duration,
    error: recorderError,
  } = useAudioRecorder({
    chunkIntervalMs: 10000, // Send chunks every 10 seconds for transcription
    onChunk: async (chunk) => {
      // Transcribe chunk and accumulate
      const text = await transcribeAudio(chunk.blob);
      if (text) {
        transcriptRef.current += " " + text;
        onTranscriptUpdate?.(transcriptRef.current);
      }
    },
    onStart: () => {
      transcriptRef.current = "";
      setIsActive(true);
      setError(null);
      setSummary(null);
    },
    onStop: (fullRecording) => {
      pendingAudioRef.current = fullRecording;
    },
    onError: (err) => {
      setError(err);
      onError?.(err);
    },
  });

  const startMeeting = useCallback(async () => {
    await startRecording();
  }, [startRecording]);

  const stopMeeting = useCallback(async (): Promise<MeetingSummary | null> => {
    stopRecording();
    setIsActive(false);

    // Wait a bit for final transcription
    await new Promise((resolve) => setTimeout(resolve, 500));

    // If we have pending audio, do a final transcription
    if (pendingAudioRef.current) {
      const finalText = await transcribeAudio(pendingAudioRef.current);
      if (finalText && !transcriptRef.current.includes(finalText.slice(0, 50))) {
        transcriptRef.current = finalText; // Use full transcription if available
      }
      pendingAudioRef.current = null;
    }

    // Generate summary if we have transcript
    if (transcriptRef.current.trim()) {
      setIsGeneratingSummary(true);
      try {
        const meetingSummary = await generateSummary(transcriptRef.current, duration);
        setSummary(meetingSummary);
        onSummaryReady?.(meetingSummary);
        return meetingSummary;
      } catch (err: any) {
        const summaryError = new Error(`Failed to generate summary: ${err.message}`);
        setError(summaryError);
        onError?.(summaryError);
        return null;
      } finally {
        setIsGeneratingSummary(false);
      }
    } else {
      // No transcript - maybe recording was too short
      const noContentError = new Error("No speech detected. Try speaking louder or checking your microphone.");
      setError(noContentError);
      onError?.(noContentError);
      return null;
    }
  }, [stopRecording, duration, transcribeAudio, generateSummary, onSummaryReady, onError]);

  const reset = useCallback(() => {
    setError(null);
    setSummary(null);
    transcriptRef.current = "";
    pendingAudioRef.current = null;
  }, []);

  return {
    isActive: isActive || isRecording,
    isGeneratingSummary,
    duration,
    startMeeting,
    stopMeeting,
    summary,
    error: error || recorderError,
    reset,
  };
}
