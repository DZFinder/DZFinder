import type { ChatMessage, ChatMessageContentPart } from "@agentix/inference";
import type { AgentCapability } from "../types.ts";

/** Extract text from ChatMessage content (handles both string and array formats) */
function getTextContent(content: string | ChatMessageContentPart[] | undefined): string {
  if (!content) return "";
  if (typeof content === "string") return content;
  return content.filter(p => p.type === "text").map(p => p.text ?? "").join("\n");
}

/**
 * Rule-based router — zero LLM calls.
 *
 * Picks the best registered agent using keyword / pattern matching.
 * Falls back to "general-agent" for anything that doesn't match a rule.
 *
 * This is the right approach for a single-proxy setup where every LLM call
 * costs quota: the routing decision is free, and the single agent LLM call
 * produces the final answer.
 */
export class SimpleRouter {
  /**
   * Returns the agentId that should handle this conversation turn.
   * @param messages  Full conversation history (last message is the user's turn).
   * @param available Capabilities registered in the current Orchestrator instance.
   */
  route(messages: ChatMessage[], available: AgentCapability[]): string {
    const registeredIds = new Set(available.map((a) => a.id));

    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const text = getTextContent(lastUser?.content).toLowerCase();

    const pick = (id: string) => (registeredIds.has(id) ? id : "general-agent");

    // ── Code / programming ────────────────────────────────────────────────
    if (
      /\b(code|coding|function|class|method|script|program|implement|algorithm|debug|error|exception|stack\s*trace|refactor|typescript|javascript|python|rust|java|c\+\+|sql|regex|api|endpoint|module|import|export|package|library)\b/.test(text)
    ) {
      return pick("code-agent");
    }

    // ── Summarisation ─────────────────────────────────────────────────────
    if (
      /\b(summarize|summarise|summary|tldr|tl;dr|key\s*points?|brief|shorten|condense|abstract|overview)\b/.test(text)
    ) {
      return pick("summary-agent");
    }

    // ── Document analysis ─────────────────────────────────────────────────
    if (
      /\b(document|pdf|file|attachment|uploaded|extract|parse|analyse\s+this|analyze\s+this)\b/.test(text)
    ) {
      return pick("document-agent");
    }

    // ── GitHub / version control ──────────────────────────────────────────
    if (
      /\b(github|gitlab|repository|repo|pull\s*request|pr|merge\s*request|issue|commit|branch|release|tag|workflow|actions|ci\/cd)\b/.test(text)
    ) {
      return pick("github-agent");
    }

    // ── Battery / electrochemistry ────────────────────────────────────────
    if (
      /\b(battery|maccor|electrochemistry|electrolyte|anode|cathode|soc|soh|bms|cycling|capacity\s*fade|voltage\s*profile|lithium)\b/.test(text)
    ) {
      return pick("battery-agent");
    }

    // ── ECM simulation ─────────────────────────────────────────────────────
    if (/\b(simulate|simulation|ecm|equivalent\s*circuit)\b/.test(text)) {
      return pick("ecm-simulation-agent");
    }

    // ── Hardware / Cell & Module Inventory ────────────────────────────────
    if (
      /\b(inventory|volvo\s*id|supplier|test\s*object|hardware|specifications?|specs|nominal\s*capacity|cell|module)\b/i.test(text)
    ) {
      return pick("cell-module-inventory-agent");
    }

    // ── Maccor / test equipment ───────────────────────────────────────────
    if (/\b(maccor|cycler|test\s*protocol|charge|discharge|rest\s*step)\b/.test(text)) {
      return pick("maccor-agent");
    }
    // ── Standards Projection ──────────────────────────────────────────────────
    if (/\b(standard|project|guideline|tvs|requirement|gap\s*analysis|compliance|test\s*request|verification)\b/.test(text)) {
      return pick("projection-agent");
    }
    // ── Default: general conversation ─────────────────────────────────────
    return "general-agent";
  }
}
