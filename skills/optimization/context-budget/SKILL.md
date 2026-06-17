---
name: context-budget
description: Context window budget management covering context prioritization, summarization strategies, sliding windows, RAG-based retrieval, and progressive loading to stay within token limits.
domain: optimization
subdomain: context
origin: agentix
tags: [context-budget, token-limit, context-window, summarization, sliding-window, rag-retrieval]
tools:
  - context-prioritizer
  - summarizer
  - sliding-window-manager
  - rag-retriever
  - token-counter
---

# Context Window Budget Management

## When to Activate

- When a prompt or conversation exceeds or approaches the model's context window limit
- When the user mentions context window, token limit, context budget, or context overflow
- When a task requires loading large documents, codebases, or conversation histories into context
- When deciding what to include vs. exclude from a prompt
- When designing retrieval-augmented generation (RAG) systems to avoid full-context loading
- When conversation history grows and older turns must be managed

Do NOT activate for short, well-scoped prompts that fit comfortably within context limits, or when the task is simple enough that context management adds unnecessary complexity.

## Workflow

### Step 1: Assess Context Usage

1. Count the tokens in the current prompt (instructions + context + examples + conversation history).
2. Reserve tokens for the expected output (at least 20-30% of the window for generation).
3. Calculate the available budget for input: `total_window - output_reserve - safety_margin`.
4. If current usage exceeds the budget, proceed to Step 2.

### Step 2: Classify and Prioritize Context

1. List all context sources (documents, code, history, instructions, examples).
2. Classify each source by criticality:
   - **Essential**: The task cannot succeed without this context.
   - **Important**: Significantly improves output quality.
   - **Supplemental**: Helpful but not required; can be omitted or summarized.
3. Allocate the budget to essential items first, then important items, then supplemental items.

### Step 3: Apply Budget Strategy

Use the Decision Matrix below to select the appropriate strategy based on context usage.

### Step 4: Implement the Strategy

Follow the pattern-specific implementation steps. After applying the strategy, re-count tokens and verify the prompt fits within budget.

### Step 5: Validate Output Quality

1. Compare output quality before and after context reduction.
2. If quality degrades unacceptably: try a different strategy, allocate more budget to essential context, or split the task.
3. Document what was included and excluded so future requests can learn from the trade-off.

## Patterns

### Context Prioritization

**When:** Not all context can fit; you must choose what to keep.

```
ContextPrioritizer:
    prioritize(context_items, budget):
        scored = []
        for item in context_items:
            score = compute_relevance(item, task_description) * item.criticality_weight
            scored.append((item, score, token_count(item)))

        scored.sort(by=score, descending=True)

        selected = []
        used_tokens = 0
        for item, score, tokens in scored:
            if used_tokens + tokens <= budget:
                selected.append(item)
                used_tokens += tokens
            elif can_partial(item):
                partial = truncate(item, budget - used_tokens)
                selected.append(partial)
                used_tokens += partial.tokens
                break

        return selected
```

**Rules:**
- Relevance scoring should consider: direct keyword overlap with the task, semantic similarity, recency (for conversation history), and explicit criticality flags.
- Always include the task instructions in the budget first; context is useless without clear instructions.
- If critical context does not fit, report the constraint rather than silently omitting it.

### Summarization Strategies

**When:** Full context is too large but the information is still needed in condensed form.

#### Recursive Summarization (Conversation History)

```
RecursiveSummarizer:
    summarize_history(turns, budget):
        if token_count(turns) <= budget:
            return turns

        # Summarize oldest turns first
        old_turns = turns[:-recent_window]
        recent_turns = turns[-recent_window:]

        summary = generate_summary(old_turns, max_tokens=budget - token_count(recent_turns))
        return [summary] + recent_turns
```

**Rules:**
- Keep recent turns verbatim; summarize only older turns.
- Summaries should preserve key decisions, facts, and action items — not narrative flow.
- Re-summarize when the summary itself grows too large (recursive compression).

#### Section Summarization (Documents)

```
DocumentSummarizer:
    summarize(document, task, budget):
        sections = split_by_structure(document)  # headers, paragraphs, functions
        relevant = filter_by_relevance(sections, task)
        if token_count(relevant) <= budget:
            return relevant

        for section in relevant:
            section.content = compress(section.content, target_ratio=budget / token_count(relevant))
        return relevant
```

**Rules:**
- Split documents by natural structure (headings, functions, paragraphs) rather than arbitrary character limits.
- Preserve the structural hierarchy so the model understands the document's organization.

### Sliding Window

**When:** Processing a stream of items (log entries, messages, events) where only recent context matters.

```
SlidingWindow:
    window_size: max_tokens

    process(new_item, current_window):
        current_window.append(new_item)
        while token_count(current_window) > window_size:
            current_window.pop_oldest()
        return current_window
```

**Rules:**
- Window size must leave room for instructions and output.
- Consider a "sticky" mechanism for items that should never be evicted (e.g., system instructions, current task description).
- When evicting items, consider relevance, not just recency. An older but highly relevant item may be more valuable than a recent but irrelevant one.

### RAG Instead of Full Context

**When:** The full knowledge base or codebase is too large to load, but only specific portions are needed.

