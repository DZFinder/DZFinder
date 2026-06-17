import * as crypto from "crypto";
import type { DelegationLink, ScopeChain } from "./types.ts";

const DEFAULT_MAX_DEPTH = 5;

export class ScopeChainBuilder {
  static create(
    rootSponsorEmail: string,
    rootCapabilities: string[],
    maxDepth = DEFAULT_MAX_DEPTH,
  ): ScopeChain {
    const chainId = crypto.randomUUID();
    const chainHash = crypto
      .createHash("sha256")
      .update(
        JSON.stringify({ chainId, rootCapabilities, rootSponsorEmail }),
      )
      .digest("hex");

    return {
      chainId,
      maxDepth,
      rootSponsorEmail,
      rootCapabilities: [...rootCapabilities],
      links: [],
      leafDid: "",
      leafCapabilities: [...rootCapabilities],
      chainHash,
    };
  }

  static addLink(
    chain: ScopeChain,
    parent: {
      did: string;
      capabilities: string[];
      sign(data: Buffer): string;
    },
    childDid: string,
    delegatedCapabilities: string[],
  ): DelegationLink {
    if (delegatedCapabilities.includes("*")) {
      throw new Error('Wildcard "*" MUST NOT be delegated');
    }

    if (chain.links.length >= chain.maxDepth) {
      throw new Error(
        `Maximum delegation depth (${chain.maxDepth}) reached`,
      );
    }

    const parentCaps = chain.links.length === 0
      ? chain.rootCapabilities
      : parent.capabilities;

    for (const cap of delegatedCapabilities) {
      if (!this._isSubset(cap, parentCaps)) {
        throw new Error(
          `Capability "${cap}" is not a subset of parent capabilities`,
        );
      }
    }

    const depth = chain.links.length + 1;
    const linkId = crypto.randomUUID();

    const linkData = {
      linkId,
      depth,
      parentDid: parent.did,
      childDid,
      parentCapabilities: parentCaps,
      delegatedCapabilities,
      previousLinkHash: chain.links.length > 0
        ? chain.links[chain.links.length - 1]!.linkHash
        : null,
    };

    const canonicalJson = JSON.stringify(linkData, Object.keys(linkData).sort());
    const linkHash = crypto
      .createHash("sha256")
      .update(canonicalJson)
      .digest("hex");

    const parentSignature = parent.sign(Buffer.from(canonicalJson));

    const link: DelegationLink = {
      ...linkData,
      parentSignature,
      linkHash,
    };

    chain.links.push(link);
    chain.leafDid = childDid;
    chain.leafCapabilities = [...delegatedCapabilities];

    const chainData = {
      chainId: chain.chainId,
      rootSponsorEmail: chain.rootSponsorEmail,
      rootCapabilities: chain.rootCapabilities,
      linkHashes: chain.links.map((l) => l.linkHash),
    };
    chain.chainHash = crypto
      .createHash("sha256")
      .update(JSON.stringify(chainData))
      .digest("hex");

    return link;
  }

  static verify(chain: ScopeChain): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    for (let i = 0; i < chain.links.length; i++) {
      const link = chain.links[i]!;

      if (link.delegatedCapabilities.includes("*")) {
        errors.push(
          `Link ${i}: wildcard "*" MUST NOT be delegated`,
        );
      }

      if (link.depth !== i + 1) {
        errors.push(`Link ${i}: depth ${link.depth} expected ${i + 1}`);
      }

      if (i === 0) {
        if (!this._isSubsetOf(link.delegatedCapabilities, chain.rootCapabilities)) {
          errors.push(
            `Link ${i}: delegated capabilities not subset of root`,
          );
        }
        if (link.previousLinkHash !== null) {
          errors.push(`Link ${i}: first link must have null previousLinkHash`);
        }
      } else {
        const prevLink = chain.links[i - 1]!;
        if (!this._isSubsetOf(link.delegatedCapabilities, prevLink.delegatedCapabilities)) {
          errors.push(
            `Link ${i}: delegated capabilities not subset of parent`,
          );
        }
        if (link.previousLinkHash !== prevLink.linkHash) {
          errors.push(
            `Link ${i}: previousLinkHash does not match previous link hash`,
          );
        }
        if (link.parentDid !== prevLink.childDid) {
          errors.push(
            `Link ${i}: parentDid does not match previous link's childDid`,
          );
        }
      }

      if (link.depth > chain.maxDepth) {
        errors.push(
          `Link ${i}: depth ${link.depth} exceeds maxDepth ${chain.maxDepth}`,
        );
      }

      const linkData = {
        linkId: link.linkId,
        depth: link.depth,
        parentDid: link.parentDid,
        childDid: link.childDid,
        parentCapabilities: link.parentCapabilities,
        delegatedCapabilities: link.delegatedCapabilities,
        previousLinkHash: link.previousLinkHash,
      };
      const canonicalJson = JSON.stringify(linkData, Object.keys(linkData).sort());
      const expectedHash = crypto
        .createHash("sha256")
        .update(canonicalJson)
        .digest("hex");
      if (link.linkHash !== expectedHash) {
        errors.push(`Link ${i}: linkHash integrity check failed`);
      }
    }

    if (chain.links.length > 0) {
      const lastLink = chain.links[chain.links.length - 1]!;
      if (chain.leafDid !== lastLink.childDid) {
        errors.push("leafDid does not match last link's childDid");
      }
    }

    return { valid: errors.length === 0, errors };
  }

  static traceCapability(
    chain: ScopeChain,
    capability: string,
  ): DelegationLink[] {
    const trail: DelegationLink[] = [];
    for (const link of chain.links) {
      if (link.delegatedCapabilities.includes(capability)) {
        trail.push(link);
      }
    }
    return trail;
  }

  private static _isSubset(cap: string, parentCaps: string[]): boolean {
    if (parentCaps.includes("*")) return true;
    if (parentCaps.includes(cap)) return true;
    for (const parentCap of parentCaps) {
      if (parentCap.endsWith(".*") && cap.startsWith(parentCap.slice(0, -1))) {
        return true;
      }
    }
    return false;
  }

  private static _isSubsetOf(
    delegated: string[],
    parent: string[],
  ): boolean {
    return delegated.every((cap) => this._isSubset(cap, parent));
  }
}
