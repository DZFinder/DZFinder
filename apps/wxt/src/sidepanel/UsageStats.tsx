import React from "react";
import { DollarSign, Leaf, Calendar, BarChart2 } from "lucide-react";
import { useUsageStats } from "../store/usageStore";
import type { DayStats } from "../store/usageStore";

function formatCost(usd: number): string {
  if (usd === 0) return "$0.00";
  if (usd < 0.01) return `~$${usd.toFixed(4)}`;
  if (usd < 1) return `~$${usd.toFixed(3)}`;
  return `~$${usd.toFixed(2)}`;
}

function formatCO2(g: number): string {
  if (g === 0) return "~0 g";
  if (g < 0.001) return "~<0.001 g";
  if (g < 1) return `~${(g * 1000).toFixed(0)} mg`;
  if (g < 1000) return `~${g.toFixed(1)} g`;
  return `~${(g / 1000).toFixed(2)} kg`;
}

function formatTokens(n: number): string {
  if (n === 0) return "0";
  if (n < 1_000) return `${n}`;
  if (n < 1_000_000) return `${(n / 1_000).toFixed(1)}k`;
  return `${(n / 1_000_000).toFixed(2)}M`;
}

function StatCard({ stats, label, icon }: { stats: DayStats; label: string; icon: React.ReactNode }) {
  const totalTokens = stats.inputTokens + stats.outputTokens;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          {icon}
          <span className="text-xs font-medium">{label}</span>
        </div>
        <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
          {stats.calls} call{stats.calls !== 1 ? "s" : ""} · {formatTokens(totalTokens)} tok
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40 px-3 py-2">
          <DollarSign className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
            {formatCost(stats.costUSD)}
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-100 dark:border-green-900/40 px-3 py-2">
          <Leaf className="h-3.5 w-3.5 shrink-0 text-green-600 dark:text-green-400" />
          <span className="text-xs font-semibold text-green-700 dark:text-green-400 tabular-nums">
            {formatCO2(stats.co2g)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function UsageStats() {
  const stats = useUsageStats();

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
        Usage Statistics
      </p>
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/50">
        {stats ? (
          <>
            <StatCard
              stats={stats.today}
              label="Today"
              icon={<Calendar className="h-3.5 w-3.5" />}
            />
            <div className="border-t border-slate-200/60 dark:border-slate-700" />
            <StatCard
              stats={stats.yearTotal}
              label={`${new Date().getFullYear()} Total`}
              icon={<BarChart2 className="h-3.5 w-3.5" />}
            />
            <p className="text-[9px] text-slate-400 dark:text-slate-600 text-center leading-relaxed">
              Cost &amp; CO₂ are estimates based on public retail pricing and energy models.
            </p>
          </>
        ) : (
          <div className="flex items-center justify-center py-3 text-xs text-slate-400">
            Loading…
          </div>
        )}
      </div>
    </div>
  );
}
