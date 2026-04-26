"use client";

import * as React from "react";
import {
  ChevronDown,
  Monitor,
  Cpu,
  Cloud,
  Check,
  Loader2,
  CloudDownload,
  HardDrive,
  Trash2,
} from "lucide-react";
import { cn } from "../lib/utils";
import type { ModelEntry, QuantVariant } from "@agentix/inference";

export interface ModelDownloadRecord {
  status: "downloading" | "cached" | "error";
  progress: number;
  loaded: number;
  total: number;
  currentFile: string;
  error?: string;
}

interface ModelSelectorProps {
  models: ModelEntry[];
  selectedModelId?: string;
  selectedDtype?: string;
  loadedModelId?: string;
  onSelect: (modelId: string, dtype: string) => void;
  className?: string;
  /** Set of `${modelId}:${dtype}` keys that are cached */
  cachedKeys?: Set<string>;
  /** In-flight / cached download records keyed by `${modelId}:${dtype}` */
  downloadProgress?: Record<string, ModelDownloadRecord>;
  onDownload?: (model: ModelEntry, dtype: string) => void;
  onDeleteDownload?: (model: ModelEntry, dtype: string) => void;
}

const backendIcon = {
  webgpu: Monitor,
  wasm: Cpu,
  proxy: Cloud,
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function ModelSelector({
  models,
  selectedModelId,
  selectedDtype,
  loadedModelId,
  onSelect,
  className,
  cachedKeys,
  downloadProgress,
  onDownload,
  onDeleteDownload,
}: ModelSelectorProps) {
  const [open, setOpen] = React.useState(false);
  const selected = models.find((m) => m.id === selectedModelId);

  return (
    <div className={cn("relative", className)}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-1.5 text-sm hover:bg-muted transition-colors"
      >
        <span className="max-w-[160px] truncate font-medium">
          {selected?.displayName ?? "Select model…"}
        </span>
        {selected && (
          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary font-mono">
            {selectedDtype}
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground ml-auto" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-50 mt-1 w-80 rounded-lg border bg-popover shadow-lg overflow-hidden">
            <div className="max-h-[480px] overflow-y-auto p-1">
              {models.map((model) => (
                <div key={model.id} className="px-2 py-1">
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1 py-0.5">
                    {model.displayName}
                  </div>
                  {model.variants.map((variant: QuantVariant) => {
                    const key = `${model.id}:${variant.dtype}`;
                    const isSelected =
                      model.id === selectedModelId && variant.dtype === selectedDtype;
                    const isLoaded = model.id === loadedModelId;
                    const Icon = backendIcon[model.proxyEndpointKey ? "proxy" : "webgpu"];
                    const record = downloadProgress?.[key];
                    const isCached = cachedKeys?.has(key) || record?.status === "cached";
                    const isDownloading = record?.status === "downloading";
                    const isProxy = model.family === "proxy" || variant.dtype === "cloud";

                    return (
                      <div
                        key={variant.dtype}
                        className={cn(
                          "rounded-md px-2 py-2 transition-colors",
                          isSelected ? "bg-primary/10" : "hover:bg-muted",
                        )}
                      >
                            <div className="flex w-full items-center gap-2">
                              <button
                                onClick={() => {
                                  onSelect(model.id, variant.dtype);
                                  setOpen(false);
                                }}
                                className="flex flex-1 items-center gap-2 text-sm min-w-0"
                              >
                                <Icon className="h-3.5 w-3.5 shrink-0" />
                                <span
                                  className={cn(
                                    "font-mono text-xs",
                                    isSelected ? "text-primary" : "text-muted-foreground",
                                  )}
                                >
                                  {variant.dtype}
                                </span>
                                <span className="text-xs text-muted-foreground ml-auto">
                                  {variant.sizeGB > 0 ? `${variant.sizeGB}GB` : ""}
                                </span>
                                {!isProxy && isLoaded && <Check className="h-3.5 w-3.5 text-green-500 shrink-0" />}
                                {variant.recommended && !isLoaded && !isProxy && (
                                  <span className="text-[10px] text-amber-600 dark:text-amber-400 shrink-0">
                                    rec.
                                  </span>
                                )}
                              </button>

                              {/* Download / cache controls skipped for proxy models */}
                              {!isProxy && (
                                isDownloading ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
                                ) : isCached ? (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <HardDrive className="h-3.5 w-3.5 text-green-500" />
                                    {onDeleteDownload && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onDeleteDownload(model, variant.dtype);
                                        }}
                                        title="Delete cached model"
                                        className="rounded p-0.5 hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  onDownload && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDownload(model, variant.dtype);
                                      }}
                                      title="Download model for offline use"
                                      className="rounded p-0.5 hover:bg-primary/20 text-muted-foreground hover:text-primary transition-colors shrink-0"
                                    >
                                      <CloudDownload className="h-3.5 w-3.5" />
                                    </button>
                                  )
                                )
                              )}
                            </div>

                        {/* Progress bar */}
                        {isDownloading && record && (
                          <div className="mt-1.5 space-y-0.5">
                            <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full bg-primary transition-all duration-200"
                                style={{ width: `${Math.round(record.progress * 100)}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[10px] text-muted-foreground">
                              <span className="truncate max-w-[140px]">{record.currentFile}</span>
                              <span className="shrink-0 ml-1">
                                {record.total > 0
                                  ? `${formatBytes(record.loaded)} / ${formatBytes(record.total)}`
                                  : formatBytes(record.loaded)}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Error */}
                        {record?.status === "error" && (
                          <div className="mt-1 text-[10px] text-destructive truncate">
                            {record.error}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
