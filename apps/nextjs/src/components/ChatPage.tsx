"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Send, Paperclip, Settings, StopCircle, Loader2 } from "lucide-react";
import { ChatMessages, ModelSelector, cn } from "@agentix/ui";
import type { ChatBubbleMessage } from "@agentix/ui";
import { inferenceRegistry } from "@agentix/inference";
import type { ModelConfig, GenerationConfig, ProviderMetrics } from "@agentix/inference";
import { MODEL_LIST, DEFAULT_MODEL_ID, DEFAULT_DTYPE } from "@/data/model-list";
import { DEFAULT_GENERATION_CONFIG, DEFAULT_MODEL_CONFIG } from "@/data/default-config";

export function ChatPage() {
  const [messages, setMessages] = useState<ChatBubbleMessage[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "generating" | "error">("idle");
  const [loadedModelId, setLoadedModelId] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);
  const [modelConfig, setModelConfig] = useState<ModelConfig>(DEFAULT_MODEL_CONFIG);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  const loadModel = useCallback(
    async (modelId: string, dtype: string) => {
      setStatus("loading");
      setLoadProgress(0);
      setErrorMessage(null);

      const config: ModelConfig = { ...modelConfig, modelId, dtype: dtype as ModelConfig["dtype"] };
      setModelConfig(config);

      try {
        await inferenceRegistry.load(config, (event) => {
          setLoadProgress(event.progress ?? 0);
        });
        setLoadedModelId(modelId);
        setStatus("idle");
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(msg);
        setStatus("error");
      }
    },
    [modelConfig],
  );

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || status === "generating") return;

    setInput("");

    const userMsg: ChatBubbleMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      timestamp: Date.now(),
    };

    const assistantId = crypto.randomUUID();
    const assistantMsg: ChatBubbleMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      isStreaming: true,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setStatus("generating");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const provider = inferenceRegistry.getActive();
      if (!provider?.isLoaded()) {
        await loadModel(modelConfig.modelId, modelConfig.dtype);
      }

      const activeProvider = inferenceRegistry.getActive()!;
      const chatMessages = [...messages, userMsg].map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      }));

      let accumulated = "";
      let thinkingContent = "";

      const generator = activeProvider.generate({
        messages: chatMessages,
        config: DEFAULT_GENERATION_CONFIG,
        signal: controller.signal,
      });

      for await (const token of generator) {
        if (token.isFinal) {
          const metrics = activeProvider.getMetrics();
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, isStreaming: false, content: accumulated, metrics }
                : m,
            ),
          );
          setStatus("idle");
          break;
        }

        if (token.state === "thinking") {
          thinkingContent += token.text;
        } else {
          accumulated += token.text;
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: accumulated, thinkingContent }
              : m,
          ),
        );
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(msg);
        setStatus("error");
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, isStreaming: false, content: "Error: " + msg } : m,
          ),
        );
      } else {
        setStatus("idle");
      }
    }
  }, [input, status, messages, modelConfig, loadModel]);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  useEffect(() => {
    const ta = textAreaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 128)}px`;
  }, [input]);

  return (
    <div className="flex h-screen flex-col bg-gradient-to-br from-indigo-50/80 via-white to-cyan-50/80 text-slate-800 dark:from-slate-950 dark:via-indigo-950/20 dark:to-slate-900 dark:text-slate-200 bg-fixed">
      {/* Header */}
      <header className="flex items-center gap-4 px-6 py-4 shrink-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md border-b border-slate-200/50 dark:border-slate-800/50 shadow-sm z-10">
        <a href="/" className="text-sm font-bold text-primary">Agentic Automation Companion</a>
        <ModelSelector
          models={MODEL_LIST}
          selectedModelId={modelConfig.modelId}
          selectedDtype={modelConfig.dtype}
          loadedModelId={loadedModelId ?? undefined}
          onSelect={loadModel}
          className="flex-1"
        />
        {status === "loading" && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {Math.round(loadProgress * 100)}%
          </div>
        )}
      </header>

      {errorMessage && (
        <div className="bg-destructive/10 text-destructive text-sm px-4 py-2 border-b">
          {errorMessage}
        </div>
      )}

      <ChatMessages messages={messages} onFeedback={() => {}} />

      <div className="border-t px-4 py-3 shrink-0">
        <div className="flex items-end gap-2 rounded-xl border bg-muted/30 px-3 py-2 max-w-4xl mx-auto">
          <textarea
            ref={textAreaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder="Ask anything…"
            rows={1}
            className="flex-1 resize-none bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none min-h-[24px] max-h-32"
          />
          {status === "generating" ? (
            <button
              onClick={abort}
              className="rounded-md p-1.5 hover:bg-muted transition-colors"
            >
              <StopCircle className="h-4 w-4 text-destructive" />
            </button>
          ) : (
            <button
              onClick={() => void sendMessage()}
              disabled={!input.trim() || status === "loading"}
              className="rounded-md bg-primary p-1.5 text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
