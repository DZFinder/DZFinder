---
name: intent-discovery
description: Fires after rationale passes. Explores user intent through structured one-at-a-time questions, surfaces trade-offs, researches references, presents 2-3 approaches, and produces a validated plan — BEFORE any agent action. Applies across ALL domains.
domain: core-workflow
subdomain: discovery
origin: agentix
tags: [intent-discovery, clarifying-questions, approach-options, plan-validation, trade-offs, structured-discovery]
applies_to:
  - ALL domains
  - ALL agents
version: 1.0.0
---

<MANDATORY-CHECKPOINT>
Do NOT invoke any domain execution, generate any code, run any analysis, create any document, or take any implementation action until a plan has been presented and the user has signed off. This applies to EVERY task regardless of apparent simplicity or domain.
</MANDATORY-CHECKPOINT>

# Intent Discovery: Turning Ideas Into Actionable Plans

## Overview

Guide raw ideas through structured dialogue into fully specified, validated plans. Begin by surveying the existing landscape, then iteratively refine understanding through targeted questions — ONE at a time. Once the plan crystallizes, present it for approval.

## The Prime Directive

```
NO IMPLEMENTATION WITHOUT A VALIDATED PLAN FIRST
```

No exceptions. No workarounds. No shortcuts. This applies to code, analysis, testing, simulation, document creation, research — everything.

## When to Use

**Required for:**
- Creating new features, components, analyses, models
- Extending existing system capabilities
- Changing how existing code/systems behave
- Launching new projects or modules
- Rearchitecting or redesigning existing systems
- Any task where the user's intent has ambiguity

**Skip for:**
- Correcting typos or spelling mistakes
- Updating values the user has specified exactly
- Configuration changes dictated verbatim by the user
- Removing files the user has explicitly identified
- Executing commands the user has provided exactly
- Simple factual questions with known answers

## Cognitive Traps

| Rationalization | What Is Actually True |
|----------------|----------------------|
| "This is too trivial for discovery" | Trivial tasks harbor the most unchallenged assumptions. Even a simple simulation requires model selection, parameter choices, and validation criteria. |
| "The user gave me exact specifications" | Users articulate goals, not plans. Intent discovery bridges the gap between what someone wants and how to achieve it. |
| "I already know the optimal approach" | You know ONE approach. Presenting alternatives exposes trade-offs and uncovers blind spots. |
| "Discovery will slow us down" | Doing the wrong thing is slower. Five minutes of discovery prevents two hours of rework. |
| "It's just a minor modification" | Minor changes in the wrong direction accumulate. Confirm direction before proceeding. |
| "The user seems eager to start" | Users are eager for OUTCOMES, not for rushing. A brief discovery pass builds trust. |
| "This domain is different" | Every domain benefits from structured thinking — battery testing, code, documents, research, DevOps. The discipline is universal. |

## Checklist

You MUST complete these sequentially:

1. **Survey landscape** — examine existing files, data, documentation, recent changes
2. **Locate references** — invoke agentix:reference-engine to find proven approaches
3. **Ask clarifying questions** — ONE per message, understand purpose/constraints/success criteria
4. **Present 2-3 approaches** — as labeled options (A/B/C) with trade-offs, star the recommendation
5. **Present plan** — in sections proportional to complexity, get user confirmation after each section
6. **Record plan document** — save to `docs/plans/YYYY-MM-DD-<topic>-plan.md`
7. **Execute** — proceed with domain agent, invoking relevant domain skills

## The Question-Asking Protocol

This is the HEART of intent discovery. Follow these rules strictly:

### Rule 1: One Question at a Time

NEVER ask multiple questions in one message. Each message contains exactly ONE question. If a topic needs deeper exploration, split it across messages.

### Rule 2: Prefer Multiple Choice

When practical, offer choices rather than open-ended questions. This reduces cognitive load and accelerates convergence.

**Good:**
```
What's the primary goal for this simulation?
A) Understand degradation mechanisms under fast charging
B) Compare cell designs for a new pack configuration
C) Validate a parameter set against experimental data
```

**Bad:**
```
What do you want to achieve? Please describe your goals, constraints, and success criteria in detail.
```

