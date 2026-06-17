"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import { SimulationChart } from "./SimulationChart";
import type { SimulationChartData } from "./SimulationChart";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import mermaid from "mermaid";
import { cn } from "../lib/utils";

mermaid.initialize({
  startOnLoad: false,
  theme: "base",
  themeVariables: {
    primaryColor: "#f8fafc",
    primaryTextColor: "#0f172a",
    lineColor: "#2563eb",
    fontFamily: "inherit",
  },
  // "strict" sanitizes HTML inside diagram labels — prevents event-handler injection
  securityLevel: "strict",
});

/**
 * Strip on* event-handler attributes and javascript: hrefs from Mermaid SVG output
 * before injecting via dangerouslySetInnerHTML.
 */
function sanitizeMermaidSvg(svg: string): string {
  return svg
    // Remove any on* event handler attributes (onload, onclick, onerror, …)
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]*)/gi, "")
    // Remove javascript: hrefs — cover both double AND single quotes (fixes INJ-VULN-02)
    .replace(/\s+href\s*=\s*("javascript:[^"]*"|'javascript:[^']*')/gi, "")
    .replace(/\s+xlink:href\s*=\s*("javascript:[^"]*"|'javascript:[^']*')/gi, "");
}

const MERMAID_START_RE =
  /^(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|gantt|pie|gitGraph|erDiagram|journey|mindmap|timeline|quadrantChart|xychart-beta|sankey-beta)\b/;

/**
 * Normalize LaTeX math delimiters before passing to remarkMath.
 * Models often output \[ ... \] or bare [ ... ] for display math and
 * \( ... \) for inline math. Convert them all to $$ / $ which KaTeX expects.
 */
function normalizeMath(content: string): string {
  // \[ ... \] → $$ ... $$
  content = content.replace(/\\\[([\s\S]*?)\\\]/g, (_m, body) => `$$${body}$$`);
  // \( ... \) → $ ... $
  content = content.replace(/\\\(([\s\S]*?)\\\)/g, (_m, body) => `$${body}$`);
  // Bare [ \text / [ \frac / [ \sum etc. (model drops the backslash before [)
  // Match a bracket-wrapped block that starts with a known LaTeX command
  content = content.replace(
    /(?<!\$)\[\s*(\\[a-zA-Z{][\s\S]*?)\s*\](?!\()/g,
    (_m, body) => `$$${body}$$`,
  );
  return content;
}

function wrapBareMermaidBlocks(content: string): string {
  const lines = content.split("\n");
  const result: string[] = [];
  let inCodeFence = false;
  let mermaidLines: string[] = [];

  const flushMermaid = () => {
    if (mermaidLines.length > 0) {
      result.push("```mermaid", ...mermaidLines, "```");
      mermaidLines = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      flushMermaid();
      inCodeFence = !inCodeFence;
      result.push(line);
      continue;
    }
    if (inCodeFence) { result.push(line); continue; }
    if (mermaidLines.length > 0) {
      if (trimmed === "") { flushMermaid(); result.push(line); }
      else { mermaidLines.push(line); }
      continue;
    }
    if (MERMAID_START_RE.test(trimmed)) { mermaidLines.push(line); continue; }
    result.push(line);
  }
  flushMermaid();
  return result.join("\n");
}

function expandSingleLineMermaid(chart: string): string {
  if (chart.includes("\n")) return chart;
  if (/^sequenceDiagram\b/.test(chart)) {
    return chart
      .replace(/\s+(participant|actor|Note(?:\s+(?:over|left of|right of))?|loop|alt|else|opt|par|rect|end|activate|deactivate)\s/g, "\n$1 ")
      .replace(/\s+([A-Za-z][A-Za-z0-9_]*(?:\s*->>|\s*-->>|\s*-->|\s*-x|\s*--x))/g, "\n$1");
  }
  if (/^(graph|flowchart)\b/.test(chart)) {
    return chart
      .replace(/([}\]])\s+([A-Z][A-Za-z0-9_]*(?:\[|\{|\())/g, "$1\n$2")
      .replace(/([}\]])\s+([A-Z][A-Za-z0-9_]*\s+-->)/g, "$1\n$2");
  }
  if (chart.includes(";")) return chart.replace(/;\s*/g, "\n");
  return chart;
}

function MermaidChart({ chart }: { chart: string }) {
  const [svg, setSvg] = React.useState<string>("");
  const [error, setError] = React.useState<boolean>(false);

  React.useEffect(() => {
    let isMounted = true;
    const renderChart = async () => {
      try {
        setError(false);
        const id = `mermaid-${Math.random().toString(36).substring(2, 9)}`;
        const formattedChart = expandSingleLineMermaid(chart.trim());
        const { svg: svgString } = await mermaid.render(id, formattedChart);
        if (isMounted) setSvg(svgString);
      } catch (err) {
        console.error("Mermaid error:", err);
        if (isMounted) setError(true);
      }
    };
    if (chart) renderChart();
    return () => { isMounted = false; };
  }, [chart]);

  if (error || !svg) {
    return (
      <div className="overflow-x-auto p-10 bg-red-50/50 dark:bg-red-950/20 rounded-[1.5rem] text-[14px] font-mono my-8 border border-red-200/80 dark:border-red-900 shadow-inner">
        {error && <div className="text-red-600 mb-3 font-semibold text-xs uppercase tracking-wider">Failed to render diagram</div>}
        <pre className="text-slate-700 dark:text-slate-300 m-0">{chart}</pre>
      </div>
    );
  }

  return (
    <div
      className="mermaid-wrapper overflow-x-auto p-12 flex justify-center bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-200/80 dark:border-slate-800 shadow-sm my-8"
      dangerouslySetInnerHTML={{ __html: sanitizeMermaidSvg(svg) }}
    />
  );
}

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  const processedContent = React.useMemo(
    () => wrapBareMermaidBlocks(normalizeMath(content)),
    [content],
  );

  return (
    <ReactMarkdown
      className={cn("prose prose-slate dark:prose-invert max-w-none w-full min-w-0 break-words prose-pre:p-0 prose-pre:bg-transparent prose-p:leading-[1.85] prose-li:leading-[1.85] [&_p]:my-[1.25em] [&_li]:my-[0.5em] [&_p]:break-words [&_p]:overflow-wrap-anywhere [&_table]:overflow-hidden", className)}
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex, rehypeHighlight]}
      components={{
        table({ children, ...props }) {
          return (
            <div className="overflow-x-auto w-full my-8 rounded-[1.5rem] border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm" style={{ maxWidth: '100%' }}>
              <table className="text-[15px] m-0 border-collapse bg-transparent" style={{ minWidth: 'max-content', width: '100%' }} {...props}>{children}</table>
            </div>
          );
        },
        th({ children, ...props }) {
          return <th className="px-9 py-6 text-[15px] font-semibold text-slate-700 dark:text-slate-300 border-b border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50 text-left whitespace-nowrap first:rounded-tl-[1.5rem] last:rounded-tr-[1.5rem]" {...props}>{children}</th>;
        },
        td({ children, ...props }) {
          return <td className="px-9 py-5 border-b border-slate-100 dark:border-slate-800/60 last:border-0" {...props}>{children}</td>;
        },
        img({ node, ...props }) {
          return <img className="max-w-full h-auto rounded-[1.5rem] shadow-sm border border-slate-200/80 dark:border-slate-700 my-8 object-contain mx-auto bg-white" loading="lazy" {...props} />;
        },
        code({ className: cls, children, ...props }) {
          const isInline = !cls;
          if (isInline) {
            return <code className="rounded-[8px] bg-slate-200/70 dark:bg-slate-700/60 px-[8px] py-[4px] font-mono text-[14px] text-slate-800 dark:text-slate-200" {...props}>{children}</code>;
          }
          if (cls === "language-mermaid") {
            return <MermaidChart chart={String(children).replace(/\n$/, "")} />;
          }
          // Hide fs-action blocks - these are internal commands, not for display
          if (cls === "language-fs-action" || cls === "language-browser-action") {
            return null;
          }
          if (cls === "language-simulation-chart") {
            try {
              const chartData = JSON.parse(String(children).trim()) as SimulationChartData;
              return <SimulationChart data={chartData} />;
            } catch {
              return (
                <code className={cn("block overflow-x-auto px-9 py-8 bg-slate-100/80 dark:bg-slate-900 rounded-[1.5rem] text-[14.5px] font-mono shadow-inner border border-slate-200/80 dark:border-slate-800", cls)} {...props}>
                  {children}
                </code>
              );
            }
          }
          return <code className={cn("block overflow-x-auto px-9 py-8 bg-slate-100/80 dark:bg-slate-900 rounded-[1.5rem] text-[14.5px] font-mono shadow-inner border border-slate-200/80 dark:border-slate-800", cls)} {...props}>{children}</code>;
        },
        pre({ children }) {
          return <div className="my-[1rem]">{children}</div>;
        },
      }}
    >
      {processedContent}
    </ReactMarkdown>
  );
}
