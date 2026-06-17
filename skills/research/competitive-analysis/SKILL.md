---
name: competitive-analysis
description: Competitive and market analysis workflow for strategic positioning and gap identification
domain: research
subdomain: market
origin: agentix
tags: [competitive-analysis, market-research, competitor-analysis, strategic-positioning, gap-analysis, benchmarking]
tools:
  - web_search
  - web_fetch
  - grep
  - glob
  - read
---

# Competitive Analysis

## When to Activate

Activate when evaluating market position, assessing competitive threats, planning feature development based on market gaps, or preparing strategic recommendations. Distinguish from general research by the strategic decision-making context: if the output will inform a build/buy/partner decision, pricing strategy, or feature prioritization, competitive analysis is the right approach.

## Workflow

1. **Competitor Identification**
   - Define the market segment and customer profile precisely
   - Identify direct competitors (same product category, same audience)
   - Identify indirect competitors (different product, same job-to-be-done)
   - Identify emerging or adjacent players that could pivot into the space
   - Categorize competitors by threat level and relevance

2. **Feature Comparison**
   - Build a structured comparison matrix across key capability dimensions
   - Evaluate each competitor against the dimensions using public information
   - Include non-functional dimensions: pricing, support, ecosystem, onboarding
   - Mark capabilities as: present, partial, absent, or unknown
   - Weight dimensions by customer priority, not vendor emphasis

3. **Market Positioning**
   - Map competitors on a positioning grid (e.g., simplicity vs. power, cost vs. capability)
   - Identify positioning clusters and whitespace opportunities
   - Analyze messaging and value propositions of each competitor
   - Determine how each competitor differentiates and for whom

4. **Gap Analysis**
   - Identify features customers need that no competitor adequately addresses
   - Find underserved segments within the target market
   - Detect capability gaps in your own offering relative to the field
   - Prioritize gaps by: customer demand, competitive advantage potential, implementation feasibility

5. **Strategic Recommendations**
   - Synthesize findings into actionable recommendations
   - Tie each recommendation to specific evidence from the analysis
   - Classify recommendations as: offensive (exploit gaps), defensive (close gaps), or differentiating (reposition)
   - Include risk assessment for each recommendation

## Decision Matrix

| Analysis Depth | Scope | Competitor Count | Dimensions | Time Investment |
|---|---|---|---|---|
| Quick scan | Feature-level snapshot | 2-3 direct | 5-8 key features | 1-2 hours |
| Standard comparison | Feature + positioning | 3-5 direct + 2 indirect | 10-15 dimensions | Half day |
| Deep dive | Full market landscape | 5-8 direct + 3-5 indirect | 20+ dimensions | 1-2 days |
| Strategic audit | Comprehensive with trends | All significant players | Custom framework | Multi-day |

## Examples

### Example 1: Evaluating a new product category entry
```
Scope: Standard comparison
Competitors: 4 direct (Same category), 3 indirect (Adjacent solutions)
Dimensions: Core features, pricing tiers, integration ecosystem, support quality, onboarding time
Gaps found: No competitor offers real-time collaboration; pricing opacity across the board
Recommendation: Enter with transparent pricing and collaboration as differentiator (offensive + differentiating)
```

### Example 2: Feature prioritization for existing product
```
Scope: Quick scan
Competitors: 2 direct competitors
Dimensions: Top 8 requested features by customer feedback
Gaps found: Competitor A has advanced analytics; Competitor B has mobile app
Recommendation: Prioritize analytics (defensive — close gap), defer mobile (offensive — wait for market validation)
```

### Example 3: Market expansion assessment
```
Scope: Deep dive
Competitors: 6 direct, 4 indirect, 2 emerging
Dimensions: Full feature matrix, market share estimates, customer sentiment, pricing strategy
Gaps found: Enterprise segment underserved; compliance features are table stakes but poorly implemented
Recommendation: Build compliance-first for enterprise (differentiating), partner for integration ecosystem (offensive)
```

## Anti-Patterns

- **Shallow comparison**: Listing features as checkmarks without evaluating depth, quality, or usability. A feature present in two products may differ vastly in implementation quality.
- **Ignoring indirect competitors**: Only analyzing direct competitors misses substitution threats. Customers hire products for jobs, not categories.
- **No actionable insights**: Presenting data without strategic interpretation. Every analysis must answer: "So what should we do?"
- **Static snapshot**: Treating the analysis as a one-time exercise. Competitors evolve; analyses should note trends and update periodically.
- **Feature-count thinking**: Equating more features with better positioning. Weight by customer value, not feature count.
- **Confirmation bias in gaps**: Declaring a gap exists because you want to fill it, not because evidence supports unmet customer need.
