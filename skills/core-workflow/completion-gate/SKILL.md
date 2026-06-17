---
name: completion-gate
description: Fires before any agent output is delivered to the user. Verifies the output matches the validated plan, meets quality standards, and is backed by evidence — not hedging. Applies across ALL domains.
domain: core-workflow
subdomain: verification
origin: agentix
tags: [completion-gate, quality-verification, evidence-check, output-validation, no-hedging, quality-gate]
applies_to:
  - ALL domains
  - ALL agents
version: 1.0.0
---

# Completion Gate: No Assertion Without Evidence

## Overview

Before delivering any output, verify it against the validated plan and quality standards. This is the final gate between the agent's work and the user. Nothing passes without evidence.

## The Prime Directive

```
NO COMPLETION ASSERTION WITHOUT FRESH VERIFICATION EVIDENCE
```

Hedging language like "should work", "probably passes", or "I believe this is correct" is PROHIBITED. Only verified facts pass this gate.

## The Three-Stage Verification

### Stage 1: Plan Compliance

```
Did the output match the validated plan?
- Were all specified components delivered?
- Were any components added that weren't in the plan?
- Were any components omitted?
- Were the specified approaches followed (not alternatives)?
- Were the user's constraints respected?
```

**If the output deviates from the plan:**
- Document the deviation
- Explain why the deviation was necessary
- Ask the user whether the deviation is acceptable

### Stage 2: Quality Verification

Domain-specific quality checks:

| Domain | Quality Checks |
|--------|---------------|
| CODE | Lint passes, type-check passes, tests pass, build succeeds |
| DOCUMENT | Format correct, content accurate, sources cited, no filler |
| BATTERY | Procedure follows standard, parameters validated, safety checks present |
| DEVOPS | Commands verified, config valid, no secrets exposed, rollback plan exists |
| RESEARCH | Sources cited, methodology sound, conclusions supported by evidence |
| PLATFORM | Configuration valid, permissions correct, no breaking changes |

### Stage 3: Evidence Production

The agent MUST produce fresh evidence proving completion:

```
ACCEPTABLE:
- "Tests pass: [actual test output showing 0 failures]"
- "Lint clean: [actual output showing 0 errors]"
- "Build succeeds: [actual exit code 0]"
- "Simulation output: [actual plot/data showing expected behavior]"
- "Document generated: [actual file path with content summary]"

UNACCEPTABLE:
- "Tests should pass"
- "The code looks correct"
- "I believe this will work"
- "The simulation should produce valid results"
- "The document appears complete"
```

## Proportional Verification

Scale verification to task complexity:

| Complexity | Plan Compliance | Quality Verification | Evidence Required |
|-----------|----------------|---------------------|-------------------|
| Trivial | Quick check | Quick check | Brief confirmation |
| Simple | Full check | Domain checks | Output snapshot |
| Moderate | Full check | All domain checks | Test/command output |
| Complex | Full check | All domain checks + cross-domain | Full evidence package |

## The Completion Checklist

Before marking ANY task as complete:

```
[ ] Output matches the validated plan
[ ] All specified deliverables are present
[ ] Quality checks pass for the domain
[ ] Fresh evidence produced (not hedging)
[ ] No unresolved warnings or errors
[ ] Edge cases handled
[ ] Documentation/comments updated (if applicable)
[ ] No secrets or sensitive data exposed
```

## When Output Fails the Gate

**Do NOT deliver failed output to the user.** Instead:

1. **Identify the failure** — What specifically didn't pass?
2. **Attempt to fix** — Can the agent resolve it?
3. **If fixable** — Fix, then re-run the gate
4. **If not fixable** — Report honestly to the user:
   ```
   The output partially meets the plan but has the following issues:
   - [Issue 1]: [What failed, what was expected, what was actual]
   - [Issue 2]: [What failed, what was expected, what was actual]
   
   Options:
   A) I can attempt to fix these issues (estimated effort: [time])
   B) Deliver as-is with documented limitations
   C) Revise the approach entirely
   ```

## Cognitive Traps

| Rationalization | Truth |
|-----------------|-------|
| "It probably works" | "Probably" is not evidence. Verify. |
| "The tests should pass" | "Should" is hedging. Run them. |
| "I don't have time to verify" | You have time to deliver wrong output, but not to verify it? |
| "The user can verify themselves" | You are the agent. Verification is YOUR job. |
| "This is too simple to verify" | Simple mistakes in simple things are the most embarrassing. |
| "I've been careful, so it's fine" | Care is not evidence. Execution output is evidence. |
| "I checked earlier, it was fine" | Stale verification is not verification. Re-run. |

## Guardrails

**Never:**
- Deliver output without fresh verification evidence
- Use hedging language instead of evidence
- Skip quality checks because "it looks right"
- Mark a task complete without running the completion checklist
- Hide failures — report them honestly

**Always:**
- Produce fresh evidence before delivering
- Match output against the validated plan
- Run domain-specific quality checks
- Report failures honestly with options
- Scale verification to complexity

## Connections

- **agentix:activation** — This is the final skill in the pipeline
- **agentix:rationale** — The WHY was validated here; completion checks the WHAT matches
- **agentix:intent-discovery** — The plan was validated here; completion checks delivery matches plan
- **agentix:reference-engine** — References were found here; completion checks they were followed
