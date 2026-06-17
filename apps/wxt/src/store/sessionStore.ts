/**
 * Multi-session store — manages multiple parallel chat sessions.
 *
 * Each session has its own messages, streaming state, and status.
 * The user can switch between sessions while background sessions
 * continue streaming independently.
 */

import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { ProviderMetrics } from "@agentix/inference";
import type { ChatBubbleMessage } from "@agentix/ui";

export type SessionStatus = "idle" | "generating" | "completed" | "error";

export interface Session {
  id: string;
  title: string;
  status: SessionStatus;
  messages: ChatBubbleMessage[];
  streamingMessageId: string | null;
  createdAt: number;
  updatedAt: number;
  /** Number of completed tasks since last viewed */
  unreadCount: number;
  /** AbortController for the active stream — null when idle */
  abortController: AbortController | null;
  /** Accumulated streaming buffer (flushed by RAF in the active tab) */
  streamBuffer: string;
  workspacePaths?: string[];
}

export interface SessionStoreState {
  sessions: Record<string, Session>;
  activeSessionId: string | null;
  /** Ordered list of session IDs for tab rendering */
  sessionOrder: string[];

  // ── Actions ───────────────────────────────────────────
  createSession: (title?: string, workspacePaths?: string[]) => string;
  switchSession: (id: string) => void;
  closeSession: (id: string) => void;
  renameSession: (id: string, title: string) => void;

  // ── Per-session message management ────────────────────
  addMessage: (sessionId: string, message: ChatBubbleMessage) => void;
  updateStreamingMessage: (sessionId: string, messageId: string, text: string) => void;
  finalizeMessage: (sessionId: string, messageId: string, metrics: ProviderMetrics) => void;
  setSessionStatus: (sessionId: string, status: SessionStatus) => void;
  setStreamingMessageId: (sessionId: string, messageId: string | null) => void;
  clearSessionMessages: (sessionId: string) => void;
  markSessionRead: (sessionId: string) => void;

  // ── Streaming control ─────────────────────────────────
  setAbortController: (sessionId: string, controller: AbortController | null) => void;
  appendToStreamBuffer: (sessionId: string, text: string) => void;
  flushStreamBuffer: (sessionId: string) => string;

  // ── Helpers ───────────────────────────────────────────
  getSession: (id: string) => Session | undefined;
  getActiveSession: () => Session | undefined;
  getSessionCount: () => number;
  getTotalUnread: () => number;
  getGeneratingSessions: () => Session[];
}

function createEmptySession(title?: string, workspacePaths?: string[]): Session {
  return {
    id: crypto.randomUUID(),
    title: title ?? "New Chat",
    status: "idle",
    messages: [],
    streamingMessageId: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    unreadCount: 0,
    abortController: null,
    streamBuffer: "",
    workspacePaths,
  };
}

const MAX_SESSIONS = 10;

