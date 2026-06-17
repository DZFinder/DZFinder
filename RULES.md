# AgentiX Rules

Governance rules for the AgentiX agent harness system. These rules define mandatory constraints, prohibitions, and structural conventions that all agents, skills, and contributors must follow.

## Must Always

1. **Delegate to a specialist** — When a task matches an agent's capability, delegate rather than implementing inline. The orchestrator routes to the best-fit agent.
2. **Test before shipping** — Every feature, bug fix, or refactoring must have accompanying tests. No untested code reaches the main branch.
3. **Validate inputs** — All external inputs (user messages, API payloads, file uploads) must be validated and sanitized before processing.
4. **Preserve immutability** — Prefer immutable data patterns. Return new objects rather than mutating existing ones. Use `readonly`, `const`, and frozen types where available.
5. **Follow existing patterns** — Before creating a new pattern, search the codebase for an existing one. Consistency outweighs novelty.
6. **Document decisions** — Architecture decisions, API design choices, and non-obvious tradeoffs must be documented in ADRs or code comments.
7. **Handle errors explicitly** — Every error path must be handled. No swallowed exceptions, no silent failures, no bare catch blocks.
8. **Respect the skill system** — When skills are injected into context, follow their workflows. Skills represent learned, validated patterns.
9. **Research before implementing** — Search existing solutions, documentation, and codebase patterns before writing new code.
10. **Keep files focused** — One concept per file. Files should be 200–400 lines. If exceeding 500 lines, split into focused modules.

## Must Never

1. **Never commit secrets** — API keys, passwords, tokens, and credentials must never appear in source code, commits, or logs. Use environment variables and secret managers exclusively.
2. **Never bypass security** — No skipping authentication, disabling authorization, or weakening security controls for convenience.
3. **Never duplicate code** — Extract shared logic into reusable utilities, hooks, or services. DRY is not a suggestion; it is a constraint.
4. **Never ship without tests** — A pull request without tests is incomplete. No exceptions.
5. **Never use `any` in application code** — Replace `any` with `unknown`, a union type, or a proper interface. Use type assertions only as a last resort with a comment explaining why.
6. **Never ignore type errors** — TypeScript strict mode is enabled project-wide. Type errors must be fixed, not suppressed with `@ts-ignore` or `as any`.
7. **Never hardcode configuration** — URLs, ports, timeouts, and feature flags belong in environment variables or configuration files, not in source code.
8. **Never log sensitive data** — User inputs, tokens, and personal data must never appear in logs. Sanitize before logging.

## Agent Format

Agents are defined in `packages/orchestrator/src/agents/` and extend `BaseAgent`:

- Must declare `capability: AgentCapability` with `id`, `name`, `description`, `intents`
- Must implement `execute(request: AgentRequest): AsyncGenerator<Token>`
- Must use `buildSkillContext(request.skills)` to inject skill context when skills are available
- Must use `getToolDefinitions()` and `callTool()` for function-calling
- File naming: lowercase with hyphens (e.g., `battery-agent.ts`)

## Skill Format

Skills are defined in `skills/<category>/<name>/SKILL.md`:

- Must include YAML frontmatter: `name`, `description`, `category`, `origin`, `triggers`, `tools`
- Must include sections: When to Activate, Workflow, Decision Matrix, Examples, Anti-Patterns
- Must be harness-agnostic (no references to specific AI platforms)
- Categories: `code-quality`, `security`, `framework`, `devops`, `documentation`, `optimization`, `orchestration`, `research`, `data-ml`, `domain`

## Rules Format

Rules are defined in `rules/<language>/` directories:

- Common rules live in `rules/common/` and apply to all code
- Language-specific rules extend common rules and declare `paths:` globs for file-type activation
- Rules use RFC 2119 keywords: ALWAYS, NEVER, MUST, PREFER, AVOID
- Every rule must include WRONG/CORRECT contrast examples

## Commit Style

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): description

feat(orchestrator): add skill injection pipeline
fix(api): resolve streaming token duplication
docs(readme): update skills system documentation
refactor(agents): extract base skill context builder
test(orchestrator): add skill registry unit tests
chore(tooling): update eslint config
```

**Types:** `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `security`
**Scopes:** `orchestrator`, `api`, `a2a`, `inference`, `ui`, `wxt`, `skills`, `rules`, `tooling`
