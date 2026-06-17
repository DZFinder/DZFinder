---
name: git-workflow
description: Git workflow and branching strategies covering trunk-based development, feature branches, conventional commits, interactive rebase, and conflict resolution
domain: devops
subdomain: version-control
origin: agentix
tags: [git-workflow, branching, trunk-based, conventional-commits, rebase, conflict-resolution]
tools:
  - bash
  - glob
  - grep
  - read
  - edit
  - write
---

# Git Workflow and Branching Strategies

## When to Activate

- Choosing or establishing a branching strategy for a team
- Writing or reviewing commit messages and pull requests
- Resolving merge conflicts or cleaning up commit history
- Setting up repository conventions (branch naming, commit format)
- Troubleshooting git issues (lost commits, diverged branches)

## Workflow

1. **Assess team and project** — Team size, release cadence, and coordination needs determine the workflow
2. **Select branching strategy** — Use the Decision Matrix to match team size to workflow
3. **Establish conventions** — Branch naming, commit format, PR size limits, review requirements
4. **Implement the workflow** — Configure branch protection, CI triggers, and merge policies
5. **Enforce consistently** — Use automated checks for commit format, branch naming, and PR requirements
6. **Review and adapt** — Periodically evaluate if the workflow serves the team or creates friction

## Branching Strategies

### Trunk-Based Development

- All developers commit to `main` (trunk) frequently — at least daily
- Short-lived feature branches (< 1 day) may be used with PR review
- Feature flags hide incomplete work in the trunk
- Continuous integration is mandatory — broken main blocks everyone

**When to use**: Small to medium teams, strong CI/CD, high deployment frequency

### Feature Branch Workflow

- Each feature or fix gets its own branch off `main`
- Branch is kept up to date with `main` via rebase or merge
- Pull request is opened for review before merging
- Branch is deleted after merge

**When to use**: Teams needing code review gates, regulated environments

### Gitflow

- Long-lived `main` (production) and `develop` (integration) branches
- Feature branches from `develop`; release branches from `develop`
- Hotfix branches from `main`, merged back to both `main` and `develop`

**When to use**: Scheduled releases, teams that need a clear release cycle

### Conventional Commits

Format: `type(scope): description`

| Type     | Purpose                              |
|----------|--------------------------------------|
| feat     | New feature                          |
| fix      | Bug fix                              |
| docs     | Documentation only                   |
| style    | Formatting, no code change           |
| refactor | Code restructuring, no behavior change |
| test     | Adding or updating tests             |
| chore    | Build, tooling, dependencies         |
| perf     | Performance improvement              |

Example: `feat(auth): add OAuth2 login support`

Benefits:
- Automatic changelog generation
- Semantic versioning derivation
- Searchable commit history

### Interactive Rebase

Use to clean up commit history before merging:

```bash
# Rebase last N commits interactively
git rebase -i HEAD~N

# Common actions:
# pick   — keep commit as-is
# squash — merge into previous commit
# reword — keep changes, edit message
# drop   — remove commit entirely
# reorder — move commits by rearranging lines
```

When to rebase:
- Squashing WIP commits into a clean logical unit
- Reordering commits for clearer narrative
- Updating feature branch with latest main

### Conflict Resolution

1. **Rebase frequently** — Resolve small conflicts often rather than one large one
2. **Understand both sides** — Read both versions before choosing; don't blindly accept yours
3. **Resolve in small chunks** — Address one conflict at a time; commit after each resolution
4. **Run tests after resolving** — Ensure the merged result is correct
5. **Pair on complex conflicts** — Two perspectives reduce mistakes in tangled merges

## Decision Matrix

| Team Size | Release Cadence    | Recommended Workflow   | Branch Lifetime  |
|-----------|--------------------|------------------------|------------------|
| 1–3       | Continuous         | Trunk-based            | < 1 day          |
| 4–10      | Continuous/weekly  | Trunk-based + feature flags | < 2 days    |
| 4–10      | Biweekly/sprint    | Feature branches       | < 1 sprint       |
| 10–30     | Sprint-based       | Feature branches + review | < 1 sprint    |
| 30+       | Scheduled releases | Gitflow                | Bounded by release |
| Open source | Any              | Feature branches + strict review | Varies     |

## Examples

### Example 1: Trunk-Based Development with Feature Flags

```bash
# Create short-lived branch
git checkout -b add-export-btn main

# Commit work with conventional commit
git commit -m "feat(export): add CSV export button behind feature flag"

# Rebase on latest main before PR
git fetch origin
git rebase origin/main

# Push and open PR; merge same day
git push origin add-export-btn
```

### Example 2: Squashing WIP Commits Before Merge

```bash
# Feature branch has 5 WIP commits
git rebase -i HEAD~5

# In editor, squash commits 2–5 into 1:
# pick   a1b2c3 feat(auth): start OAuth2 implementation
# squash d4e5f6 fix typo
# squash g7h8i9 add tests
# squash j1k2l3 handle edge case
# squash m4n5o6 update docs

# Result: one clean commit
```

### Example 3: Branch Naming Convention

```
feature/JIRA-123-add-user-export
bugfix/JIRA-456-fix-login-timeout
hotfix/JIRA-789-patch-security-vuln
chore/JIRA-012-update-dependencies
```

## Anti-Patterns

| Anti-Pattern                          | Why It Hurts                                      | Fix                                               |
|---------------------------------------|---------------------------------------------------|---------------------------------------------------|
| Long-lived feature branches           | Massive merge conflicts; drift from main          | Merge/rebase daily; keep branches < 2 days        |
| Merge commits without squashing       | Cluttered history; hard to bisect and revert      | Squash-merge PRs or rebase before merging         |
| Force-pushing shared branches         | Overwrites others' work; breaks collaborators     | Never force-push `main`; only force-push own feature branches |
| Vague commit messages                 | "fix stuff" is not searchable or understandable   | Use conventional commits with descriptive messages |
| Committing secrets                    | Credentials leak even after removal               | Use secret scanning; rotate immediately if leaked |
| Binary files in git                   | Repository bloat; slow clones                     | Use Git LFS or artifact storage                   |
| Not using .gitignore                  | Build artifacts and secrets committed accidentally | Maintain a thorough .gitignore per project type   |
