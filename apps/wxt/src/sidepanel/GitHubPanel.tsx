"use client";

import React, { useState, useCallback, useEffect, useMemo } from "react";
import { Github, ChevronDown, ChevronRight, Loader2, FileText, AlertCircle, Key } from "lucide-react";
import { cn } from "@agentix/ui";
import { fetchRepoTree, fetchFileContent } from "../github/api";
import type { GitHubTreeItem } from "../github/api";

const PAT_STORAGE_KEY = "agentix-github-pat";
/** Hard cap to avoid flooding the model context (~200 KB of text) */
const MAX_TOTAL_BYTES = 200_000;

interface GitHubPanelProps {
  owner: string;
  repo: string;
  /** Called with the assembled file content so the caller can inject it into the chat. */
  onInjectContext: (content: string) => void;
}

export function GitHubPanel({ owner, repo, onInjectContext }: GitHubPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [pat, setPat] = useState("");
  const [showPatInput, setShowPatInput] = useState(false);
  const [tree, setTree] = useState<GitHubTreeItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [injecting, setInjecting] = useState(false);

  // Restore PAT from storage on mount
  useEffect(() => {
    chrome.storage.local
      .get(PAT_STORAGE_KEY)
      .then((res) => {
        const stored = res[PAT_STORAGE_KEY] as string | undefined;
        if (stored) setPat(stored);
      })
      .catch(() => {});
  }, []);

  // Reset panel state when the repo changes
  useEffect(() => {
    setTree(null);
    setSelected(new Set());
    setFilter("");
    setError(null);
  }, [owner, repo]);

  const savePat = useCallback((value: string) => {
    setPat(value);
    // Use local (not sync) storage — PATs are credentials and must not be uploaded to Google’s cloud
    chrome.storage.local.set({ [PAT_STORAGE_KEY]: value }).catch(() => {});
  }, []);

  const loadTree = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelected(new Set());
    try {
      const items = await fetchRepoTree(owner, repo, pat || undefined);
      setTree(items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load repo tree");
    } finally {
      setLoading(false);
    }
  }, [owner, repo, pat]);

  const blobs = useMemo(() => {
    if (!tree) return [];
    return tree.filter((item) => item.type === "blob");
  }, [tree]);

  const filteredBlobs = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return blobs;
    return blobs.filter((b) => b.path.toLowerCase().includes(q));
  }, [blobs, filter]);

  const toggleAll = useCallback(() => {
    setSelected((prev) =>
      prev.size === filteredBlobs.length
        ? new Set()
        : new Set(filteredBlobs.map((b) => b.path)),
    );
  }, [filteredBlobs]);

  const toggleFile = useCallback((path: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const injectSelected = useCallback(async () => {
    if (selected.size === 0) return;
    setInjecting(true);
    try {
      const parts: string[] = [`# GitHub Repo: ${owner}/${repo}\n`];
      let totalBytes = 0;

      for (const path of selected) {
        try {
          const content = await fetchFileContent(owner, repo, path, pat || undefined);
          const chunk = `\n## ${path}\n\`\`\`\n${content}\n\`\`\`\n`;
          totalBytes += chunk.length;
          if (totalBytes > MAX_TOTAL_BYTES) {
            parts.push(
              `\n<!-- Size limit reached: ${path} and remaining files were omitted. Select fewer files. -->`,
            );
            break;
          }
          parts.push(chunk);
        } catch {
          parts.push(`\n<!-- Could not fetch: ${path} -->`);
        }
      }

      onInjectContext(parts.join(""));
    } finally {
      setInjecting(false);
    }
  }, [selected, owner, repo, pat, onInjectContext]);

  return (
    <div className="border-b border-slate-200/60 dark:border-slate-800 shrink-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm">
      {/* Collapse toggle */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
      >
        <Github className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        <span className="flex-1 text-left truncate font-mono">
          {owner}/{repo}
        </span>
        <span className="text-[10px] text-slate-400 mr-0.5">Repo</span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        )}
      </button>

      {/* Expanded body */}
      {expanded && (
        <div className="px-3 pb-3 flex flex-col gap-2">
          {/* PAT toggle */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowPatInput((v) => !v)}
              className={cn(
                "flex items-center gap-1 text-[11px] transition-colors",
                pat
                  ? "text-green-600 dark:text-green-400"
                  : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300",
              )}
              title="GitHub Personal Access Token — raises rate limit from 60 to 5,000 req/hr and enables private repos"
            >
              <Key className="h-3 w-3" />
              {pat ? "Token set" : "Add token (optional)"}
            </button>
          </div>

          {showPatInput && (
            <input
              type="password"
              value={pat}
              onChange={(e) => savePat(e.target.value)}
              placeholder="GitHub PAT (ghp_…)"
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          )}

          {/* Load tree button */}
          {!tree && !loading && (
            <button
              onClick={loadTree}
              className="flex items-center justify-center gap-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 font-medium transition-colors"
            >
              <Github className="h-3.5 w-3.5" />
              Load file tree
            </button>
          )}

          {loading && (
            <div className="flex items-center justify-center gap-2 py-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Fetching tree…
            </div>
          )}

          {error && (
            <div className="flex items-start gap-1.5 rounded-md bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-2 py-1.5 text-xs text-red-600 dark:text-red-400">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {tree && (
            <>
              {/* Filter + select-all */}
              <div className="flex items-center gap-1.5">
                <input
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder={`Filter ${blobs.length} files…`}
                  className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
                <button
                  onClick={toggleAll}
                  className="text-[11px] text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 whitespace-nowrap font-medium"
                >
                  {selected.size === filteredBlobs.length && filteredBlobs.length > 0
                    ? "Deselect all"
                    : "Select all"}
                </button>
              </div>

              {/* File list */}
              <div className="max-h-48 overflow-y-auto rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                {filteredBlobs.length === 0 ? (
                  <p className="px-2 py-3 text-center text-xs text-slate-400">No files match</p>
                ) : (
                  filteredBlobs.map((item) => (
                    <label
                      key={item.path}
                      className="flex cursor-pointer items-start gap-2 px-2 py-1 text-xs hover:bg-slate-50 dark:hover:bg-slate-700/50"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(item.path)}
                        onChange={() => toggleFile(item.path)}
                        className="mt-0.5 h-3 w-3 shrink-0 accent-blue-600"
                      />
                      <FileText className="h-3 w-3 shrink-0 mt-0.5 text-slate-400" />
                      <span
                        className="truncate text-slate-700 dark:text-slate-300 font-mono"
                        title={item.path}
                      >
                        {item.path}
                      </span>
                      {item.size !== undefined && (
                        <span className="ml-auto shrink-0 text-[10px] text-slate-400">
                          {item.size > 1024
                            ? `${(item.size / 1024).toFixed(1)}k`
                            : `${item.size}b`}
                        </span>
                      )}
                    </label>
                  ))
                )}
              </div>

              {/* Inject button */}
              <button
                onClick={injectSelected}
                disabled={selected.size === 0 || injecting}
                className="flex items-center justify-center gap-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs px-3 py-1.5 font-medium transition-colors"
              >
                {injecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {injecting
                  ? "Fetching files…"
                  : `Add ${selected.size > 0 ? selected.size : ""} file${selected.size !== 1 ? "s" : ""} to context`}
              </button>

              {/* Reload */}
              <button
                onClick={() => {
                  setTree(null);
                  setSelected(new Set());
                  setFilter("");
                  setError(null);
                }}
                className="text-[11px] text-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                ↺ Reload tree
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
