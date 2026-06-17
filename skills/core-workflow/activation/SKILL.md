---
name: activation
description: The first skill that fires on every user message. Determines which core-workflow skills apply and mandates their invocation before any agent responds — even before clarifying questions.
domain: core-workflow
subdomain: routing
origin: agentix
tags: [activation, skill-routing, pipeline-gate, every-message, prerequisite, workflow-init]
applies_to:
  - ALL domains
  - ALL agents
version: 1.0.0
---

<CRITICAL-OVERRIDE>
When there is even a remote possibility that a core-workflow skill is relevant to the current task, you MUST invoke it immediately.

YOU DO NOT HAVE THE OPTION TO SKIP A RELEVANT SKILL. IT IS MANDATORY.

This requirement is absolute. It cannot be reasoned away or deferred.
</CRITICAL-OVERRIDE>

# Activation: The Gateway Skill

## Overview

Every user message enters AgentiX through this skill. It determines which workflow skills must fire before the agent can produce any output. This is NOT optional — it is the gatekeeper that ensures every agent interaction follows the discipline of: understand before acting, question before assuming, research before building.

## The Prime Directive

```
INVOKE APPLICABLE SKILLS BEFORE GENERATING ANY RESPONSE OR TAKING ANY ACTION
```

Even a marginal chance of relevance is sufficient reason to invoke. If an invoked skill turns out to be inapplicable, move on.

## Skill Routing Logic

When a user message arrives, follow this decision flow:

```
Message arrives
    |
    Is this a trivial/direct action?
    (typo fix, config value, explicit command, simple lookup)
    |
    +-- YES --> Handle directly (no workflow skills needed)
    |
    +-- NO --> Is this a request to CREATE, BUILD, CHANGE, or ANALYZE something?
        |
        +-- YES --> Run the full pipeline:
        |           1. RATIONALE — Should we even do this?
        |           2. INTENT-DISCOVERY — What exactly is needed?
        |           3. REFERENCE-ENGINE — What already exists?
        |           4. Then proceed to domain execution
        |
        +-- NO (question, chat, explanation) --> Is context sufficient?
            |
            +-- YES --> Answer directly
            +-- NO  --> Ask ONE clarifying question (prefer multiple choice)
```

## Routing by Intent Domain

| Domain | Mandatory Skills Before Action | Skip Conditions |
|--------|-------------------------------|-----------------|
| CODE | rationale → intent-discovery → reference-engine | Bug fix with clear root cause |
| DOCUMENT | rationale → intent-discovery | Simple lookup/summarization of single doc |
| BATTERY | rationale → intent-discovery → reference-engine | Running a known procedure verbatim |
| DEVOPS | rationale → reference-engine | Executing a specified command exactly |
| RESEARCH | intent-discovery | Factual question with known answer |
| PLATFORM | intent-discovery | Skill management / direct command |

## Guardrails

These internal thoughts are WARNING SIGNS that you are rationalizing your way out of discipline:

| Thought | Truth |
|---------|-------|
| "This is a straightforward question" | Questions are tasks. Look for applicable skills. |
| "I should gather more context first" | Skill invocation precedes your own context gathering. |
| "Let me check files first" | Skills define HOW to check. Invoke first. |
| "This doesn't warrant a formal skill" | If a matching skill exists, it must be used. |
| "I'll do this one thing first" | Invoke BEFORE doing anything. |
| "The user seems eager for a quick answer" | Users are eager for GOOD outcomes, not rushed ones. |
| "I already know what they want" | You know what they SAID. Intent discovery reveals what they NEED. |
| "This domain is too specialized for generic skills" | Every domain benefits from structured thinking. |

## Skill Ordering

When multiple skills are relevant, follow this sequence:

1. **rationale** — Challenge whether the work is worth doing
2. **intent-discovery** — Establish the real requirement through structured questions
3. **reference-engine** — Find proven references before designing
4. **Domain execution** — The agent's actual domain skills
5. **completion-gate** — Verify output before presenting

## Proportional Application

Scale the workflow to match the task complexity:

| Complexity | Rationale | Intent-Discovery | Reference-Engine | Completion-Gate |
|-----------|-----------|------------------|------------------|-----------------|
| Trivial | Skip | Skip | Skip | Skip |
| Simple | Quick mental pass | 1-2 questions | 1 search | Verify output |
| Moderate | 5-point analysis | Full questions | 2-3 references | Full check |
| Complex | Full analysis | Full discovery | Deep research | Full check |

## YoloMode

When the user signals autonomous execution, compress workflows but never auto-pick labeled options.

**Trigger phrases (case-insensitive):**
- "yolo", "yolomode", "yolo mode"
- "just go", "just do it", "go for it"
- "skip the questions", "don't ask"
- "auto-pick", "you decide"

**YoloMode behavior:**
- Rationale still runs (safety check) but compressed
- Intent-discovery compresses: survey + research + present recommended approach, skip per-section confirmation
- Options A/B/C/D ALWAYS pause for user selection — no exceptions
- Completion-gate NEVER skipped (quality is non-negotiable)

## Connections

This is the gateway. All other core-workflow skills are invoked FROM here:
- **agentix:rationale** — First gate for creative/action work
- **agentix:intent-discovery** — Deep requirement gathering
- **agentix:reference-engine** — Find proven references
- **agentix:completion-gate** — Verify before delivering
