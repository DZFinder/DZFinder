import React, { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { cn } from "@agentix/ui";
import type { AppNotification } from "../store/appStore";

interface Props {
  notifications: AppNotification[];
  onClickNotification: (notification: AppNotification) => void;
  onClearAll: () => void;
}

export function NotificationMenu({ notifications, onClickNotification, onClearAll }: Props) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div className="relative" ref={menuRef}>
      {/* Bell button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative rounded-full p-1.5 transition-colors",
          open
            ? "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400"
            : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-300",
        )}
        title="Notifications"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-xl dark:bg-slate-900 dark:border-slate-700 z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Notifications
              {unreadCount > 0 && (
                <span className="ml-1.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-[10px] font-bold px-1.5 py-0.5">
                  {unreadCount} new
                </span>
              )}
            </span>
            {notifications.length > 0 && (
              <button
                onClick={() => { onClearAll(); setOpen(false); }}
                className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                title="Clear all notifications"
              >
                <CheckCheck className="h-3 w-3" />
                Clear all
              </button>
            )}
          </div>

          {/* List */}
          {notifications.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-slate-400 dark:text-slate-500">
              <Bell className="h-6 w-6 mx-auto mb-2 opacity-30" />
              No notifications yet
            </div>
          ) : (
            <ul className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => { onClickNotification(n); setOpen(false); }}
                    className={cn(
                      "w-full text-left px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors group",
                      !n.read && "bg-blue-50/40 dark:bg-blue-950/20",
                    )}
                    title="Click to ask the AI to explain this notification"
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Type dot */}
                      <span
                        className={cn(
                          "mt-1.5 h-1.5 w-1.5 rounded-full shrink-0",
                          n.type === "success" && "bg-green-400",
                          n.type === "error" && "bg-red-400",
                          n.type === "warning" && "bg-amber-400",
                          n.type === "info" && "bg-blue-400",
                        )}
                      />
                      <div className="flex-1 min-w-0">
                        <p
                          className={cn(
                            "text-xs font-medium truncate leading-snug",
                            !n.read
                              ? "text-slate-800 dark:text-slate-200"
                              : "text-slate-500 dark:text-slate-400",
                          )}
                        >
                          {n.title}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 line-clamp-2 leading-tight">
                          {n.description}
                        </p>
                        <p className="text-[10px] text-blue-400 dark:text-blue-500 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          Click to explain →
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-300 dark:text-slate-600 shrink-0 mt-0.5 tabular-nums">
                        {formatRelativeTime(n.timestamp)}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  return `${Math.floor(diff / 86_400_000)}d`;
}
