import * as crypto from "crypto";
import type { AgentDIDString } from "./types.ts";

const DID_PREFIX = "did:agentix:";
const DID_REGEX = /^did:agentix:[0-9a-f]{32}$/;

export class AgentDID {
  private constructor(private readonly _did: AgentDIDString) {}

  static generate(): AgentDID {
    const hex = crypto.randomBytes(16).toString("hex");
    return new AgentDID(`${DID_PREFIX}${hex}` as AgentDIDString);
  }

  static parse(s: string): AgentDID {
    if (!DID_REGEX.test(s)) {
      throw new Error(`Invalid AgentDID format: "${s}". Expected did:agentix:<32-hex-chars>`);
    }
    return new AgentDID(s as AgentDIDString);
  }

  toString(): string {
    return this._did;
  }

  equals(other: AgentDID): boolean {
    return this._did === other.toString();
  }

  toJSON(): string {
    return this._did;
  }
}
