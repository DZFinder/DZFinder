# Git Quality Gate Skill

**Domain:** CODE  
**Version:** 1.0.0  
**Author:** AgentiX Platform  
**Last Updated:** 2026-06-12

## Overview

The **Git Quality Gate** skill teaches coding agents how to drive a multi-stage code review pipeline that automatically validates, tests, documents, and merges code changes.

### Core Capability

After generating code, agents can invoke the quality gate to:
- Commit changes on a feature branch
- Push to gate remote for automated review
- Poll pipeline for findings and approvals
- Respond to approvals (approve/fix/skip)
- Repeat until gate passes or requires human decision
- Merge to main once gates pass

## Pipeline Steps

The 9-step pipeline executes sequentially:

1. **Intent** - Validates code matches specification
2. **Rebase** - Rebases on latest main
3. **Review** - LLM code review
4. **Test** - Runs tests, attempts auto-fixes
5. **Document** - Validates docstrings
6. **Lint** - Runs linter, auto-fixes
7. **Push** - Pushes to gate remote
8. **PR** - Creates pull request
9. **CI** - Waits for GitHub Actions

## Agent Integration

After generating code:

1. Commit to feature branch
2. POST /api/pipeline/runs with branch name
3. Poll GET /api/pipeline/runs/{runId} every 3s
4. On awaiting_approval, fetch findings
5. Respond with action: approve/fix/skip
6. When status=passed, call merge endpoint
7. Code merged to main

## CLI Commands

For non-AgentiX agents:

\\\ash
agentix gate run --intent "description" --branch "feat/name" --upstream "main"
agentix gate respond --run-id "run_..." --finding-id "..." --action "approve|fix|skip"
agentix gate status --run-id "run_..."
agentix gate merge --run-id "run_..."
agentix gate cancel --run-id "run_..."
\\\

## Response Actions

- **approve** - Accept finding, continue
- **fix** - Request auto-fix, re-run step
- **skip** - Ignore finding, continue

## Configuration

In config.yaml:

\\\yaml
pipeline:
  autoFix:
    review: 0
    test: 3
    lint: 3
    document: 3
  ciTimeoutMs: 600000
\\\

## Best Practices

1. Commit early, validate often
2. Read findings carefully
3. Use auto-fix for mechanical issues
4. Escalate design decisions
5. Monitor CI timeout
6. Use feature branches
7. Respond promptly to approvals

## Troubleshooting

- Pipeline stuck: Check logs, cancel and retry
- Branch conflict: Manually resolve conflicts
- Test not fixing: Increase autoFix limit
- PR failed: Check GitHub Actions, verify permissions
- CI timeout: Increase ciTimeoutMs or optimize tests

## Related Skills

- code-generation
- code-review
- testing
- documentation