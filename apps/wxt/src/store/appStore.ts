import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { ProviderMetrics } from "@agentix/inference";
import type { ChatBubbleMessage } from "@agentix/ui";
import { DEFAULT_MODEL_CONFIG } from "../genai/default-config";
import { DEFAULT_GENERATION_CONFIG } from "../genai/default-config";
import type { GenerationConfig, ModelConfig } from "@agentix/inference";

export type AppStatus = "idle" | "loading-model" | "generating" | "error";

/** Font scale as a percentage, e.g. 100 = default, 120 = 20% larger. */
export type FontSize = number;

/** Theme preference: light, dark, or follow system setting. */
export type Theme = "light" | "dark" | "system";

export const SETTINGS_STORAGE_KEY = "agentix-user-prefs";

export interface AppNotification {
  id: string;
  /** Short headline shown in the list */
  title: string;
  /** One-line description shown below the title */
  description: string;
  /** Full prompt sent to the LLM when the user clicks the notification */
  contextPrompt: string;
  timestamp: number;
  read: boolean;
  type: "info" | "success" | "warning" | "error";
}

export interface ModelDownloadRecord {
  status: "downloading" | "cached" | "error";
  progress: number;
  loaded: number;
  total: number;
  currentFile: string;
  error?: string;
}

export interface AppState {
  status: AppStatus;
  errorMessage: string | null;
  loadProgress: number;
  modelConfig: ModelConfig;
  generationConfig: GenerationConfig;
  loadedModelId: string | null;
  sessionId: string;
  messages: ChatBubbleMessage[];
  streamingMessageId: string | null;
  currentMetrics: Partial<ProviderMetrics>;
  settingsOpen: boolean;
  historyOpen: boolean;
  modelDownloads: Record<string, ModelDownloadRecord>;
  cachedKeys: Set<string>;
  fontSize: FontSize;
  fontBold: boolean;
  theme: Theme;
  setStatus: (status: AppStatus, error?: string) => void;
  setLoadProgress: (progress: number) => void;
  setModelConfig: (config: Partial<ModelConfig>) => void;
  setGenerationConfig: (config: Partial<GenerationConfig>) => void;
  setLoadedModelId: (id: string | null) => void;
  addMessage: (message: ChatBubbleMessage) => void;
  updateStreamingMessage: (id: string, text: string, thinkingContent?: string) => void;
  finalizeMessage: (id: string, metrics: ProviderMetrics) => void;
  updateMessageContent: (id: string, content: string) => void;
  clearMessages: () => void;
  setSettingsOpen: (open: boolean) => void;
  setHistoryOpen: (open: boolean) => void;
  setMessages: (messages: ChatBubbleMessage[]) => void;
  setCurrentMetrics: (metrics: Partial<ProviderMetrics>) => void;
  setDownloadProgress: (key: string, loaded: number, total: number, fraction: number, currentFile: string) => void;
  setDownloadCached: (key: string) => void;
  setDownloadError: (key: string, error: string) => void;
  removeDownload: (key: string) => void;
  initCachedKeys: (keys: string[]) => void;
  setFontSize: (size: FontSize) => void;
  setFontBold: (bold: boolean) => void;
  setTheme: (theme: Theme) => void;
  pageContextEnabled: boolean;
  pickElementActive: boolean;
  setPageContextEnabled: (enabled: boolean) => void;
  setPickElementActive: (active: boolean) => void;
  notifications: AppNotification[];
  addNotification: (n: Omit<AppNotification, "id" | "timestamp" | "read">) => void;
  markNotificationRead: (id: string) => void;
  clearNotifications: () => void;
}

