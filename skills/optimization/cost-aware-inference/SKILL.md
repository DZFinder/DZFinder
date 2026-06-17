---
name: cost-aware-inference
description: Cost-aware inference patterns for model routing, token budgeting, prompt compression, response caching, and batch inference to optimize cost without sacrificing quality.
domain: optimization
subdomain: cost
origin: agentix
tags: [cost-optimization, token-budget, llm-cost, model-routing, prompt-compression, batch-inference]
tools:
  - model-router
  - token-counter
  - prompt-compressor
  - response-cache
  - batch-inference-engine
---

# Cost-Aware Inference Patterns

## When to Activate

- When designing systems that invoke language models and cost is a constraint
- When selecting between model tiers for different task complexities
- When token usage needs to be budgeted, tracked, or capped
- When the user mentions cost optimization, token budgets, model selection, or inference cost
- When caching or batching could reduce redundant invocations
- When prompt size is growing and compression could reduce token spend

Do NOT activate for one-off or exploratory model usage where cost is not a concern, or when quality is the only priority regardless of expense.

## Workflow

### Step 1: Classify Task Complexity

1. Analyze the task to determine its complexity tier:
   - **Simple**: Formatting, extraction, classification with clear categories, short rewrites.
   - **Medium**: Summarization, moderate reasoning, multi-step instructions, structured generation.
   - **Complex**: Deep reasoning, creative generation, ambiguous classification, multi-domain synthesis.
2. Assign the complexity tier based on the task's actual demands, not the user's perception of importance.

### Step 2: Route to the Appropriate Model Tier

Use the Decision Matrix below to map task complexity to a model tier.

### Step 3: Optimize the Prompt

1. Compress the prompt: remove redundant instructions, combine similar examples, eliminate verbose formatting.
2. Token-count the prompt before sending. If it exceeds the budget, apply compression techniques.
3. Ensure the prompt contains only the context needed for the task — no informational padding.

### Step 4: Apply Cost Reduction Techniques

1. Check the response cache before invoking a model.
2. Batch similar requests when possible.
3. Apply token budgets and enforce hard limits.

### Step 5: Track and Iterate

1. Log token usage per request (input tokens, output tokens, model used).
2. Aggregate cost metrics by task type, model tier, and time period.
3. Review cost vs. quality trade-offs regularly. Adjust routing thresholds if quality slips or cost spikes.

## Patterns

### Model Routing by Complexity

**When:** Multiple model tiers are available with different cost/quality trade-offs.

```
ModelRouter:
    routes:
        simple:    -> lightweight_model   (fast, cheap, sufficient for simple tasks)
        medium:    -> standard_model      (balanced cost/quality)
        complex:   -> capable_model       (high quality, higher cost)

    route(task):
        complexity = classify_complexity(task)
        if complexity == "simple":
            return routes.simple
        if complexity == "medium":
            return routes.medium
        return routes.complex

    classify_complexity(task):
        signals:
            - input_length: short (<200 tokens) -> simpler
            - task_type: extraction/classification -> simpler; reasoning/creative -> complex
            - ambiguity: clear instructions -> simpler; vague/contradictory -> complex
            - output_length: short expected output -> simpler
        return weighted_score(signals)
```

**Rules:**
- Start conservative: route to a higher tier when in doubt, then lower the tier after confirming quality.
- Monitor quality metrics per tier. If the lightweight model's error rate rises, adjust the routing threshold.
- Allow manual overrides: let callers force a specific tier when they know the task complexity.

### Token Budgeting

**When:** You need to cap token spend per request, per session, or per time period.

```
TokenBudget:
    limits:
        per_request_input:  max_input_tokens
        per_request_output: max_output_tokens
        per_session:        max_session_tokens
        per_day:            max_daily_tokens

    check_and_reserve(request):
        tokens_needed = estimate_tokens(request)
        if tokens_needed > limits.per_request_input:
            compress_or_reject(request)
        if session_used + tokens_needed > limits.per_session:
            return budget_exceeded
        reserve(tokens_needed)
        return approved

    record_usage(actual_input, actual_output):
        session_used += actual_input + actual_output
        daily_used   += actual_input + actual_output
```

**Rules:**
- Estimate tokens before sending; measure actual tokens after receiving the response.
- Provide clear feedback when a budget is exceeded (e.g., "Request exceeds input token limit. Compress the prompt or split the task.").
- Budgets should be configurable, not hard-coded. Different users and use cases need different limits.

### Prompt Compression

**When:** The prompt is large and contains redundant or low-value content.

1. **Remove redundancy**: Delete repeated instructions or overlapping context.
2. **Abbreviate examples**: Use fewer but more representative examples. One strong example beats three mediocre ones.
3. **Condense instructions**: Replace verbose instructions with concise, direct commands.
4. **Summarize context**: Replace long document excerpts with summaries containing only the relevant facts.
5. **Use structured formats**: JSON or YAML schemas are more token-efficient than natural language descriptions.

**Rules:**
- Measure quality before and after compression. Compression that degrades output quality below acceptable thresholds is not a savings — it is a loss.
- Keep compression reversible where possible: store the full prompt and the compressed version so you can fall back.
- Compress only the parts of the prompt that are not critical to the task's success.

