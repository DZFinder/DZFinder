import type { RingLevel } from "./types.ts";
import { TOOL_RING_REQUIREMENTS, DEFAULT_RING } from "./types.ts";

export class RingEnforcer {
  enforce(ring: RingLevel, toolName: string): boolean {
    const required = TOOL_RING_REQUIREMENTS[toolName] ?? DEFAULT_RING;
    return ring <= required;
  }

  getRequiredRing(toolName: string): RingLevel {
    return TOOL_RING_REQUIREMENTS[toolName] ?? DEFAULT_RING;
  }
}
