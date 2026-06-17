---
name: context-management
description: Context window and token management
domain: orchestration
subdomain: context
origin: agentix
tags: [context-management, token-budget, context-compaction, window-management, context-prioritization, conversation-state]
tools:
  - auto-compactor
  - progressive-summarizer
  - context-prioritizer
  - relevance-filter
  - context-recovery
---

# Context Management

## When to Activate

Activate when the context window utilization approaches capacity, when the user requests a conversation summary, or when the system detects that context quality is degrading (e.g., the agent is losing track of earlier instructions). Also activate proactively when starting a long-running multi-step task.

## Workflow

1. **Auto-Compaction** — Monitor context window utilization in real time. When usage exceeds the compaction threshold, automatically compress the least recently accessed conversation segments. Replace detailed content with concise summaries while preserving key facts and decisions.

2. **Progressive Summarization** — Apply multiple levels of summarization as content ages. Recent content stays detailed; older content is progressively compressed through successive summarization passes. Each level retains the most essential information from the previous level.

3. **Context Prioritization** — Rank all context items by relevance to the current task. Factors include: recency, task dependency, user emphasis (explicit instructions), and semantic similarity to the active query. Ensure high-priority items are never compacted.

4. **Relevance Filtering** — Before injecting retrieved context, filter out items that do not meet the relevance threshold. Reduce noise by excluding tangential conversation branches, resolved sub-problems, and superseded instructions.

5. **Context Recovery** — If critical context was lost during compaction, provide a mechanism to recover it from persistent memory. Re-inflate summaries back to their original detail level when the user or system references a compacted topic.

## Decision Matrix

| Context Usage | Action |
|---|---|
| 0–50% | No action — operate normally |
| 50–70% | Monitor — flag for upcoming compaction |
| 70–85% | Soft compaction — summarize oldest segments |
| 85–95% | Aggressive compaction — progressive summarization + relevance filtering |
| >95% | Emergency compaction — compact all but critical instructions, then warn user |

## Examples

### Example 1: Proactive Compaction

**Context is at 72% after a long debugging session.**

- Identify that the first 30% of the conversation was initial exploration that has been superseded.
- Apply soft compaction: summarize the exploration phase into a brief summary of dead ends and the final diagnosis.
- Free up 20% of the context window.

### Example 2: Progressive Summarization

**A conversation spans 50 exchanges across multiple topics.**

- Level 0 (recent 10 exchanges): full detail retained.
- Level 1 (exchanges 11–25): summarized per topic with key decisions preserved.
- Level 2 (exchanges 26–50): high-level summary with only outcomes and action items.

### Example 3: Context Recovery

**User asks "What was that library we discussed earlier?" referencing a compacted segment.**

- Retrieve the original conversation segment from persistent memory.
- Re-inflate the summary into the working context with the relevant details.

### Example 4: Relevance Filtering

**System retrieves 10 memory items for the current query, but only 3 are relevant.**

- Filter out the 7 irrelevant items before injection.
- Inject only the 3 high-relevance items to conserve context space.

## Anti-Patterns

- **No compaction** — Allowing the context to fill up without intervention causes the system to drop new inputs or fail mid-task. Compaction must be proactive, not reactive.
- **Losing critical context** — Compacting user instructions, task constraints, or key decisions without preserving them in summary form makes the system forget its objectives. Always protect high-priority items from compaction.
- **Summarizing too aggressively** — Over-summarization strips nuance and detail that the user or system may need later. Each summarization level must preserve the essential facts, not just the topic.
