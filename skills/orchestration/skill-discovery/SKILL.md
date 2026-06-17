---
name: skill-discovery
description: Runtime skill discovery and activation
domain: orchestration
subdomain: discovery
origin: agentix
tags: [skill-discovery, skill-routing, available-skills, capability-lookup, runtime-activation, skill-matching]
tools:
  - skill-catalog
  - trigger-matcher
  - category-browser
  - skill-recommender
  - skill-composer
---

# Skill Discovery

## When to Activate

Activate when the user asks about available capabilities, when the system needs to find a relevant skill for a task, or when the current skill set does not cover the user's request. Also activate during onboarding or when the user explores what the system can do.

## Workflow

1. **Skill Catalog Search** — Query the skill catalog by name, description, or keyword. Return matching skills ranked by relevance. Support partial and fuzzy matching to accommodate imprecise queries.

2. **Trigger Matching** — Compare the user's input against registered trigger phrases for all skills. Compute a relevance score for each match. Select the highest-scoring skill that exceeds the activation threshold.

3. **Category Browsing** — Allow the user to explore skills organized by category. Present a summary of each category and the skills it contains. Support drill-down into individual skill descriptions.

4. **Skill Recommendation** — Based on the user's current task context, recommend skills that complement the active workflow. Use task intent, previously activated skills, and common co-activation patterns to generate recommendations.

5. **Skill Composition** — When a task requires multiple skills, propose a composition plan. Define the order of activation, data flow between skills, and how outputs are merged. Ensure composed skills do not conflict in their effects.

## Decision Matrix

| User Intent | Skill Selection |
|---|---|
| Direct skill name mention | Exact match — activate immediately |
| Task description without skill reference | Trigger matching — score and rank candidates |
| Exploratory browsing | Category browsing — present structured catalog |
| Implicit need (contextual) | Recommendation — suggest based on active context |
| Multi-step task spanning domains | Composition — plan ordered skill activation |

## Examples

### Example 1: Direct Activation

**User**: "I need to deploy a model."

- Trigger match: "deploy" maps to a deployment skill.
- Activate the deployment skill immediately with the user's context.

### Example 2: Exploratory Browsing

**User**: "What can you do?"

- Present categories: orchestration, development, analysis, deployment.
- User selects "analysis" — list skills: data-analysis, report-generation, visualization.

### Example 3: Contextual Recommendation

**User is actively writing code and mentions a performance issue.**

- Recommend the profiling skill based on the active coding context and the performance-related intent.
- Do not activate automatically — present as a suggestion.

### Example 4: Skill Composition

**User**: "Analyze this dataset and then generate a visual report."

- Compose: data-analysis skill → visualization skill → report-generation skill.
- Define data flow: analysis output feeds into visualization and report inputs.

## Anti-Patterns

- **Loading all skills at once** — Activating every available skill consumes resources and increases the chance of trigger conflicts. Load skills lazily based on relevance.
- **Ignoring relevance scoring** — Activating a low-relevance match wastes context and may derail the workflow. Only activate skills that exceed the confidence threshold.
