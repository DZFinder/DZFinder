"use client";

import * as React from "react";
import { Zap, Clock, DollarSign, Leaf } from "lucide-react";
import { cn } from "../lib/utils";
import type { ProviderMetrics } from "@agentix/inference";
import { estimateCost, estimateCO2g } from "@agentix/inference";

interface TpsWidgetProps {
  metrics: Partial<ProviderMetrics>;
  className?: string;
}

function formatTps(tps: number): string {
  if (tps >= 1_000_000) return `${(tps / 1_000_000).toFixed(1)}M`;
  if (tps >= 1_000) return `${(tps / 1_000).toFixed(1)}k`;
  return tps.toFixed(1);
}

function formatCost(usd: number): string {
  if (usd < 0.000_01) return "<$0.00001";
  if (usd < 0.01) return `$${usd.toFixed(5)}`;
  if (usd < 1) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(3)}`;
}

function formatCO2(g: number): string {
  if (g < 0.001) return "~<1μg CO₂";
  if (g < 1) return `~${(g * 1000).toFixed(0)}mg CO₂`;
  return `~${g.toFixed(2)}g CO₂`;
}

/**
 * Live tokens-per-second + estimated cost display.
 */
export function TpsWidget({ metrics, className }: TpsWidgetProps) {
  if (!metrics.tps && !metrics.loadTimeMs) return null;

  const cost =
    metrics.modelId && metrics.inputTokens != null && metrics.outputTokens != null
      ? estimateCost(metrics.modelId, metrics.inputTokens, metrics.outputTokens)
      : null;

  const co2 =
    metrics.modelId && metrics.totalTokens != null
      ? estimateCO2g(metrics.modelId, metrics.totalTokens)
      : null;

  return (
    <div
      className={cn(
        "flex flex-nowrap items-center gap-1.5 text-xs text-muted-foreground font-mono overflow-x-auto",
        className,
      )}
    >
      {metrics.tps != null && metrics.tps > 0 && (
        <span className="flex items-center gap-0.5 whitespace-nowrap">
          <Zap className="h-3 w-3" />
          {formatTps(metrics.tps)} tok/s
        </span>
      )}
      {cost != null ? (
        <span
          className="flex items-center gap-0.5 whitespace-nowrap rounded bg-amber-50 dark:bg-amber-950/30 px-1 py-0.5 text-amber-700 dark:text-amber-400 font-semibold"
          title={`~${formatCost(cost)} estimated from public retail pricing`}
        >
          <DollarSign className="h-3 w-3" />
          {formatCost(cost)}
        </span>
      ) : metrics.backend === "proxy" ? (
        <span className="rounded bg-muted px-1 py-0.5">Proxy</span>
      ) : null}
      {co2 != null && (
        <span
          className="flex items-center gap-0.5 whitespace-nowrap rounded bg-green-50 dark:bg-green-950/30 px-1 py-0.5 text-green-700 dark:text-green-400 font-semibold"
          title="Approximate CO₂ from model energy use, PUE 1.2, ~0.4 kg CO₂/kWh"
        >
          <Leaf className="h-3 w-3" />
          {formatCO2(co2)}
        </span>
      )}
      {metrics.loadTimeMs != null && metrics.loadTimeMs > 0 && (
        <span className="flex items-center gap-0.5 whitespace-nowrap">
          <Clock className="h-3 w-3" />
          {(metrics.loadTimeMs / 1000).toFixed(1)}s
        </span>
      )}
    </div>
  );
}
