"use client";

import * as React from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  type TooltipProps,
} from "recharts";
import { cn } from "../lib/utils";

// ─── Public data shape (matches what PyBaMMAgent embeds in the code block) ───

export interface SimulationChartData {
  model: string;
  parameter_set: string;
  n_steps: number;
  time_h: number[];
  voltage_V: number[];
  current_A: number[];
  temperature_C: number[] | null;
}

// ─── Internal point shape ─────────────────────────────────────────────────────

interface DataPoint {
  t: number;
  v: number;
  i: number;
  temp?: number;
}

// ─── Custom tooltip ───────────────────────────────────────────────────────────

const SERIES_META: Record<string, { label: string; unit: string; color: string }> = {
  v:    { label: "Voltage",     unit: "V",  color: "#2563eb" },
  i:    { label: "Current",     unit: "A",  color: "#16a34a" },
  temp: { label: "Temperature", unit: "°C", color: "#dc2626" },
};

function CustomTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 shadow-lg text-[13px]">
      <p className="text-slate-500 dark:text-slate-400 mb-1.5 font-medium">t = {label} h</p>
      {payload.map((entry) => {
        const meta = SERIES_META[entry.dataKey as string];
        return (
          <p key={entry.dataKey} style={{ color: meta?.color ?? entry.color }} className="font-mono">
            {meta?.label ?? entry.dataKey}: <strong>{Number(entry.value).toFixed(4)}</strong> {meta?.unit ?? ""}
          </p>
        );
      })}
    </div>
  );
}

// ─── Single synced panel ──────────────────────────────────────────────────────

interface PanelProps {
  data: DataPoint[];
  dataKey: keyof Omit<DataPoint, "t">;
  yLabel: string;
  color: string;
  syncId: string;
  showXLabel: boolean;
  yDomain?: [number | "auto", number | "auto"];
  unit: string;
}

function Panel({ data, dataKey, yLabel, color, syncId, showXLabel, yDomain, unit }: PanelProps) {
  const tickFormatter = (v: number) => Number(v.toFixed(3)).toString();

  return (
    <div className="w-full" style={{ height: 170 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          syncId={syncId}
          margin={{ top: 8, right: 16, left: 8, bottom: showXLabel ? 24 : 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.08} />
          <XAxis
            dataKey="t"
            tick={{ fontSize: 11 }}
            tickFormatter={tickFormatter}
            label={
              showXLabel
                ? { value: "Time (h)", position: "insideBottom", offset: -4, fontSize: 11 }
                : undefined
            }
          />
          <YAxis
            domain={yDomain ?? ["auto", "auto"]}
            tick={{ fontSize: 11 }}
            tickFormatter={tickFormatter}
            width={62}
            label={{
              value: `${yLabel} (${unit})`,
              angle: -90,
              position: "insideLeft",
              offset: 12,
              fontSize: 11,
            }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            dot={false}
            strokeWidth={1.8}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function SimulationChart({ data }: { data: SimulationChartData }) {
  const syncId = React.useId();

  const points = React.useMemo<DataPoint[]>(() => {
    const n = data.time_h.length;
    return Array.from({ length: n }, (_, i) => {
      const t = parseFloat((data.time_h[i] as number).toFixed(4));
      const v = parseFloat((data.voltage_V[i] as number).toFixed(4));
      const curr = parseFloat((data.current_A[i] as number).toFixed(4));
      const tempRaw = data.temperature_C != null ? data.temperature_C[i] as number : undefined;
      return {
        t,
        v,
        i: curr,
        ...(tempRaw != null ? { temp: parseFloat(tempRaw.toFixed(2)) } : {}),
      };
    });
  }, [data]);

  const hasTemp = data.temperature_C != null;

  return (
    <div
      className={cn(
        "my-8 rounded-[1.5rem] border border-slate-200/80 dark:border-slate-700",
        "bg-white dark:bg-slate-900 shadow-sm overflow-hidden",
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3 px-6 pt-5 pb-3 border-b border-slate-100 dark:border-slate-800">
        <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          PyBaMM Simulation
        </span>
        <span className="rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2.5 py-0.5 text-xs font-medium">
          {data.model}
        </span>
        <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-0.5 text-xs font-medium">
          {data.parameter_set}
        </span>
        <span className="ml-auto text-xs text-slate-400 dark:text-slate-500 tabular-nums">
          {data.n_steps} steps · {data.time_h.length.toLocaleString()} data points
        </span>
      </div>

      {/* Charts */}
      <div className="px-4 py-4 flex flex-col gap-1">
        <Panel
          data={points}
          dataKey="v"
          yLabel="Voltage"
          unit="V"
          color="#2563eb"
          syncId={syncId}
          showXLabel={!hasTemp && true}
        />
        <Panel
          data={points}
          dataKey="i"
          yLabel="Current"
          unit="A"
          color="#16a34a"
          syncId={syncId}
          showXLabel={!hasTemp}
        />
        {hasTemp && (
          <Panel
            data={points}
            dataKey="temp"
            yLabel="Temperature"
            unit="°C"
            color="#dc2626"
            syncId={syncId}
            showXLabel={true}
          />
        )}
      </div>
    </div>
  );
}