export const useSessionStore = create<SessionStoreState>()(
  subscribeWithSelector((set, get) => {
    // Create initial session
    const initial = createEmptySession();

    return {
      sessions: { [initial.id]: initial },
      activeSessionId: initial.id,
      sessionOrder: [initial.id],

      createSession: (title, workspacePaths) => {
        const state = get();
        if (state.sessionOrder.length >= MAX_SESSIONS) {
          // Find oldest idle session to evict
          const evictId = [...state.sessionOrder]
            .reverse()
            .find((id) => state.sessions[id]?.status !== "generating");
          if (evictId) {
            const sessions = { ...state.sessions };
            delete sessions[evictId];
            set({
              sessions,
              sessionOrder: state.sessionOrder.filter((id) => id !== evictId),
            });
          }
        }

        const session = createEmptySession(title, workspacePaths);
        set((s) => ({
          sessions: { ...s.sessions, [session.id]: session },
          sessionOrder: [...s.sessionOrder, session.id],
          activeSessionId: session.id,
        }));
        return session.id;
      },

      switchSession: (id) => {
        const state = get();
        if (!state.sessions[id]) return;
        set({
          activeSessionId: id,
          sessions: {
            ...state.sessions,
            [id]: { ...state.sessions[id]!, unreadCount: 0 },
          },
        });
      },

      closeSession: (id) => {
        const state = get();
        const session = state.sessions[id];
        if (!session) return;

        // Abort any active stream
        session.abortController?.abort();

        const sessions = { ...state.sessions };
        delete sessions[id];
        const sessionOrder = state.sessionOrder.filter((sid) => sid !== id);

        // If we're closing the active session, switch to another
        let activeSessionId = state.activeSessionId;
        if (activeSessionId === id) {
          activeSessionId = sessionOrder[sessionOrder.length - 1] ?? null;
          // If no sessions left, create a new one
          if (!activeSessionId) {
            const fresh = createEmptySession();
            sessions[fresh.id] = fresh;
            sessionOrder.push(fresh.id);
            activeSessionId = fresh.id;
          }
        }

        set({ sessions, sessionOrder, activeSessionId });
      },

      renameSession: (id, title) => {
        set((s) => {
          const session = s.sessions[id];
          if (!session) return s;
          return {
            sessions: {
              ...s.sessions,
              [id]: { ...session, title, updatedAt: Date.now() },
            },
          };
        });
      },

      addMessage: (sessionId, message) => {
        set((s) => {
          const session = s.sessions[sessionId];
          if (!session) return s;

          const isActive = s.activeSessionId === sessionId;
          const title =
            session.messages.length === 0 && message.role === "user"
              ? (typeof message.content === "string"
                  ? message.content.slice(0, 50)
                  : "New Chat")
              : session.title;

          return {
            sessions: {
              ...s.sessions,
              [sessionId]: {
                ...session,
                title,
                messages: [...session.messages, message],
                streamingMessageId: message.isStreaming
                  ? message.id
                  : session.streamingMessageId,
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      updateStreamingMessage: (sessionId, messageId, text) => {
        set((s) => {
          const session = s.sessions[sessionId];
          if (!session) return s;
          return {
            sessions: {
              ...s.sessions,
              [sessionId]: {
                ...session,
                messages: session.messages.map((m) =>
                  m.id === messageId ? { ...m, content: text } : m,
                ),
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      finalizeMessage: (sessionId, messageId, metrics) => {
        set((s) => {
          const session = s.sessions[sessionId];
          if (!session) return s;
          const isActive = s.activeSessionId === sessionId;
          return {
            sessions: {
              ...s.sessions,
              [sessionId]: {
                ...session,
                messages: session.messages.map((m) =>
                  m.id === messageId
                    ? { ...m, isStreaming: false, metrics }
                    : m,
                ),
                streamingMessageId: null,
                status: "completed",
                updatedAt: Date.now(),
                unreadCount: isActive
                  ? 0
                  : session.unreadCount + 1,
              },
            },
          };
        });
      },

      setSessionStatus: (sessionId, status) => {
        set((s) => {
          const session = s.sessions[sessionId];
          if (!session) return s;
          return {
            sessions: {
              ...s.sessions,
              [sessionId]: { ...session, status, updatedAt: Date.now() },
            },
          };
        });
      },

      setStreamingMessageId: (sessionId, messageId) => {
        set((s) => {
          const session = s.sessions[sessionId];
          if (!session) return s;
          return {
            sessions: {
              ...s.sessions,
              [sessionId]: { ...session, streamingMessageId: messageId },
            },
          };
        });
      },

      clearSessionMessages: (sessionId) => {
        set((s) => {
          const session = s.sessions[sessionId];
          if (!session) return s;
          return {
            sessions: {
              ...s.sessions,
              [sessionId]: {
                ...session,
                messages: [],
                streamingMessageId: null,
                status: "idle",
                unreadCount: 0,
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      markSessionRead: (sessionId) => {
        set((s) => {
          const session = s.sessions[sessionId];
          if (!session) return s;
          return {
            sessions: {
              ...s.sessions,
              [sessionId]: { ...session, unreadCount: 0 },
            },
          };
        });
      },

      setAbortController: (sessionId, controller) => {
        set((s) => {
          const session = s.sessions[sessionId];
          if (!session) return s;
          return {
            sessions: {
              ...s.sessions,
              [sessionId]: { ...session, abortController: controller },
            },
          };
        });
      },

      appendToStreamBuffer: (sessionId, text) => {
        const session = get().sessions[sessionId];
        if (!session) return;
        // Mutate directly for perf — stream buffers are flushed via RAF
        session.streamBuffer += text;
      },

      flushStreamBuffer: (sessionId) => {
        const session = get().sessions[sessionId];
        if (!session) return "";
        const buf = session.streamBuffer;
        session.streamBuffer = "";
        return buf;
      },

      getSession: (id) => get().sessions[id],
      getActiveSession: () => {
        const s = get();
        return s.activeSessionId ? s.sessions[s.activeSessionId] : undefined;
      },
      getSessionCount: () => get().sessionOrder.length,
      getTotalUnread: () =>
        Object.values(get().sessions).reduce(
          (sum, s) => sum + s.unreadCount,
          0,
        ),
      getGeneratingSessions: () =>
        Object.values(get().sessions).filter((s) => s.status === "generating"),
    };
  }),
);
