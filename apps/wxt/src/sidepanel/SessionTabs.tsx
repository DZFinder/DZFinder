/**
 * SessionTabs — Horizontal tab bar for multi-session management.
 *
 * Shows active sessions with unread badges, allows switching, and provides
 * new session, close session, and archive session controls. Sessions can run in parallel.
 */

import React, { useCallback, useState, useRef, useEffect } from "react";
import { Plus, X, Loader2, CheckCircle2, AlertCircle, MessageSquare, Archive, MoreVertical } from "lucide-react";
import { cn } from "@agentix/ui";
import { useSessionStore, type SessionStatus, type Session } from "../store/sessionStore";
import { archiveSessionMessages } from "../store/chatHistoryStore";

interface SessionTabsProps {
  onNewSession?: () => void;
  onSessionArchived?: (sessionId: string) => void;
}

function StatusIcon({ status }: { status: SessionStatus }) {
  switch (status) {
    case "generating":
      return <Loader2 className="h-3 w-3 animate-spin text-amber-500" />;
    case "completed":
      return <CheckCircle2 className="h-3 w-3 text-green-500" />;
    case "error":
      return <AlertCircle className="h-3 w-3 text-red-500" />;
    default:
      return <MessageSquare className="h-3 w-3 text-slate-400" />;
  }
}

/**
 * Context menu for session actions (archive, close)
 */
function SessionContextMenu({
  session,
  position,
  onClose,
  onArchive,
  onCloseSession,
  canClose,
}: {
  session: Session;
  position: { x: number; y: number };
  onClose: () => void;
  onArchive: () => void;
  onCloseSession: () => void;
  canClose: boolean;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const hasMessages = session.messages.length > 0;
  const isGenerating = session.status === "generating";

  return (
    <div
      ref={menuRef}
      className="fixed z-50 min-w-[160px] rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800 py-1"
      style={{ top: position.y, left: position.x }}
    >
      <button
        onClick={() => {
          onArchive();
          onClose();
        }}
        disabled={!hasMessages || isGenerating}
        className={cn(
          "flex w-full items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors",
          hasMessages && !isGenerating
            ? "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
            : "text-slate-400 dark:text-slate-500 cursor-not-allowed",
        )}
        title={isGenerating ? "Cannot archive while generating" : !hasMessages ? "No messages to archive" : "Archive this session"}
      >
        <Archive className="h-3.5 w-3.5" />
        Archive session
      </button>
      {canClose && (
        <button
          onClick={() => {
            onCloseSession();
            onClose();
          }}
          disabled={isGenerating}
          className={cn(
            "flex w-full items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors",
            !isGenerating
              ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
              : "text-slate-400 dark:text-slate-500 cursor-not-allowed",
          )}
          title={isGenerating ? "Cannot close while generating" : "Close this session"}
        >
          <X className="h-3.5 w-3.5" />
          Close session
        </button>
      )}
    </div>
  );
}

export function SessionTabs({ onNewSession, onSessionArchived }: SessionTabsProps) {
  const sessions = useSessionStore((s) => s.sessions);
  const sessionOrder = useSessionStore((s) => s.sessionOrder);
  const activeSessionId = useSessionStore((s) => s.activeSessionId);
  const switchSession = useSessionStore((s) => s.switchSession);
  const closeSession = useSessionStore((s) => s.closeSession);
  const createSession = useSessionStore((s) => s.createSession);

  const [contextMenu, setContextMenu] = useState<{
    sessionId: string;
    position: { x: number; y: number };
  } | null>(null);

  const handleNewSession = useCallback(() => {
    createSession();
    onNewSession?.();
  }, [createSession, onNewSession]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, sessionId: string) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({
        sessionId,
        position: { x: e.clientX, y: e.clientY },
      });
    },
    [],
  );

  const handleArchiveSession = useCallback(
    async (sessionId: string) => {
      const session = sessions[sessionId];
      if (!session || session.messages.length === 0) return;

      const archiveId = await archiveSessionMessages(
        session.messages,
        session.title,
        undefined,
      );

      if (archiveId) {
        closeSession(sessionId);
        onSessionArchived?.(sessionId);
      }
    },
    [sessions, closeSession, onSessionArchived],
  );

  if (sessionOrder.length <= 1) {
    return null;
  }

  return (
    <>
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
        {sessionOrder.map((id) => {
          const session = sessions[id];
          if (!session) return null;

          const isActive = id === activeSessionId;
          const hasUnread = !isActive && session.unreadCount > 0;

          return (
            <button
              key={id}
              onClick={() => switchSession(id)}
              onContextMenu={(e) => handleContextMenu(e, id)}
              className={cn(
                "group relative flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-all min-w-0 max-w-[160px]",
                isActive
                  ? "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-sm border border-slate-200/80 dark:border-slate-700"
                  : "text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800/60 hover:text-slate-700 dark:hover:text-slate-200",
              )}
            >
              <StatusIcon status={session.status} />
              <span className="truncate">{session.title}</span>
              
              {hasUnread && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                  {session.unreadCount > 9 ? "9+" : session.unreadCount}
                </span>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleContextMenu(e, id);
                }}
                className={cn(
                  "ml-0.5 rounded p-0.5 transition-all",
                  isActive
                    ? "text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 dark:hover:text-slate-300"
                    : "opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300",
                )}
                title="Session options"
              >
                <MoreVertical className="h-3 w-3" />
              </button>
            </button>
          );
        })}

        <button
          onClick={handleNewSession}
          className="flex items-center justify-center h-6 w-6 rounded-md text-slate-400 hover:text-slate-600 hover:bg-white/80 dark:hover:bg-slate-800 dark:hover:text-slate-300 transition-all shrink-0"
          title="New session"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {contextMenu && sessions[contextMenu.sessionId] && (
        <SessionContextMenu
          session={sessions[contextMenu.sessionId]!}
          position={contextMenu.position}
          onClose={() => setContextMenu(null)}
          onArchive={() => handleArchiveSession(contextMenu.sessionId)}
          onCloseSession={() => closeSession(contextMenu.sessionId)}
          canClose={sessionOrder.length > 1}
        />
      )}
    </>
  );
}

export function SessionNotificationBadge() {
  const getTotalUnread = useSessionStore((s) => s.getTotalUnread);
  const totalUnread = getTotalUnread();

  if (totalUnread === 0) return null;

  return (
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
      {totalUnread > 99 ? "99+" : totalUnread}
    </span>
  );
}

export function useSessionNotifications() {
  React.useEffect(() => {
    const unsubscribe = useSessionStore.subscribe(
      (state) => state.sessions,
      (newSessions, prevSessions) => {
        const currentActive = useSessionStore.getState().activeSessionId;

        Object.entries(newSessions).forEach(([id, session]) => {
          const prevSession = prevSessions[id];
          
          if (
            id !== currentActive &&
            session.status === "completed" &&
            prevSession?.status === "generating"
          ) {
            if (typeof chrome !== "undefined" && chrome.notifications) {
              chrome.notifications.create({
                type: "basic",
                iconUrl: chrome.runtime.getURL("icon/128.png"),
                title: "AgentiX - Response Ready",
                message: `"${session.title}" has finished generating.`,
                priority: 1,
              });
            }
          }
        });
      },
    );

    return unsubscribe;
  }, []);
}
