"use client";

import React, { useEffect, useState } from "react";
import { X, Check, Bold, Eye, Sun, Moon, Monitor, Radio } from "lucide-react";
import { cn } from "@agentix/ui";
import type { ModelEntry } from "@agentix/inference";
import { UsageStats } from "./UsageStats";
import type { Theme } from "../store/appStore";

const FONT_SIZE_MIN = 75;
const FONT_SIZE_MAX = 150;
const FONT_SIZE_DEFAULT = 100;

export interface VisionModelEntry {
  id: string;
  displayName: string;
  description: string;
}

export const VISION_MODEL_LIST: VisionModelEntry[] = [
  {
    id: "claude-opus-4-5",
    displayName: "Claude Opus 4.5",
    description: "High-accuracy vision, strong at charts & scanned docs",
  },
  {
    id: "claude-opus-4-6",
    displayName: "Claude Opus 4.6",
    description: "Latest Opus — improved layout understanding",
  },
];

export interface SummaryModelEntry {
  id: string;
  displayName: string;
  description: string;
}

export const SUMMARY_MODEL_LIST: SummaryModelEntry[] = [
  {
    id: "claude-sonnet-4-20250514",
    displayName: "Claude Sonnet 4",
    description: "Fast, balanced — ideal for meeting summaries",
  },
  {
    id: "claude-opus-4-5",
    displayName: "Claude Opus 4.5",
    description: "Higher quality, detailed summaries",
  },
  {
    id: "gpt-4o",
    displayName: "GPT-4o",
    description: "OpenAI flagship — comprehensive summaries",
  },
];

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  models: ModelEntry[];
  currentModelId: string;
  currentVisionModelId: string;
  currentSummaryModelId: string;
  fontSize: number;
  fontBold: boolean;
  theme: Theme;
  onSave: (modelId: string, visionModelId: string, summaryModelId: string, fontSize: number, fontBold: boolean, theme: Theme) => void;
}

