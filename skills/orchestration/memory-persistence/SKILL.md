---
name: memory-persistence
description: Memory persistence across sessions
domain: orchestration
subdomain: persistence
origin: agentix
tags: [memory-persistence, session-state, save-context, cross-session, knowledge-retention, state-restore]
tools:
  - memory-store
  - memory-retriever
  - memory-consolidator
  - context-window-manager
  - memory-decay-engine
---

# Memory Persistence

## When to Activate

Activate when the user asks the system to remember information for future use, when a session ends and context should be preserved, or when a new session begins and prior context is needed. Also activate when the working context exceeds capacity and must be offloaded to persistent storage.

## Workflow

1. **Working Memory vs Long-Term Memory** — Working memory holds the current conversation context and is volatile. Long-term memory persists across sessions and is retrieved on demand. Classify each piece of information by its lifespan: ephemeral (current task), session-scoped (current conversation), or persistent (cross-session).

2. **Memory Consolidation** — Periodically extract key facts, decisions, and outcomes from working memory and write them to long-term storage. Deduplicate entries and merge overlapping records. Tag each memory with metadata: source, timestamp, relevance domain, and confidence.

3. **Context Window Management** — Monitor the context window utilization. When usage approaches capacity, trigger consolidation to offload less critical content to long-term memory. Keep only the most relevant context in the active window.

4. **Memory Retrieval Strategies** — Use semantic similarity, keyword matching, or recency weighting to retrieve relevant memories. Combine multiple retrieval signals to rank results. Apply relevance filtering to avoid flooding the context with low-value memories.

5. **Memory Decay** — Assign a decay rate to each memory based on its type and access frequency. Frequently accessed memories decay slowly; ephemeral observations decay quickly. Periodically prune memories that fall below the relevance threshold to keep storage efficient.

## Decision Matrix

| Memory Type | Storage Strategy |
|---|---|
| Ephemeral (current task context) | Working memory only — discard after task completes |
| Session-scoped (conversation facts) | Consolidate at session end — store with session ID |
| Persistent (user preferences, key decisions) | Immediate write to long-term storage — slow decay |
| High-frequency access (recently used) | Cache in working memory — defer consolidation |
| Low-confidence (uncertain extraction) | Store with low confidence flag — fast decay |

## Examples

### Example 1: Saving User Preferences

**User**: "Remember that I prefer Python over JavaScript for code generation."

- Classify as persistent memory (user preference).
- Write to long-term storage with tags: domain=code-generation, confidence=1.0, decay=none.

### Example 2: Session Handoff

**Session ends after a long debugging session.**

- Consolidate: extract the bug root cause, the fix applied, and any remaining TODOs.
- Store with session metadata for retrieval in the next session.

### Example 3: Context Window Relief

**Context window is at 85% capacity.**

- Identify the least recently referenced conversation segments.
- Consolidate summaries to long-term memory.
- Replace detailed segments with brief references in working memory.

## Anti-Patterns

- **Storing everything** — Persisting every conversational detail bloats storage and degrades retrieval quality. Only consolidate information that has future relevance.
- **No memory expiry** — Memories without decay accumulate indefinitely, increasing storage cost and retrieval noise. Every memory must have a decay policy.
- **Ignoring retrieval cost** — Retrieving too many memories at once fills the context window with low-relevance content, reducing the quality of the active context. Always rank and filter before injection.