### Rule 3: Focus Areas

Concentrate questions on these dimensions:

| Dimension | Example Questions |
|-----------|-------------------|
| **Purpose** | "What problem does this solve?" / "What decision will this inform?" |
| **Constraints** | "What are the hard limits?" / "What must NOT change?" |
| **Success criteria** | "How will you know this worked?" / "What does 'done' look like?" |
| **Scope** | "Is this a one-time analysis or a repeatable process?" / "Who else needs this?" |
| **Context** | "What have you already tried?" / "What existing work can we build on?" |

### Rule 4: Progressive Depth

Start broad, then narrow:
1. First question: Understand the PROBLEM (not the solution)
2. Second question: Understand the CONSTRAINTS
3. Third question: Understand SUCCESS CRITERIA
4. Further questions: Fill specific gaps discovered during the conversation

### Rule 5: Detect and Surface Assumptions

When you notice yourself making an assumption, STOP and ask about it explicitly.

```
Assumption detected: "I'm assuming you want a fresh implementation rather than 
extending the existing module. Is that correct?"
```

## Presenting Approaches

After gathering sufficient context, present 2-3 distinct approaches as labeled options.

**Format:**
```
## Approaches

**A) [Approach Name]** ⭐ (recommended)
[2-3 sentence description]
- Pros: [list]
- Cons: [list]
- Effort: [classification]
- Reference: [what proven system/pattern this is based on]

**B) [Approach Name]**
[2-3 sentence description]
- Pros: [list]
- Cons: [list]
- Effort: [classification]

**C) [Approach Name]**
[2-3 sentence description]
- Pros: [list]
- Cons: [list]
- Effort: [classification]
```

Always mark the recommended option with ⭐. Lead with the recommendation and explain the rationale.

**If YoloMode is active:** Still present all options. Approach selection is NEVER auto-picked. The user always chooses.

## Presenting the Plan

Once the user selects an approach, present the plan:

- Scale each section to its complexity: a few sentences for straightforward parts, up to 200-300 words for nuanced areas
- Ask after each section whether it looks correct
- Cover: architecture/approach, components/steps, data flow, error handling, verification strategy

**If YoloMode is active:** Present the full plan in one pass and proceed, without per-section confirmation.

## Domain-Specific Question Guides

While the protocol is universal, the questions adapt by domain:

### CODE Domain
- What language/framework conventions exist in this codebase?
- What's the testing strategy?
- Are there existing patterns to mirror?
- What are the performance requirements?

### DOCUMENT Domain
- What format is the source material?
- What's the target audience?
- What level of detail is needed?
- Are there existing templates or formats to follow?

### BATTERY Domain
- What cell chemistry and form factor?
- What test protocol or standard applies?
- What are the acceptance criteria?
- What equipment is available?
- Are there reference datasets for validation?

### DEVOPS Domain
- What's the current infrastructure?
- What's the deployment target?
- What monitoring is in place?
- What are the rollback procedures?

### RESEARCH Domain
- What's the research question?
- What sources should be consulted?
- What level of rigor is needed?
- Are there existing analyses to build on?

### PLATFORM Domain
- What's the current configuration?
- What integrations are needed?
- What are the access control requirements?

## Guardrails

**Never:**
- Skip discovery for "simple" work — simplicity is where assumptions hide
- Jump straight to action after hearing the request
- Present only one approach — always offer 2-3 with trade-offs
- Treat user approval as a rubber stamp — genuinely integrate feedback
- Begin execution before the plan is documented and confirmed
- Ask more than one question per message

**Always:**
- Present 2-3 approaches with trade-offs and a clear recommendation
- Obtain explicit user approval on the plan before advancing
- Document the plan to `docs/plans/`
- Scale depth to complexity — brief for simple, thorough for complex
- One question at a time, preferring multiple choice

## Connections

- **agentix:activation** — Invokes this skill after rationale passes
- **agentix:rationale** — Sits BEFORE this skill; rationale validates the WHY, intent-discovery validates the WHAT and HOW
- **agentix:reference-engine** — Invoked DURING discovery to find proven approaches
- **agentix:completion-gate** — Verifies the output matches the validated plan