const THEME_OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function SettingsDrawer({
  open,
  onClose,
  models,
  currentModelId,
  currentVisionModelId,
  currentSummaryModelId,
  fontSize,
  fontBold,
  theme,
  onSave,
}: SettingsDrawerProps) {
  const [draftModelId, setDraftModelId] = useState(currentModelId);
  const [draftVisionModelId, setDraftVisionModelId] = useState(currentVisionModelId);
  const [draftSummaryModelId, setDraftSummaryModelId] = useState(currentSummaryModelId);
  const [draftFontSize, setDraftFontSize] = useState(fontSize);
  const [draftBold, setDraftBold] = useState(fontBold);
  const [draftTheme, setDraftTheme] = useState<Theme>(theme);

  useEffect(() => {
    if (open) {
      setDraftModelId(currentModelId);
      setDraftVisionModelId(currentVisionModelId);
      setDraftSummaryModelId(currentSummaryModelId);
      setDraftFontSize(fontSize);
      setDraftBold(fontBold);
      setDraftTheme(theme);
    }
  }, [open, currentModelId, currentVisionModelId, currentSummaryModelId, fontSize, fontBold, theme]);

  const displayedModels = models.filter(
    (m) => m.task === "llm" || m.task === "reasoning",
  );

  return (
    <div
      className={cn(
        "overflow-hidden transition-all duration-300 ease-in-out shrink-0",
        open ? "max-h-[760px]" : "max-h-0",
      )}
    >
      <div className="border-b border-slate-200/60 bg-white/95 dark:bg-slate-900/95 dark:border-slate-800 px-4 py-4 flex flex-col gap-4 backdrop-blur-md">
        {/* Header row */}
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 tracking-tight">
            Settings
          </h2>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Model selection */}
        <div className="flex flex-col gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Model
          </p>
          <div className="flex flex-col gap-1.5 max-h-[160px] overflow-y-auto pr-0.5">
            {displayedModels.map((model) => {
              const selected = draftModelId === model.id;
              return (
                <button
                  key={model.id}
                  onClick={() => setDraftModelId(model.id)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-all border",
                    selected
                      ? "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-300"
                      : "bg-slate-50/80 border-slate-200/50 text-slate-600 hover:bg-slate-100 hover:border-slate-300 dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                      selected
                        ? "border-blue-500 bg-blue-500"
                        : "border-slate-300 dark:border-slate-600",
                    )}
                  >
                    {selected && <Check className="h-2.5 w-2.5 text-white" />}
                  </span>
                  <span className="font-medium">{model.displayName}</span>
                  {model.supportsReasoning && (
                    <span className="ml-auto rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                      reasoning
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Vision Model selection */}
        <div className="flex flex-col gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
            <Eye className="h-3 w-3" />
            Vision Model
          </p>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 -mt-1">
            Used for images, PDFs, and DOCX files with charts or embedded visuals.
          </p>
          <div className="flex flex-col gap-1.5">
            {VISION_MODEL_LIST.map((vm) => {
              const selected = draftVisionModelId === vm.id;
              return (
                <button
                  key={vm.id}
                  onClick={() => setDraftVisionModelId(vm.id)}
                  className={cn(
                    "flex items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-all border",
                    selected
                      ? "bg-violet-50 border-violet-200 text-violet-700 dark:bg-violet-950/40 dark:border-violet-800 dark:text-violet-300"
                      : "bg-slate-50/80 border-slate-200/50 text-slate-600 hover:bg-slate-100 hover:border-slate-300 dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors mt-0.5",
                      selected
                        ? "border-violet-500 bg-violet-500"
                        : "border-slate-300 dark:border-slate-600",
                    )}
                  >
                    {selected && <Check className="h-2.5 w-2.5 text-white" />}
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="font-medium leading-tight">{vm.displayName}</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight mt-0.5">{vm.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary Model selection */}
        <div className="flex flex-col gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
            <Radio className="h-3 w-3" />
            Summary Model
          </p>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 -mt-1">
            Used for generating meeting transcription summaries.
          </p>
          <div className="flex flex-col gap-1.5">
            {SUMMARY_MODEL_LIST.map((sm) => {
              const selected = draftSummaryModelId === sm.id;
              return (
                <button
                  key={sm.id}
                  onClick={() => setDraftSummaryModelId(sm.id)}
                  className={cn(
                    "flex items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-all border",
                    selected
                      ? "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300"
                      : "bg-slate-50/80 border-slate-200/50 text-slate-600 hover:bg-slate-100 hover:border-slate-300 dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors mt-0.5",
                      selected
                        ? "border-rose-500 bg-rose-500"
                        : "border-slate-300 dark:border-slate-600",
                    )}
                  >
                    {selected && <Check className="h-2.5 w-2.5 text-white" />}
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="font-medium leading-tight">{sm.displayName}</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight mt-0.5">{sm.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Text size slider */}
        <div className="flex flex-col gap-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Text Size
          </p>

          {/* Slider + number */}
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-slate-400 shrink-0">A</span>
            <input
              type="range"
              min={FONT_SIZE_MIN}
              max={FONT_SIZE_MAX}
              step={5}
              value={draftFontSize}
              onChange={(e) => setDraftFontSize(Number(e.target.value))}
              className="flex-1 h-1.5 cursor-pointer accent-blue-600"
            />
            <span className="text-[18px] text-slate-400 shrink-0 leading-none">A</span>
            <span className="w-10 rounded-lg border border-slate-200 bg-slate-50 py-0.5 text-center text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
              {draftFontSize}%
            </span>
            {draftFontSize !== FONT_SIZE_DEFAULT && (
              <button
                onClick={() => setDraftFontSize(FONT_SIZE_DEFAULT)}
                className="text-[10px] text-blue-500 hover:underline shrink-0"
                title="Reset to default"
              >
                Reset
              </button>
            )}
          </div>

          {/* Live preview word */}
          <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/50">
            <span className="text-[10px] text-slate-400 shrink-0 uppercase tracking-wider">Preview</span>
            <span
              style={{
                fontSize: `${draftFontSize}%`,
                fontWeight: draftBold ? 700 : 400,
                lineHeight: 1.4,
                transition: "font-size 0.15s, font-weight 0.1s",
              }}
              className="text-slate-700 dark:text-slate-200"
            >
              The quick brown fox jumps over the lazy dog.
            </span>
          </div>
        </div>

        {/* Bold toggle */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <Bold className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Bold text</span>
          </div>
          <button
            role="switch"
            aria-checked={draftBold}
            onClick={() => setDraftBold((v) => !v)}
            className={cn(
              "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none",
              draftBold ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700",
            )}
          >
            <span
              className={cn(
                "pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
                draftBold ? "translate-x-4" : "translate-x-0",
              )}
            />
          </button>
        </div>

        {/* Theme selector */}
        <div className="flex flex-col gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Theme
          </p>
          <div className="flex gap-1.5">
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = draftTheme === option.value;
              return (
                <button
                  key={option.value}
                  onClick={() => setDraftTheme(option.value)}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-all border",
                    selected
                      ? "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-300"
                      : "bg-slate-50/80 border-slate-200/50 text-slate-600 hover:bg-slate-100 hover:border-slate-300 dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Save button */}
        <button
          onClick={() => onSave(draftModelId, draftVisionModelId, draftSummaryModelId, draftFontSize, draftBold, draftTheme)}
          className="w-full rounded-xl bg-blue-600 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.98] transition-all"
        >
          Save &amp; Apply
        </button>

        {/* Usage statistics */}
        <UsageStats />
      </div>
    </div>
  );
}
