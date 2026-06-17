/**
 * MeetingSummaryModal - Display component for meeting summaries
 * 
 * Shows structured meeting summary with:
 * - Discussion points
 * - Decisions made
 * - Action items with assignees/deadlines
 * - Next steps
 * - Key takeaways
 */

import React, { useCallback } from "react";
import { X, Copy, CheckCircle2, ListChecks, Target, ArrowRight, Lightbulb, Clock, User, Calendar } from "lucide-react";
import { cn } from "@agentix/ui";
import type { MeetingSummary } from "../hooks/useMeetingTranscription";

interface MeetingSummaryModalProps {
  summary: MeetingSummary;
  onClose: () => void;
}

export function MeetingSummaryModal({ summary, onClose }: MeetingSummaryModalProps) {
  const [copied, setCopied] = React.useState(false);

  const formatDuration = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    if (mins < 60) {
      return `${mins} minute${mins !== 1 ? "s" : ""}`;
    }
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return `${hours}h ${remainingMins}m`;
  }, []);

  const formatTimestamp = useCallback((ts: number) => {
    return new Date(ts).toLocaleString();
  }, []);

  const copyToClipboard = useCallback(async () => {
    const text = formatSummaryAsText(summary);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [summary]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl dark:bg-slate-900">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-700 dark:bg-slate-900">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Meeting Summary
            </h2>
            <div className="flex items-center gap-3 mt-1 text-sm text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {formatDuration(summary.duration)}
              </span>
              <span>{formatTimestamp(summary.timestamp)}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={copyToClipboard}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                copied
                  ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              )}
            >
              {copied ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-6 max-h-[calc(90vh-80px)]">
          {/* Key Takeaways */}
          <div className="mb-6 rounded-lg bg-blue-50 p-4 dark:bg-blue-900/20">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h3 className="font-semibold text-blue-900 dark:text-blue-100">Key Takeaways</h3>
            </div>
            <p className="text-blue-800 dark:text-blue-200">
              {summary.keyTakeaways}
            </p>
          </div>

          {/* Discussion Points */}
          {summary.discussionPoints.length > 0 && (
            <Section
              icon={<ListChecks className="h-5 w-5" />}
              title="Discussion Points"
              iconColor="text-slate-600 dark:text-slate-400"
            >
              <ul className="space-y-2">
                {summary.discussionPoints.map((point, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300">{point}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Decisions Made */}
          {summary.decisions.length > 0 && (
            <Section
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="Decisions Made"
              iconColor="text-green-600 dark:text-green-400"
            >
              <ul className="space-y-2">
                {summary.decisions.map((decision, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 text-green-500 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300">{decision}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Action Items */}
          {summary.actionItems.length > 0 && (
            <Section
              icon={<Target className="h-5 w-5" />}
              title="Action Items"
              iconColor="text-orange-600 dark:text-orange-400"
            >
              <ul className="space-y-3">
                {summary.actionItems.map((item, i) => (
                  <li key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{item.task}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                      {item.assignee && (
                        <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                          <User className="h-3.5 w-3.5" />
                          {item.assignee}
                        </span>
                      )}
                      {item.deadline && (
                        <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                          <Calendar className="h-3.5 w-3.5" />
                          {item.deadline}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Next Steps */}
          {summary.nextSteps.length > 0 && (
            <Section
              icon={<ArrowRight className="h-5 w-5" />}
              title="Next Steps"
              iconColor="text-purple-600 dark:text-purple-400"
            >
              <ol className="space-y-2">
                {summary.nextSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-sm font-medium text-purple-700 shrink-0 dark:bg-purple-900/40 dark:text-purple-300">
                      {i + 1}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  iconColor: string;
  children: React.ReactNode;
}

function Section({ icon, title, iconColor, children }: SectionProps) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-3">
        <span className={iconColor}>{icon}</span>
        <h3 className="font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function formatSummaryAsText(summary: MeetingSummary): string {
  const lines: string[] = [];
  
  lines.push("MEETING SUMMARY");
  lines.push("=" .repeat(50));
  lines.push("");

  lines.push("KEY TAKEAWAYS:");
  lines.push(summary.keyTakeaways);
  lines.push("");

  if (summary.discussionPoints.length > 0) {
    lines.push("DISCUSSION POINTS:");
    summary.discussionPoints.forEach((point, i) => {
      lines.push(`  ${i + 1}. ${point}`);
    });
    lines.push("");
  }

  if (summary.decisions.length > 0) {
    lines.push("DECISIONS MADE:");
    summary.decisions.forEach((decision, i) => {
      lines.push(`  ${i + 1}. ${decision}`);
    });
    lines.push("");
  }

  if (summary.actionItems.length > 0) {
    lines.push("ACTION ITEMS:");
    summary.actionItems.forEach((item, i) => {
      let line = `  ${i + 1}. ${item.task}`;
      if (item.assignee) line += ` [Assignee: ${item.assignee}]`;
      if (item.deadline) line += ` [Due: ${item.deadline}]`;
      lines.push(line);
    });
    lines.push("");
  }

  if (summary.nextSteps.length > 0) {
    lines.push("NEXT STEPS:");
    summary.nextSteps.forEach((step, i) => {
      lines.push(`  ${i + 1}. ${step}`);
    });
    lines.push("");
  }

  lines.push("=" .repeat(50));
  lines.push(`Duration: ${Math.round(summary.duration / 60)} minutes`);
  lines.push(`Generated: ${new Date(summary.timestamp).toLocaleString()}`);

  return lines.join("\n");
}
