export type RingLevel = 0 | 1 | 2 | 3;

export interface RingAssignment {
  agentDid: string;
  ring: RingLevel;
  assignedAt: string;
  expiresAt?: string;
  reason: string;
}

export interface RingElevationRequest {
  agentDid: string;
  fromRing: RingLevel;
  toRing: RingLevel;
  reason: string;
  duration: number;
  approvedBy?: string;
}

export const TOOL_RING_REQUIREMENTS: Record<string, RingLevel> = {
  execute_code: 2,
  write_file: 2,
  delete_file: 1,
  spawn_subagent: 1,
  read_file: 3,
  search_knowledge_base: 3,
  manage_skill: 1,
  execute_bash: 0,
  memory_store: 3,
  memory_search: 3,
  memory_list: 3,
  tool_search: 3,
  read_skill_file: 3,
};

export const DEFAULT_RING: RingLevel = 2;
