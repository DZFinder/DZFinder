---
name: deep-research
description: Deep research and investigation workflow for comprehensive analysis and multi-source synthesis
domain: research
subdomain: investigation
origin: agentix
tags: [deep-research, investigation, multi-source, synthesis, comprehensive-analysis, literature-review]
tools:
  - web_search
  - web_fetch
  - grep
  - glob
  - read
---

# Deep Research

## When to Activate

Activate when a task requires thorough investigation beyond surface-level answers. This includes any request for comprehensive analysis, multi-faceted exploration of a topic, or when the stakes of being wrong are high. Distinguish from quick lookups by scope: if the question spans multiple domains or requires synthesizing conflicting information, deep research is warranted.

## Workflow

1. **Research Planning**
   - Define the research question and scope explicitly
   - Identify key dimensions and sub-questions
   - Determine credible source categories for the domain
   - Set boundaries to avoid scope creep

2. **Source Discovery**
   - Search across multiple source types (documentation, academic, community, official specs)
   - Prioritize primary sources over secondary interpretations
   - Record source provenance and credibility for each finding

3. **Source Evaluation**
   - Assess each source for recency, authority, and relevance
   - Cross-reference claims across independent sources
   - Flag sources with potential conflicts of interest
   - Discard or downgrade sources that fail evaluation criteria

4. **Multi-Source Synthesis**
   - Extract key claims and evidence from each source
   - Identify areas of consensus and disagreement
   - Reconcile conflicting information by weighing source quality
   - Build a coherent narrative from corroborated findings

5. **Fact Verification**
   - Verify critical claims through at least two independent sources
   - Test assumptions against original documentation or specifications
   - Check for outdated information by comparing publication dates
   - Document confidence level for each major finding

6. **Research Report Generation**
   - Structure findings with clear sections: context, methodology, findings, conclusions
   - Cite sources for every factual claim
   - Clearly separate verified facts from inferences and opinions
   - Include limitations and areas requiring further research

## Decision Matrix

| Research Scope | Depth Level | Approach | Source Count | Verification |
|---|---|---|---|---|
| Single concept | Shallow | Targeted search, 1-2 authoritative sources | 2-3 | Single cross-reference |
| Feature comparison | Moderate | Structured comparison framework | 3-5 | Cross-reference key claims |
| Multi-domain investigation | Deep | Systematic review, categorized sources | 5-10 | Independent verification of critical claims |
| Strategic decision support | Exhaustive | Full literature review, expert perspectives | 10+ | Multi-source triangulation for all claims |

## Examples

### Example 1: Investigating a technology for adoption
```
Input: "Should we adopt WebAssembly for our plugin system?"
Planning: Define evaluation criteria (performance, security, ecosystem, complexity)
Discovery: Search official specs, benchmarks, community discussions, security advisories
Synthesis: Build comparison of Wasm vs alternatives on each criterion
Verification: Cross-reference benchmark claims with reproducible sources
Output: Structured recommendation with evidence and confidence levels
```

### Example 2: Debugging an obscure failure
```
Input: "Service fails intermittently under high load with no error logs"
Planning: Define failure dimensions (timing, load thresholds, resource limits)
Discovery: Search known issues, source code, infrastructure docs, similar incidents
Synthesis: Map failure patterns to potential root causes
Verification: Confirm each hypothesis against observed behavior and source evidence
Output: Ranked list of probable causes with supporting evidence
```

## Anti-Patterns

- **Single-source research**: Relying on one source (e.g., a single blog post) for conclusions. Always cross-reference.
- **No verification**: Accepting claims at face value without checking against independent sources or original documentation.
- **Confirmation bias**: Seeking only sources that support a pre-existing assumption. Actively search for contradictory evidence.
- **Scope creep**: Expanding research beyond the defined question without recalibrating effort.
- **Uncited claims**: Presenting findings without source attribution, making verification impossible for the reader.
- **Stale information**: Using outdated sources without checking for more recent developments.
