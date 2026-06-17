---
name: continuous-learning
description: Continuous learning and skill evolution
domain: orchestration
subdomain: learning
origin: agentix
tags: [continuous-learning, skill-evolution, self-improvement, adaptation, feedback-loop, learning-from-errors]
tools:
  - pattern-extractor
  - skill-refiner
  - confidence-scorer
  - knowledge-consolidator
  - feedback-integrator
---

# Continuous Learning

## When to Activate

Activate when the system receives explicit feedback from the user, when repeated patterns emerge across interactions, or when a skill's effectiveness drops below an acceptable threshold. Also activate periodically to consolidate accumulated learning signals into skill updates.

## Workflow

1. **Pattern Extraction from Interactions** — Analyze completed interactions to identify recurring structures: common user intents, frequent error paths, successful resolution strategies. Extract patterns as structured representations that can be compared and merged.

2. **Skill Refinement** — When a pattern indicates a gap or inefficiency in an existing skill, propose a refinement. Refinements may include updated trigger phrases, revised workflow steps, or adjusted decision thresholds. Stage refinements for review before applying them.

3. **Confidence Scoring** — Assign a confidence score to every learned pattern or refinement. Confidence increases with corroborating evidence across multiple interactions. Confidence decreases when contradicting evidence appears. Only promote refinements that exceed the confidence threshold.

4. **Knowledge Consolidation** — Periodically merge overlapping patterns and resolve contradictions. Promote high-confidence patterns to skill definitions. Deprecate or remove patterns that have fallen below the confidence threshold after sufficient evidence.

5. **Feedback Integration** — Process explicit user feedback (corrections, approvals, rejections) as high-signal learning data. Weight feedback-driven updates more heavily than passive pattern extraction. Track whether feedback is consistent or contradictory across sessions.

## Decision Matrix

| Learning Signal | Evolution Action |
|---|---|
| Single positive feedback | Log — do not update skill yet |
| Repeated positive pattern (3+ instances) | Propose refinement — stage for review |
| Single negative feedback | Flag for attention — increase monitoring |
| Repeated negative pattern (3+ instances) | Deprecate affected skill path — propose alternative |
| Contradictory feedback | Hold — collect more data before acting |
| High-confidence pattern (10+ instances, >0.9 score) | Promote to skill definition |

## Examples

### Example 1: Learning from Repeated Success

**The system consistently resolves file path issues by checking the workspace root first.**

- Extract pattern: "resolve relative paths against workspace root before searching globally."
- After 5+ successful applications, propose adding this as a default step in the file-operations skill.

### Example 2: Correcting a Skill Gap

**User corrects the system three times on API parameter ordering.**

- Extract pattern: the current skill assumes alphabetical parameter order, but the API requires positional order.
- Propose refinement: update the API invocation workflow to respect positional parameters.
- Apply after confidence exceeds threshold.

### Example 3: Handling Contradictory Feedback

**One user prefers concise responses; another prefers detailed explanations.**

- Detect contradictory feedback on response length.
- Hold the pattern — do not update the skill globally.
- Consider per-user preference tracking as a refinement instead.

## Anti-Patterns

- **Learning from single examples** — A single observation does not constitute a pattern. Applying one-off feedback as a skill update risks overfitting and introducing regressions.
- **No confidence threshold** — Without a confidence gate, low-quality patterns are promoted too quickly, leading to unstable skill behavior. Every refinement must meet a minimum confidence score.
- **Overfitting to recent interactions** — Weighting recent data too heavily causes the system to chase trends and forget stable, well-established patterns. Balance recency with cumulative evidence.
