import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  validateEnvSecure,
  checkForViteSecrets,
  checkForWeakSecrets,
} from "../security/envValidator.ts";

describe("validateEnvSecure", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("passes when all required vars are present and non-placeholder", () => {
    process.env.DATABASE_URL = "postgresql://user:pass@host/db";
    process.env.API_KEY = "real-api-key-value-12345";
    const result = validateEnvSecure(["DATABASE_URL", "API_KEY"]);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("fails when required var is missing", () => {
    delete process.env.MISSING_VAR;
    const result = validateEnvSecure(["MISSING_VAR"]);
    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]!.variable).toBe("MISSING_VAR");
    expect(result.errors[0]!.severity).toBe("critical");
    expect(result.errors[0]!.issue).toContain("not set");
  });

  it("fails when required var is empty", () => {
    process.env.EMPTY_VAR = "   ";
    const result = validateEnvSecure(["EMPTY_VAR"]);
    expect(result.valid).toBe(false);
    expect(result.errors[0]!.issue).toContain("empty");
  });

  it("fails when required var contains placeholder 'dummy'", () => {
    process.env.DUMMY_VAR = "dummy";
    const result = validateEnvSecure(["DUMMY_VAR"]);
    expect(result.valid).toBe(false);
    expect(result.errors[0]!.issue).toContain("placeholder");
  });

  it("fails when required var contains placeholder 'sk-dummy'", () => {
    process.env.KEY_VAR = "sk-dummy-api-key-for-testing";
    const result = validateEnvSecure(["KEY_VAR"]);
    expect(result.valid).toBe(false);
    expect(result.errors[0]!.issue).toContain("placeholder");
  });

  it("fails when required var contains placeholder 'changeme'", () => {
    process.env.CHANGE_VAR = "changeme";
    const result = validateEnvSecure(["CHANGE_VAR"]);
    expect(result.valid).toBe(false);
    expect(result.errors[0]!.issue).toContain("placeholder");
  });

  it("fails when required var contains placeholder 'your_key_here'", () => {
    process.env.YK_VAR = "your_key_here";
    const result = validateEnvSecure(["YK_VAR"]);
    expect(result.valid).toBe(false);
  });

  it("fails when required var contains placeholder 'replace_me'", () => {
    process.env.RM_VAR = "replace_me";
    const result = validateEnvSecure(["RM_VAR"]);
    expect(result.valid).toBe(false);
  });

  it("warns about placeholder values in optional vars without failing validation", () => {
    process.env.OPT_VAR = "placeholder";
    const result = validateEnvSecure([], ["OPT_VAR"]);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]!.severity).toBe("warning");
  });
});

describe("checkForViteSecrets", () => {
  it("flags VITE_ vars with API key patterns", () => {
    const issues = checkForViteSecrets({
      VITE_API_KEY: "sk-abc123456789012345678901",
    });
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0]!.variable).toBe("VITE_API_KEY");
    expect(issues[0]!.issue).toContain("secret");
  });

  it("flags VITE_ vars with AWS keys", () => {
    const issues = checkForViteSecrets({
      VITE_AWS_KEY: "AKIAIOSFODNN7EXAMPLE",
    });
    expect(issues.length).toBeGreaterThan(0);
  });

  it("flags VITE_ vars with private keys", () => {
    const issues = checkForViteSecrets({
      VITE_CERT: "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkq\n-----END PRIVATE KEY-----",
    });
    expect(issues.length).toBeGreaterThan(0);
  });

  it("does NOT flag VITE_ vars with non-secret values", () => {
    const issues = checkForViteSecrets({
      VITE_APP_TITLE: "My App",
      VITE_API_URL: "https://api.example.com",
    });
    expect(issues).toHaveLength(0);
  });

  it("does NOT flag non-VITE_ vars even with secrets", () => {
    const issues = checkForViteSecrets({
      SECRET_KEY: "sk-abc123456789012345678901",
    });
    expect(issues).toHaveLength(0);
  });

  it("flags VITE_ vars with database URLs", () => {
    const issues = checkForViteSecrets({
      VITE_DB: "postgresql://user:pass@host/db",
    });
    expect(issues.length).toBeGreaterThan(0);
  });
});

describe("checkForWeakSecrets", () => {
  it("flags short AUTH_SECRET", () => {
    const issues = checkForWeakSecrets({ AUTH_SECRET: "short" });
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.some((i) => i.issue.includes("too short"))).toBe(true);
  });

  it("does not flag long random AUTH_SECRET", () => {
    const issues = checkForWeakSecrets({
      AUTH_SECRET: "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0",
    });
    const shortIssues = issues.filter((i) => i.issue.includes("too short"));
    expect(shortIssues).toHaveLength(0);
  });

  it("flags AUTH_SECRET with weak password pattern", () => {
    const issues = checkForWeakSecrets({
      AUTH_SECRET: "password123456789012345678901234",
    });
    expect(issues.some((i) => i.issue.includes("weak password"))).toBe(true);
  });

  it("flags POSTGRES_URL with default password 'postgres'", () => {
    const issues = checkForWeakSecrets({
      POSTGRES_URL: "postgresql://admin:postgres@localhost:5432/mydb",
    });
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.some((i) => i.issue.toLowerCase().includes("password") || i.issue.toLowerCase().includes("default") || i.issue.toLowerCase().includes("credential"))).toBe(true);
  });

  it("flags POSTGRES_URL with default password 'admin'", () => {
    const issues = checkForWeakSecrets({
      POSTGRES_URL: "postgresql://user:admin@localhost:5432/mydb",
    });
    expect(issues.length).toBeGreaterThan(0);
  });

  it("does not flag POSTGRES_URL with strong password", () => {
    const issues = checkForWeakSecrets({
      POSTGRES_URL: "postgresql://user:Xk9$mP2vL5nR7wQ@localhost:5432/mydb",
    });
    const weakIssues = issues.filter((i) => i.issue.includes("weak") || i.issue.includes("default"));
    expect(weakIssues).toHaveLength(0);
  });

  it("flags short NEXTAUTH_SECRET", () => {
    const issues = checkForWeakSecrets({ NEXTAUTH_SECRET: "tooshort" });
    expect(issues.some((i) => i.issue.includes("too short"))).toBe(true);
  });

  it("flags short SESSION_SECRET", () => {
    const issues = checkForWeakSecrets({ SESSION_SECRET: "tiny" });
    expect(issues.some((i) => i.issue.includes("too short"))).toBe(true);
  });

  it("flags short JWT_SECRET", () => {
    const issues = checkForWeakSecrets({ JWT_SECRET: "shortkey" });
    expect(issues.some((i) => i.issue.includes("too short"))).toBe(true);
  });

  it("flags AUTH_SECRET with low entropy", () => {
    const issues = checkForWeakSecrets({
      AUTH_SECRET: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    });
    expect(issues.some((i) => i.issue.includes("entropy"))).toBe(true);
  });
});
