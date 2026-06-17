/**
 * useAudioRecorder - Hook for recording audio using Web Audio API
 * 
 * Records audio from microphone and returns audio chunks for transcription.
 * Uses MediaRecorder API with webm/opus format for efficient streaming.
 */

import { useState, useRef, useCallback, useEffect } from "react";

export interface AudioChunk {
  blob: Blob;
  timestamp: number;
}

export interface UseAudioRecorderOptions {
  /** Interval in ms to emit audio chunks (default: 5000ms = 5s) */
  chunkIntervalMs?: number;
  /** Called when a new audio chunk is ready */
  onChunk?: (chunk: AudioChunk) => void;
  /** Called when recording starts */
  onStart?: () => void;
  /** Called when recording stops with final audio */
  onStop?: (fullRecording: Blob) => void;
  /** Called on error */
  onError?: (error: Error) => void;
}

export interface UseAudioRecorderReturn {
  /** Whether currently recording */
  isRecording: boolean;
  /** Start recording */
  startRecording: () => Promise<void>;
  /** Stop recording */
  stopRecording: () => void;
  /** Recording duration in seconds */
  duration: number;
  /** Error if any */
  error: Error | null;
  /** Whether microphone permission is granted */
  hasPermission: boolean | null;
}

export function useAudioRecorder(options: UseAudioRecorderOptions = {}): UseAudioRecorderReturn {
  const {
    chunkIntervalMs = 5000,
    onChunk,
    onStart,
    onStop,
    onError,
  } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const durationIntervalRef = useRef<number | null>(null);
  const chunkIntervalRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
      if (chunkIntervalRef.current) {
        clearInterval(chunkIntervalRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      chunksRef.current = [];

      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000, // Optimal for speech recognition
        },
      });

      streamRef.current = stream;
      setHasPermission(true);

      // Determine supported MIME type
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "audio/mp4";

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 128000,
      });

      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onerror = (event) => {
        const err = new Error(`MediaRecorder error: ${(event as any).error?.message || "Unknown error"}`);
        setError(err);
        onError?.(err);
      };

      mediaRecorder.onstop = () => {
        // Create full recording blob
        const fullBlob = new Blob(chunksRef.current, { type: mimeType });
        onStop?.(fullBlob);

        // Cleanup
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      // Start recording
      mediaRecorder.start(1000); // Collect data every 1 second
      startTimeRef.current = Date.now();
      setIsRecording(true);
      setDuration(0);
      onStart?.();

      // Update duration every second
      durationIntervalRef.current = window.setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);

      // Emit chunks at specified interval for streaming transcription
      chunkIntervalRef.current = window.setInterval(() => {
        if (mediaRecorderRef.current?.state === "recording" && chunksRef.current.length > 0) {
          const chunkBlob = new Blob(chunksRef.current, { type: mimeType });
          onChunk?.({
            blob: chunkBlob,
            timestamp: Date.now() - startTimeRef.current,
          });
        }
      }, chunkIntervalMs);

    } catch (err: any) {
      const error = new Error(
        err.name === "NotAllowedError"
          ? "Microphone access denied. Please allow microphone access to record meetings."
          : err.message || "Failed to start recording"
      );
      setError(error);
      setHasPermission(err.name === "NotAllowedError" ? false : hasPermission);
      onError?.(error);
    }
  }, [chunkIntervalMs, onChunk, onStart, onStop, onError, hasPermission]);

  const stopRecording = useCallback(() => {
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
    if (chunkIntervalRef.current) {
      clearInterval(chunkIntervalRef.current);
      chunkIntervalRef.current = null;
    }

    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }

    setIsRecording(false);
  }, []);

  return {
    isRecording,
    startRecording,
    stopRecording,
    duration,
    error,
    hasPermission,
  };
}
