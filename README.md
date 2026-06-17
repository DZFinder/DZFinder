# AgentiX Project Architecture & Guidelines

Welcome to the AgentiX repository. To maintain a clean, scaling, and highly predictable codebase, we adhere strictly to the following architectural guidelines.

## 1. Modular Feature Development
All development should be done in isolated, feature-specific modules. This ensures that any piece of the system can be swapped out, upgraded, or deprecated in the future without breaking the core system. 
- Try to avoid monolithic architectures.
- Keep dependencies explicit.

## 2. Directory Structure Conventions
To prevent random and unstructured organization, the following top-level directories have strict, designated purposes. **Do not place items outside of their designated domain.**

### `/skills/`
**Purpose:** Stores all Agent Instruction Prompts, Persona Profiles, and System Guidelines.
- **Rule:** If it is a `.md` file meant to serve as a system prompt, rubric, or behavioral instruction for an LLM/Agent, it belongs here. 
- *Example:* `/skills/Knowledgeskill.md` should live here, *not* buried inside the data assets folder.

### `/Tools/` (or `/tools/`)
**Purpose:** Stores all isolated scripts, utility files, external integrations, and executable CLI components used by the Main Application or by Agents.
- **Rule:** If it's an orchestration Python script, a standalone node utility, or a helper conversion tool (like Office-to-PDF converters or inventory searches), it lives here.
- *Example:* `inventory_search.py` belongs here.

### `/agents/`
**Purpose:** Stores specific Agent character logic, class wrappers, or localized architectures that define how an Agent is initialized and hooked into the system.
- **Rule:** When creating a new Agent (e.g., Librarian Agent, Retrieval Agent), their core behavioral objects should be organized together.

### `/data/`
**Purpose:** Stores static data, output wikis, knowledge base documents, and inventory files.
- **Rule:** Only data artifacts go here. No code, no agent prompts, and no scripts.

---

## 3. No Regex-Based Routing or Decision Making

**Regex is banned for intent classification, request routing, and decision logic.**

The orchestrator, agents, and API routes must use LLM-based understanding to decide how to handle a request. The flow progresses through orchestration, skill selection, and tool execution — all driven by the LLM reading the full context of the conversation (system messages, workspace access, page context, user intent).

**Why:**
- Regex cannot understand context. `"folder"`, `"directory"`, `"workspace"`, `"project"` all mean the same thing — regex treats them differently.
- Regex cannot adapt. Every new capability requires updating a brittle pattern list.
- The LLM already understands intent from context. Use it.

**Correct flow:**
1. User message arrives with full context (workspace folders, page snapshots, attached files) injected as system messages
2. The LLM-based router reads everything and classifies intent
3. The orchestrator delegates to the right agent
4. The agent reads the same context and selects the right tools
5. The agent executes and returns results

**What was removed:**
- `isTrivial` regex in `agentRoutes.ts` — replaced with unconditional orchestrator routing
- Selective system message filtering in agents — agents now receive ALL system messages (workspace access, page context, etc.)

**What this means for contributors:**
- Never add regex-based intent detection. If you need routing, add it as an agent or improve the LLM-based router.
- Never filter system messages in agents. The frontend injects context the LLM needs — stripping it breaks workspace access, page interaction, and other features silently.
- If an agent needs its own system prompt, prepend it. Don't replace user-injected context.

---
*Following these strict conventions allows our AI infrastructure and general application architecture to remain consistent, easily debuggable, and extensible.*
