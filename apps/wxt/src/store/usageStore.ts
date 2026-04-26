import { useState, useEffect } from "react";
import type { ProviderMetrics } from "@agentix/inference";
import { estimateCost, estimateCO2g } from "@agentix/inference";

const STORAGE_KEY = "agentix-usage-stats";

export interface DayStats {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  costUSD: number;
  co2g: number;
}

/** Keyed by "YYYY-MM-DD" */
export type UsageRecord = Record<string, DayStats>;

export interface UsageStats {
  today: DayStats;
  yearTotal: DayStats;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10); // "2026-04-26"
}

function yearPrefix(): string {
  return new Date().getFullYear().toString(); // "2026"
}

function emptyDay(): DayStats {
  return { calls: 0, inputTokens: 0, outputTokens: 0, costUSD: 0, co2g: 0 };
}

/** Call this whenever a generation completes. Persists stats to chrome.storage.local. */
export async function recordUsage(metrics: ProviderMetrics): Promise<void> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const record: UsageRecord = (result[STORAGE_KEY] as UsageRecord) ?? {};

  const key = todayKey();
  const day = record[key] ?? emptyDay();

  const cost =
    metrics.modelId && metrics.inputTokens != null && metrics.outputTokens != null
      ? (estimateCost(metrics.modelId, metrics.inputTokens, metrics.outputTokens) ?? 0)
      : 0;

  const co2 =
    metrics.modelId && metrics.totalTokens != null
      ? (estimateCO2g(metrics.modelId, metrics.totalTokens) ?? 0)
      : 0;

  record[key] = {
    calls: day.calls + 1,
    inputTokens: day.inputTokens + (metrics.inputTokens ?? 0),
    outputTokens: day.outputTokens + (metrics.outputTokens ?? 0),
    costUSD: day.costUSD + cost,
    co2g: day.co2g + co2,
  };

  await chrome.storage.local.set({ [STORAGE_KEY]: record });
}

/** React hook — returns today + year-to-date totals, reactive to storage changes. */
export function useUsageStats(): UsageStats | null {
  const [stats, setStats] = useState<UsageStats | null>(null);

  useEffect(() => {
    async function load() {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      const record: UsageRecord = (result[STORAGE_KEY] as UsageRecord) ?? {};

      const todayK = todayKey();
      const yearK = yearPrefix();

      const today = record[todayK] ?? emptyDay();

      const yearTotal = Object.entries(record)
        .filter(([k]) => k.startsWith(yearK))
        .reduce(
          (acc, [, v]) => ({
            calls: acc.calls + v.calls,
            inputTokens: acc.inputTokens + v.inputTokens,
            outputTokens: acc.outputTokens + v.outputTokens,
            costUSD: acc.costUSD + v.costUSD,
            co2g: acc.co2g + v.co2g,
          }),
          emptyDay(),
        );

      setStats({ today, yearTotal });
    }

    load();

    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === "local" && STORAGE_KEY in changes) {
        load();
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  return stats;
}
