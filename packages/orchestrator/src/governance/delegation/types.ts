export interface DelegationLink {
  linkId: string;
  depth: number;
  parentDid: string;
  childDid: string;
  parentCapabilities: string[];
  delegatedCapabilities: string[];
  parentSignature: string;
  linkHash: string;
  previousLinkHash: string | null;
}

export interface ScopeChain {
  chainId: string;
  maxDepth: number;
  rootSponsorEmail: string;
  rootCapabilities: string[];
  links: DelegationLink[];
  leafDid: string;
  leafCapabilities: string[];
  chainHash: string;
}

export interface UserContext {
  userId: string;
  userEmail?: string;
  roles: string[];
  permissions: string[];
  issuedAt: string;
  expiresAt?: string;
}
