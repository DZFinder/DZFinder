---
name: codebase-exploration
description: Systematic codebase exploration and understanding workflow for navigating unfamiliar code
domain: research
subdomain: codebase
origin: agentix
tags: [codebase-exploration, code-navigation, codebase-structure, unfamiliar-code, architecture-discovery, dependency-mapping]
tools:
  - glob
  - grep
  - read
---

# Codebase Exploration

## When to Activate

Activate when encountering an unfamiliar codebase, needing to understand how a system works, onboarding to a new project, or investigating a feature that spans multiple modules. Any task that requires understanding existing code before modifying it warrants structured exploration rather than ad-hoc reading.

## Workflow

1. **Architecture Discovery**
   - Start with high-level structure: directory layout, top-level files, configuration
   - Read README, CONTRIBUTING, and any architecture documentation first
   - Identify the architectural style (monolith, microservices, plugin-based, etc.)
   - Map the top-level directories to functional domains

2. **Entry Point Identification**
   - Find the main entry points (main function, index files, CLI handlers, API routes)
   - Trace the request/command flow from entry to response
   - Identify the framework and its conventions (routing, middleware, lifecycle hooks)
   - Map initialization and bootstrapping sequences

3. **Dependency Mapping**
   - Catalog external dependencies from package manifests (package.json, requirements.txt, Cargo.toml, go.mod)
   - Distinguish framework dependencies from utility libraries
   - Map internal module dependencies by tracing imports across files
   - Identify dependency boundaries and interface contracts

4. **Pattern Recognition**
   - Identify recurring patterns: error handling, logging, data access, state management
   - Find the conventions: naming, file organization, export style, testing approach
   - Detect abstraction layers and their responsibilities
   - Note anti-patterns or technical debt that may affect navigation

5. **Documentation Generation**
   - Produce a structured summary of findings: architecture overview, key modules, data flow
   - Create a module map with responsibilities and interdependencies
   - Document conventions and patterns discovered for future reference
   - Highlight areas of complexity or ambiguity that warrant deeper investigation

## Decision Matrix

| Exploration Goal | Strategy | Starting Point | Depth |
|---|---|---|---|
| Fix a specific bug | Targeted trace | Error location / stack trace | Follow call chain up and down |
| Add a feature | Adjacent exploration | Similar existing feature | Understand the pattern, then replicate |
| Understand architecture | Top-down survey | README, directory structure, config | Broad overview, then deep dive on key modules |
| Refactor a module | Boundary mapping | Module entry and exports | Map all consumers and dependencies |
| Onboard to project | Full orientation | Entry points and core domain | Progressive depth across all domains |

## Examples

### Example 1: Understanding a web API project
```
1. Architecture: Read README → Express.js monolith, src/ directory
2. Entry points: src/index.ts → routes/, middleware chain
3. Dependencies: package.json → core: express, pg, zod; utils: lodash, date-fns
4. Patterns: Route → validator → controller → service → repository
5. Document: "Express monolith with layered architecture. Routes in src/routes/, business logic in src/services/, data access in src/repositories/"
```

### Example 2: Navigating a plugin-based system
```
1. Architecture: Plugin registry pattern, core/ + plugins/
2. Entry points: Core loader → plugin discovery → lifecycle hooks
3. Dependencies: Core exposes plugin API; plugins consume only the API
4. Patterns: Each plugin exports register(), implements lifecycle hooks
5. Document: "Plugin architecture. Core provides extension points via hooks. Plugins are self-contained modules under plugins/"
```

### Example 3: Investigating a data pipeline
```
1. Architecture: DAG-based pipeline, jobs/ directory with task definitions
2. Entry points: Scheduler entry → DAG parser → task executor
3. Dependencies: Internal task dependency graph; external: message queue, database
4. Patterns: Each job declares inputs/outputs; scheduler resolves execution order
5. Document: "DAG pipeline. Jobs declare dependencies. Scheduler resolves and executes in topological order."
```

## Anti-Patterns

- **Reading code linearly**: Starting at line 1 of a file and reading top-to-bottom. Instead, follow the execution flow and jump between modules.
- **No note-taking**: Exploring without recording findings, forcing repeated re-discovery. Document as you go.
- **Ignoring tests**: Tests reveal intended behavior, edge cases, and usage patterns. Read tests alongside implementation.
- **Skipping configuration**: Config files, environment variables, and build scripts reveal architecture decisions and runtime behavior.
- **Depth-first on first module**: Getting lost in details of the first module encountered. Survey broadly first, then dive deep.
- **Assuming conventions**: Imposing familiar patterns onto an unfamiliar codebase. Observe what the code actually does, not what you expect.
