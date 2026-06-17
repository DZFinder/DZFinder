import { describe, it, expect } from "vitest";
import { JSON_RPC_ERRORS } from "../types.ts";

describe("JSON_RPC_ERRORS", () => {
  it("has correct error codes", () => {
    expect(JSON_RPC_ERRORS.PARSE_ERROR.code).toBe(-32700);
    expect(JSON_RPC_ERRORS.INVALID_REQUEST.code).toBe(-32600);
    expect(JSON_RPC_ERRORS.METHOD_NOT_FOUND.code).toBe(-32601);
    expect(JSON_RPC_ERRORS.INVALID_PARAMS.code).toBe(-32602);
    expect(JSON_RPC_ERRORS.INTERNAL_ERROR.code).toBe(-32603);
    expect(JSON_RPC_ERRORS.TASK_NOT_FOUND.code).toBe(-32001);
    expect(JSON_RPC_ERRORS.TASK_NOT_CANCELABLE.code).toBe(-32002);
  });

  it("each error has a non-empty message string", () => {
    for (const key of Object.keys(JSON_RPC_ERRORS) as (keyof typeof JSON_RPC_ERRORS)[]) {
      expect(typeof JSON_RPC_ERRORS[key].message).toBe("string");
      expect(JSON_RPC_ERRORS[key].message.length).toBeGreaterThan(0);
    }
  });
});
