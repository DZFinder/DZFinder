---
name: knowledge-base-wiki
description: Knowledge base wiki generation and maintenance for creating structured, interlinked, RAG-optimized knowledge artifacts.
domain: battery
subdomain: knowledge
origin: agentix
tags: [knowledge-base, wiki-generation, structured-documentation, rag-optimized, interlinked-docs, knowledge-artifacts]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# Knowledge Base Wiki Generation and Maintenance

## When to Activate

Activate when generating wiki documents from source material, building structured knowledge bases, creating interlinked reference wikis, or optimizing knowledge artifacts for retrieval-augmented generation. Applies to documentation wikis, technical reference bases, and organizational knowledge management.

## Workflow

1. **Document Ingestion** - Parse source documents (PDF, markdown, HTML, plain text) and extract structured content. Identify entities, definitions, procedures, and relationships during ingestion.
2. **Wiki Structure** - Organize wiki pages into a hierarchical structure with clear naming conventions. Each page covers one topic. Use consistent frontmatter (title, tags, related, source_ref).
3. **Wikilink Convention** - Link pages using `[[PageName]]` or `[[PageName|display text]]` syntax. Ensure bidirectional linking: if A links to B, B should reference A in its related pages. Link on first mention of a term that has its own page.
4. **Triple Notation** - Capture key relationships as subject-predicate-object triples (e.g., `LFP - has_nominal_voltage - 3.2V`). Triples enable graph traversal, consistency checking, and structured retrieval.
5. **RAG Optimization** - Structure pages for optimal chunk retrieval: lead with a concise summary, use consistent heading hierarchy, keep sections self-contained, and include keyword-rich headings. Tag pages with domain, type, and audience metadata.

## Decision Matrix

| Document Type | Wiki Strategy |
|---|---|
| Technical specification | One page per component/spec, link dependencies, extract parameter triples |
| Procedure / SOP | One page per procedure, link prerequisites and safety notes, structured steps |
| Research paper | One page per paper with summary, link cited works, extract key findings as triples |
| Meeting notes / decisions | One page per meeting, link action items and referenced topics, tag by project |
| Reference manual | One page per concept/API, link related concepts, consistent template per entry type |

## Examples

- Converting a battery testing standard PDF into a wiki with separate pages for each test type, linked safety limits, and parameter triples extracted from specification tables.
- Building a knowledge base where `[[CC-CV Charge]]` links to `[[Constant Current]]`, `[[Constant Voltage]]`, and `[[Cutoff Current]]`, with triples like `CC-CV_Charge - has_phase - CC_phase`.
- Restructuring a flat 50-page wiki into a hierarchical structure with category pages and bidirectional links, improving retrieval recall by 30%.

## Anti-Patterns

- **Flat wikis with no links** - A wiki where pages exist in isolation provides none of the navigational or retrieval benefits of a knowledge graph.
- **No traceability** - Wiki content without source references makes it impossible to verify accuracy or update when sources change.
- **Outdated wikis** - Wikis without maintenance schedules and staleness checks accumulate rot, eroding trust and retrieval quality over time.
