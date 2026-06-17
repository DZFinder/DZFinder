import { CoreWorkflowMiddleware, type BeforeAgentResult } from "../CoreWorkflowMiddleware.ts";
import type { MiddlewareContext } from "../AgentMiddleware.ts";
import { PipelineState } from "../PipelineState.ts";

const REFERENCE_REQUIRED_DOMAINS = new Set(["code", "battery", "devops"]);

export class ReferenceEngineMiddleware extends CoreWorkflowMiddleware {
  readonly name = "core-reference-engine";
  readonly phaseName = "reference-engine";
  readonly hook = "before_agent" as const;

  async beforeAgent(ctx: MiddlewareContext, state: PipelineState): Promise<BeforeAgentResult> {
    if (state.isPhaseComplete("reference-engine")) {
      return { directives: [], blocked: false };
    }

    if (!state.shouldRunReferenceEngine()) {
      state.markPhase("reference-engine", true, true, "Not applicable for this complexity level");
      return { directives: [], blocked: false };
    }

    const domain = state.domain ?? "general";
    if (!REFERENCE_REQUIRED_DOMAINS.has(domain) && state.complexity !== "complex") {
      state.markPhase("reference-engine", true, true, "Domain does not require references at this complexity");
      return { directives: [], blocked: false };
    }

    if (state.referencesLocated) {
      state.markPhase("reference-engine", true);
      return { directives: [], blocked: false };
    }

    const directive = this.buildReferenceDirective(domain, state);

    if (state.planValidated && !state.referencesLocated) {
      return {
        directives: [directive],
        blocked: true,
        blockReason: `No references have been located for this ${domain} task. Search for proven implementations, standards, or patterns before building from assumptions.`,
      };
    }

    return { directives: [directive], blocked: false };
  }

  private buildReferenceDirective(domain: string, state: PipelineState): string {
    const domainGuide = this.getDomainReferenceGuide(domain);

    return `REFERENCE ENGINE: Build on Proven Foundations

NO BUILDING WITHOUT A REFERENCE. Before implementing, locate the best existing reference.

Search Protocol:
1. CLASSIFY — Domain: ${domain}
2. ROUTE — Search the appropriate reference sources
3. SEARCH — Internal codebase, external libraries/packages, industry standards
4. EXTRACT — Isolate the patterns that make references excellent
5. PRESENT — Show references and recommended approach
6. BUILD — Implement using the reference as foundation

${domainGuide}

Reference Quality Criteria:
- Production/field usage (High priority)
- Authority — Is the source recognized? (High priority)
- Maintenance — Is it current? (High priority)
- Documentation — Are patterns explained? (Medium)
- Test coverage/validation — Has it been validated? (Medium)

After locating references, explain WHY you chose specific patterns from specific references.`;
  }

  private getDomainReferenceGuide(domain: string): string {
    const guides: Record<string, string> = {
      code: `CODE References:
- Search codebase for existing implementations of similar features
- Check for established libraries that solve this problem
- Look for framework-specific patterns and starter templates
- Key sources: existing codebase, npm/pypi packages, framework docs, GitHub examples`,
      battery: `BATTERY References:
- Search for industry standards (IEC 62660, SAE J2464, GB/T)
- Look for published procedures and existing scripts
- Check ECM simulation examples and chemistry-specific OCV-SOC lookup tables
- Key sources: standards docs, published papers, existing project scripts, equipment manuals`,
      devops: `DEVOPS References:
- Search for official starter workflows and templates
- Check existing pipelines and configurations
- Look for platform-specific best practices
- Key sources: GitHub starter workflows, Docker compose examples, monitoring templates`,
      document: `DOCUMENT References:
- Search for existing templates and style guides
- Look for industry-standard report formats
- Check documentation patterns from leading projects`,
      research: `RESEARCH References:
- Search Google Scholar, Semantic Scholar for published work
- Look for existing analyses and methodologies
- Check for ADR templates and decision records`,
      general: `Search for existing implementations, libraries, and patterns before building from scratch.`,
    };
    return guides[domain] ?? "Search for existing implementations, libraries, and patterns before building from scratch.";
  }
}