```
RAGRetriever:
    retrieve(query, top_k, budget):
        candidates = vector_search(query, index, top_k=top_k * 3)  # over-retrieve
        scored = rerank(candidates, query)
        selected = []
        used = 0
        for item in scored:
            if used + item.token_count <= budget:
                selected.append(item)
                used += item.token_count
            if len(selected) >= top_k:
                break
        return selected
```

**Rules:**
- Retrieve more candidates than needed, then rerank and filter by budget.
- Include source references in retrieved chunks so the model can cite its sources.
- RAG is not a replacement for essential context that the model must have; it is a strategy for large knowledge sources.

### Progressive Loading

**When:** The full context may not be needed; load it incrementally as the task progresses.

```
ProgressiveLoader:
    stages:
        1: load_high_level_summary(task, budget=500)
        2: load_relevant_sections(task, budget=2000)  # on demand
        3: load_detailed_content(task, budget=5000)    # on demand

    execute(task):
        context = stages[1]()  # start with summary
        result = invoke_model(task, context)
        if result.needs_more_detail:
            context += stages[2]()  # add relevant sections
            result = invoke_model(task, context)
        if result.needs_deep_dive:
            context += stages[3]()  # add full detail
            result = invoke_model(task, context)
        return result
```

**Rules:**
- Start with the minimum context needed to make progress.
- Only load additional context when the model signals it cannot proceed without more information.
- Each stage should build on, not replace, the previous context.

## Decision Matrix

| Context Usage | Strategy | Rationale |
|---|---|---|
| Slightly over budget (90-110%) | Context Prioritization (drop lowest-value items) | Minimal quality impact; quick fix |
| Moderately over budget (50-90% of needed) | Summarization of non-essential context | Preserves key information in condensed form |
| Conversation history too long | Recursive Summarization + Sliding Window | Keeps recent turns verbatim; compresses older turns |
| Large document/codebase, specific query | RAG Retrieval | Load only the relevant portions; avoids full-context loading |
| Task progresses in stages | Progressive Loading | Load context incrementally; pay for what you use |
| Streaming events / logs | Sliding Window | Only recent events are relevant; old events are evicted |
| Far over budget (>2x needed) | Split the task | Break the task into subtasks, each with its own focused context |

## Examples

### Example 1: Managing a Long Conversation

```
Trigger: Chat session with 30 turns approaching the 8k token context limit

1. Assess: current conversation is 7,200 tokens; 800 tokens remain (insufficient for output).

2. Prioritize:
   - System instructions: 200 tokens (essential)
   - Last 5 turns: 1,800 tokens (essential - recent context)
   - Turns 1-25: 5,200 tokens (supplemental - can be summarized)

3. Apply recursive summarization:
   - Summarize turns 1-20 into 800 tokens (key decisions, facts, action items).
   - Keep turns 21-30 verbatim (2,200 tokens).
   - Total: 200 + 800 + 2,200 = 3,200 tokens. Budget restored.

4. Re-engage the model with compressed context. Quality remains high for recent interactions.
```

### Example 2: Loading Code for a Review Task

```
Trigger: Review a change that touches 3 files in a 50-file project; full project is 150k tokens

1. Assess: full project exceeds any reasonable context window.

2. Apply RAG:
   - Retrieve the 3 changed files (essential, ~2,000 tokens).
   - Search for files that import or are imported by the changed files (important, ~5,000 tokens).
   - Retrieve the project's architecture doc (supplemental, ~1,000 tokens).
   - Total: ~8,000 tokens. Fits within budget.

3. Provide the model with focused context. It can reason about the change's impact without seeing the entire project.
```

### Example 3: Progressive Loading for a Research Task

```
Trigger: Summarize a 100-page document; the full document is 60k tokens

1. Stage 1: Load the table of contents and executive summary (~1,000 tokens).
   - Model produces a high-level outline but flags sections needing deeper analysis.

2. Stage 2: Load the flagged sections (~8,000 tokens).
   - Model produces a detailed summary of those sections; flags one section as ambiguous.

3. Stage 3: Load the specific ambiguous subsection (~2,000 tokens).
   - Model resolves the ambiguity and produces the final summary.

4. Result: Total context loaded is ~11,000 tokens across 3 stages, not 60,000 in one call.
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Stuffing entire codebase/document into context | Exceeds limits; wastes tokens on irrelevant content; degrades output quality | Use RAG or prioritization to load only relevant portions |
| No context prioritization | Important context gets evicted alongside unimportant context; random quality loss | Score and rank context items; keep essential items always |
| Ignoring token costs of context | Surprise over-limit errors; uncontrolled spending | Count tokens before sending; enforce budgets |
| Summarizing everything uniformly | Key details get compressed along with filler; loss of critical nuance | Summarize only non-essential context; keep essential items verbatim |
| Never evicting old conversation turns | Context grows unbounded; eventually exceeds limits | Implement sliding window or recursive summarization for conversation history |
| Using context window as storage | Loading data "just in case" it might be relevant | Load context on demand; use progressive loading or RAG |
| Truncating without strategy | Cutting at an arbitrary character limit may split critical information | Truncate at natural boundaries (sections, functions, paragraphs) |
| Assuming larger context windows solve the problem | Larger windows cost more; quality can degrade with irrelevant context | Focus on relevance, not volume; a well-curated small context outperforms a bloated large one |
