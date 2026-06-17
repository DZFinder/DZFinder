import { AgentIdentity } from "../identity/AgentIdentity.ts";
import { IdentityRegistry } from "../identity/IdentityRegistry.ts";
import { ScopeChainBuilder } from "./ScopeChain.ts";
import type { ScopeChain } from "./types.ts";

interface DelegationResult {
  child: AgentIdentity;
  chain: ScopeChain;
}

export class DelegationManager {
  readonly chains = new Map<string, ScopeChain>();
  private readonly _identityRegistry: IdentityRegistry;

  constructor(identityRegistry: IdentityRegistry) {
    this._identityRegistry = identityRegistry;
  }

  createDelegation(
    parent: AgentIdentity,
    childName: string,
    capabilities: string[],
  ): DelegationResult {
    const parentDid = parent.did;
    const existingChain = this.chains.get(parentDid);

    let chain: ScopeChain;
    if (existingChain) {
      chain = {
        ...existingChain,
        links: [...existingChain.links],
        leafCapabilities: [...existingChain.leafCapabilities],
      };
    } else {
      chain = ScopeChainBuilder.create(
        parent.record.sponsorEmail,
        parent.record.capabilities,
      );
    }

    const child = new AgentIdentity(
      childName,
      parent.record.sponsorEmail,
      parentDid,
      capabilities,
    );

    const parentCaps =
      chain.links.length === 0
        ? chain.rootCapabilities
        : chain.leafCapabilities;

    ScopeChainBuilder.addLink(
      chain,
      {
        did: parentDid,
        capabilities: parentCaps,
        sign: (data: Buffer) => parent.sign(data),
      },
      child.did,
      capabilities,
    );

    this._identityRegistry.register(child);
    this.chains.set(child.did, chain);
    if (!this.chains.has(parentDid)) {
      this.chains.set(parentDid, chain);
    }

    return { child, chain };
  }

  getChain(agentDid: string): ScopeChain | undefined {
    return this.chains.get(agentDid);
  }

  verifyChain(agentDid: string): { valid: boolean; errors: string[] } {
    const chain = this.chains.get(agentDid);
    if (!chain) {
      return { valid: false, errors: ["No chain found for agent"] };
    }
    return ScopeChainBuilder.verify(chain);
  }
}
