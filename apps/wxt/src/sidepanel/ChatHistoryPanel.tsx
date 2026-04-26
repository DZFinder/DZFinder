import React, { useEffect, useState, useCallback } from "react";
import { History, Trash2, MessageSquare, X, ChevronRight } from "lucide-react";
import { cn } from "@agentix/ui";
import type { ArchivedChat } from "../store/chatHistoryStore";
import { loadChatIndex, loadArchivedChat, deleteArchivedChat } from "../store/chatHistoryStore";
import type { ChatBubbleMessage } from "@agentix/ui";

interface ChatHistoryPanelProps {
  open: boolean;
  onClose: () => void;
  onRestoreChat: (messages: ChatBubbleMessage[]) => void;
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function ChatHistoryPanel({ open, onClose, onRestoreChat }: ChatHistoryPanelProps) {
  const [chats, setChats] = useState<ArchivedChat[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const index = await loadChatIndex();
      console.log(`[AgentiX] UI refresh: found ${index.length} archived chats`);
      setChats(index);
    } catch (e) {
      console.error("[AgentiX] UI refresh failed:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      console.log("[AgentiX] ChatHistoryPanel opened, refreshing...");
      void refresh();
    }
  }, [open, refresh]);

  const handleRestore = useCallback(async (chat: ArchivedChat) => {
    const messages = await loadArchivedChat(chat.id);
    onRestoreChat(messages);
    onClose();
  }, [onRestoreChat, onClose]);

  const handleDelete = useCallback(async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteArchivedChat(id);
    setChats((prev) => prev.filter((c) => c.id !== id));
  }, []);

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <History className="h-4 w-4 text-slate-400" />
            Chat History
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <p className="px-4 py-6 text-xs text-slate-400 text-center">Loading…</p>
          )}
          {!loading && chats.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <MessageSquare className="h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-400 dark:text-slate-500">No saved chats yet.</p>
              <p className="text-xs text-slate-300 dark:text-slate-600">
                Start a conversation and click "New Chat" to archive it here.
              </p>
            </div>
          )}
          {!loading && chats.map((chat) => (
            <button
              key={chat.id}
              onClick={() => void handleRestore(chat)}
              className={cn(
                "group w-full flex items-start gap-3 px-4 py-3 text-left border-b border-slate-100 dark:border-slate-800",
                "hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors",
              )}
            >
              <MessageSquare className="h-4 w-4 mt-0.5 shrink-0 text-slate-300 dark:text-slate-600 group-hover:text-amber-400 transition-colors" />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-200 truncate">
                  {chat.title}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-1.5">
                  {formatRelativeTime(chat.updatedAt)}
                  {chat.modelId && (
                    <>
                      <span>·</span>
                      <span className="truncate max-w-[100px]">{chat.modelId}</span>
                    </>
                  )}
                  <span>·</span>
                  <span>{chat.messageCount} msgs</span>
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={(e) => void handleDelete(e, chat.id)}
                  className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-300 hover:text-red-500 dark:text-slate-600 dark:hover:text-red-400 transition-all"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 transition-colors" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