export const useAppStore = create<AppState>()(
  subscribeWithSelector((set) => ({
    status: "idle",
    errorMessage: null,
    loadProgress: 0,
    modelConfig: DEFAULT_MODEL_CONFIG,
    generationConfig: DEFAULT_GENERATION_CONFIG,
    loadedModelId: null,
    sessionId: crypto.randomUUID(),
    messages: [],
    streamingMessageId: null,
    currentMetrics: {},
    settingsOpen: false,
    historyOpen: false,
    modelDownloads: {},
    cachedKeys: new Set<string>(),
    fontSize: 100,
    fontBold: false,
    theme: "system",
    pageContextEnabled: false,
    pickElementActive: false,
    notifications: [],

    setStatus: (status, error) =>
      set({ status, errorMessage: error ?? null }),

    setLoadProgress: (progress) => set({ loadProgress: progress }),

    setModelConfig: (config) =>
      set((s) => ({ modelConfig: { ...s.modelConfig, ...config } })),

    setGenerationConfig: (config) =>
      set((s) => ({ generationConfig: { ...s.generationConfig, ...config } })),

    setLoadedModelId: (id) => set({ loadedModelId: id }),

    addMessage: (message) =>
      set((s) => ({
        messages: [...s.messages, message],
        streamingMessageId: message.isStreaming ? message.id : s.streamingMessageId,
      })),

    updateStreamingMessage: (id, text, thinkingContent) =>
      set((s) => ({
        messages: s.messages.map((m) =>
          m.id === id
            ? { ...m, content: text, thinkingContent: thinkingContent ?? m.thinkingContent }
            : m,
        ),
      })),

    finalizeMessage: (id, metrics) =>
      set((s) => ({
        messages: s.messages.map((m) =>
          m.id === id ? { ...m, isStreaming: false, metrics } : m,
        ),
        streamingMessageId: null,
        currentMetrics: metrics,
        status: "idle",
      })),

    updateMessageContent: (id, content) =>
      set((s) => ({
        messages: s.messages.map((m) =>
          m.id === id ? { ...m, content } : m,
        ),
      })),

    clearMessages: () =>
      set({ messages: [], streamingMessageId: null, sessionId: crypto.randomUUID() }),

    setSettingsOpen: (open) => set({ settingsOpen: open }),
    setHistoryOpen: (open) => set({ historyOpen: open }),
    setMessages: (messages) => set({ messages }),
    setPageContextEnabled: (enabled) => set({ pageContextEnabled: enabled }),
    setPickElementActive: (active) => set({ pickElementActive: active }),

    addNotification: (n) =>
      set((s) => ({
        notifications: [
          { ...n, id: crypto.randomUUID(), timestamp: Date.now(), read: false },
          ...s.notifications,
        ].slice(0, 50), // cap at 50
      })),

    markNotificationRead: (id) =>
      set((s) => ({
        notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      })),

    clearNotifications: () => set({ notifications: [] }),
    setCurrentMetrics: (metrics) => set({ currentMetrics: metrics }),

    setDownloadProgress: (key, loaded, total, fraction, currentFile) =>
      set((s) => ({
        modelDownloads: {
          ...s.modelDownloads,
          [key]: { status: "downloading", progress: fraction, loaded, total, currentFile },
        },
      })),

    setDownloadCached: (key) =>
      set((s) => ({
        modelDownloads: {
          ...s.modelDownloads,
          [key]: {
            ...(s.modelDownloads[key] ?? { loaded: 0, total: 0, currentFile: "" }),
            status: "cached",
            progress: 1,
          },
        },
        cachedKeys: new Set([...s.cachedKeys, key]),
      })),

    setDownloadError: (key, error) =>
      set((s) => ({
        modelDownloads: {
          ...s.modelDownloads,
          [key]: {
            ...(s.modelDownloads[key] ?? { loaded: 0, total: 0, currentFile: "", progress: 0 }),
            status: "error",
            error,
          },
        },
      })),

    removeDownload: (key) =>
      set((s) => {
        const downloads = { ...s.modelDownloads };
        delete downloads[key];
        const cached = new Set(s.cachedKeys);
        cached.delete(key);
        return { modelDownloads: downloads, cachedKeys: cached };
      }),

    setFontSize: (size) => set({ fontSize: size }),
    setFontBold: (bold) => set({ fontBold: bold }),
    setTheme: (theme) => set({ theme }),

    initCachedKeys: (keys) =>
      set((s) => ({
        cachedKeys: new Set(keys),
        modelDownloads: {
          ...s.modelDownloads,
          ...Object.fromEntries(
            keys.map((k) => [
              k,
              { status: "cached" as const, progress: 1, loaded: 0, total: 0, currentFile: "" },
            ]),
          ),
        },
      })),
  })),
);