### Response Caching

**When:** Identical or semantically similar requests produce the same response.

```
ResponseCache:
    get(request_hash):
        return cache.lookup(request_hash)

    set(request_hash, response, ttl):
        cache.store(request_hash, response, ttl)

    compute_hash(request):
        return hash(normalize(request))

    normalize(request):
        - strip whitespace variations
        - order-independent handling of list elements
        - lowercase where case does not matter
```

**Rules:**
- Use exact-match caching for deterministic tasks (classification, extraction).
- Consider semantic caching for near-duplicate queries, but validate hit quality — false cache hits save tokens but produce wrong answers.
- Set TTLs based on how quickly the correct answer might change.
- Log cache hit rates. A cache with a low hit rate is overhead without benefit.

### Batch Inference

**When:** Multiple independent requests can be processed together.

```
BatchProcessor:
    queue: request_buffer
    flush_interval: max_wait_time
    max_batch_size: max_items_per_batch

    submit(request):
        queue.append(request)
        if queue.length >= max_batch_size:
            flush()
        else:
            schedule_flush_if_not_pending()

    flush():
        batch = drain(queue)
        responses = model.batch_invoke(batch)
        for request, response in zip(batch, responses):
            deliver(request.caller, response)
```

**Rules:**
- Batching reduces per-request overhead but increases latency for individual requests (they wait for the batch to fill).
- Set a maximum wait time so requests are not delayed indefinitely for a batch that never fills.
- Batch size must respect the model's context window and the provider's batch size limits.
- Not all model providers support batched inference. Verify support before implementing.

## Decision Matrix

| Task Complexity | Model Tier | Typical Cost | Quality Expectation |
|---|---|---|---|
| Simple (extraction, classification, formatting) | Lightweight / Small | Low | Sufficient for structured, deterministic tasks |
| Medium (summarization, structured generation) | Standard / Medium | Moderate | Reliable for most production tasks |
| Complex (deep reasoning, creative synthesis) | Capable / Large | High | Required for ambiguous or multi-step reasoning |
| Exact-repeat query | Cache (no model call) | Near-zero | Identical to cached result |
| High-volume, latency-tolerant | Batch inference | Low per-request | Same quality, lower cost via batching |
| Over-budget prompt | Compressed prompt + appropriate tier | Reduced | Acceptable if compression preserves critical context |

## Examples

### Example 1: Routing a Customer Support System

```
Trigger: Building a support system that classifies, summarizes, and resolves tickets

1. Classify tasks:
   - Intent classification -> Simple (lightweight model)
   - Ticket summarization -> Medium (standard model)
   - Complex resolution with reasoning -> Complex (capable model)

2. Route:
   - Incoming ticket -> lightweight model classifies intent
   - If intent is "refund request" -> standard model summarizes + generates response
   - If intent is "technical issue" -> capable model reasons through troubleshooting

3. Cost result: 80% of tickets hit the lightweight model (cheap), 15% hit standard, 5% hit capable.
   Average cost per ticket is 70% lower than routing everything to the capable model.
```

### Example 2: Token Budgeting for a Chat Session

```
Trigger: Chat application with per-session token budget of 10,000 tokens

1. Before each turn:
   - Estimate input tokens for the new message + conversation history.
   - If estimated input exceeds 6,000 tokens (leaving 4,000 for output):
     - Summarize older conversation turns.
     - Drop turns older than the last 5 exchanges.

2. After each turn:
   - Record actual input and output token counts.
   - If session total exceeds 8,000 tokens: warn the user that the session is nearing its limit.
   - If session total exceeds 10,000: end the session gracefully or start a new context.

3. Result: Sessions stay within budget; no surprise overages.
```

### Example 3: Caching Frequent FAQ Responses

```
Trigger: FAQ bot receives many repeated questions

1. Hash each incoming question after normalization (lowercase, strip punctuation, trim whitespace).
2. Check cache: if hit, return cached answer immediately (0 tokens spent).
3. If miss: invoke the model, cache the response with 24-hour TTL, return the response.
4. Monitor: cache hit rate reaches 65% after one week. Token spend reduced by 65%.
5. Review stale entries weekly; adjust TTL based on content change frequency.
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Always using the largest/capable model | Overkill for simple tasks; wastes tokens and money | Route by task complexity; use the cheapest model that meets quality requirements |
| No token counting or tracking | Costs spiral without visibility; no ability to optimize | Count tokens per request; log usage; set budgets |
| Ignoring caching for repeated queries | Pays for the same computation repeatedly | Cache responses for deterministic, frequently repeated queries |
| Over-compressing prompts | Quality degrades; the model lacks the context it needs | Measure quality after compression; only compress non-critical parts |
| Not measuring cost vs. quality trade-offs | Savings that degrade output quality are not real savings | Track both cost and quality metrics; optimize for value, not just cost |
| Batch processing latency-sensitive requests | Users experience unacceptable delays | Only batch requests that can tolerate added latency |
| Hard-coded model selection | Cannot adapt as models, pricing, and tasks evolve | Use configurable routing with adjustable thresholds |
| Ignoring output token costs | Focusing only on input tokens misses half the spend | Budget and track both input and output tokens |
