import { describe, it, expect } from "vitest";
import {
  sanitizeInput,
  sanitizeOutput,
  sanitizeForSQL,
  sanitizeForHTML,
  sanitizeForShell,
  redactSecrets,
} from "../security/sanitizer.ts";

describe("sanitizeInput", () => {
  it("strips null bytes", () => {
    const result = sanitizeInput("hello\0world");
    expect(result.sanitized).toBe("helloworld");
    expect(result.wasModified).toBe(true);
  });

  it("strips control characters", () => {
    const result = sanitizeInput("hello\x07\x1Bworld");
    expect(result.sanitized).toBe("helloworld");
    expect(result.wasModified).toBe(true);
  });

  it("preserves normal text when no control chars", () => {
    const result = sanitizeInput("hello world");
    expect(result.sanitized).toBe("hello world");
    expect(result.wasModified).toBe(false);
  });

  it("truncates to maxLength", () => {
    const result = sanitizeInput("hello world", { maxLength: 5 });
    expect(result.sanitized).toBe("hello");
    expect(result.wasModified).toBe(true);
  });

  it("does not truncate when within maxLength", () => {
    const result = sanitizeInput("hi", { maxLength: 10 });
    expect(result.sanitized).toBe("hi");
  });

  it("redacts secrets by default", () => {
    const result = sanitizeInput("key = sk-abc123456789012345678901");
    expect(result.sanitized).toContain("[REDACTED]");
    expect(result.sanitized).not.toContain("sk-abc");
  });

  it("skips secret redaction when redactSecrets is false", () => {
    const result = sanitizeInput("key = sk-abc123456789012345678901", {
      redactSecrets: false,
    });
    expect(result.sanitized).toContain("sk-abc");
  });

  it("redacts PII when redactPII is true", () => {
    const result = sanitizeInput("contact: user@example.com", {
      redactPII: true,
    });
    expect(result.sanitized).toContain("[PII REDACTED]");
    expect(result.sanitized).not.toContain("user@example.com");
  });
});

describe("sanitizeOutput", () => {
  it("strips ANSI escape codes", () => {
    const result = sanitizeOutput("\x1B[31mError\x1B[0m: something failed");
    expect(result.sanitized).toBe("Error: something failed");
    expect(result.wasModified).toBe(true);
  });

  it("strips complex ANSI sequences", () => {
    const result = sanitizeOutput("\x1B[1;32;40mSuccess\x1B[0m");
    expect(result.sanitized).toBe("Success");
  });

  it("preserves plain text output", () => {
    const result = sanitizeOutput("plain text output");
    expect(result.sanitized).toBe("plain text output");
  });
});

describe("sanitizeForSQL", () => {
  it("escapes single quotes", () => {
    const result = sanitizeForSQL("O'Brien");
    expect(result).toBe("O''Brien");
  });

  it("removes single-line comment markers", () => {
    const result = sanitizeForSQL("SELECT * FROM users -- drop table");
    expect(result).not.toContain("--");
  });

  it("removes multi-line comment markers", () => {
    const result = sanitizeForSQL("SELECT /* malicious */ * FROM users");
    expect(result).not.toContain("/*");
    expect(result).not.toContain("*/");
  });

  it("removes semicolons", () => {
    const result = sanitizeForSQL("SELECT 1; DROP TABLE users");
    expect(result).not.toContain(";");
  });

  it("escapes backslashes", () => {
    const result = sanitizeForSQL("path\\to\\file");
    expect(result).toBe("path\\\\to\\\\file");
  });
});

describe("sanitizeForHTML", () => {
  it("escapes angle brackets", () => {
    const result = sanitizeForHTML("<div>content</div>");
    expect(result).toBe("&lt;div&gt;content&lt;/div&gt;");
  });

  it("escapes double quotes", () => {
    const result = sanitizeForHTML('attr="value"');
    expect(result).toBe("attr=&quot;value&quot;");
  });

  it("escapes single quotes", () => {
    const result = sanitizeForHTML("it's");
    expect(result).toBe("it&#x27;s");
  });

  it("escapes ampersands", () => {
    const result = sanitizeForHTML("a & b");
    expect(result).toBe("a &amp; b");
  });

  it("preserves allowed HTML tags", () => {
    const result = sanitizeForHTML("<b>bold</b> and <i>italic</i>", [
      "b",
      "i",
    ]);
    expect(result).toBe("<b>bold</b> and <i>italic</i>");
  });

  it("preserves allowed tags while escaping others", () => {
    const result = sanitizeForHTML("<b>bold</b> <script>alert(1)</script>", [
      "b",
    ]);
    expect(result).toContain("<b>bold</b>");
    expect(result).toContain("&lt;script&gt;");
  });

  it("preserves allowed tags with attributes", () => {
    const result = sanitizeForHTML('<a href="url">link</a>', ["a"]);
    expect(result).toContain("<a");
    expect(result).toContain("</a>");
  });
});

describe("sanitizeForShell", () => {
  it("escapes pipe character", () => {
    const result = sanitizeForShell("cat file | grep secret");
    expect(result).toBe("cat file \\| grep secret");
  });

  it("escapes semicolon", () => {
    const result = sanitizeForShell("echo hi; rm -rf /");
    expect(result).toBe("echo hi\\; rm -rf /");
  });

  it("escapes backtick", () => {
    const result = sanitizeForShell("echo `whoami`");
    expect(result).toBe("echo \\`whoami\\`");
  });

  it("escapes dollar sign", () => {
    const result = sanitizeForShell("echo $HOME");
    expect(result).toBe("echo \\$HOME");
  });

  it("escapes ampersand", () => {
    const result = sanitizeForShell("cmd1 & cmd2");
    expect(result).toBe("cmd1 \\& cmd2");
  });

  it("does not modify safe input", () => {
    const result = sanitizeForShell("hello_world");
    expect(result).toBe("hello_world");
  });
});

describe("redactSecrets", () => {
  it("redacts sk- prefixed keys", () => {
    const result = redactSecrets("api_key=sk-abc123456789012345678901");
    expect(result.sanitized).toContain("[REDACTED]");
    expect(result.sanitized).not.toContain("sk-abc");
  });

  it("redacts AWS keys (AKIA...)", () => {
    const result = redactSecrets("aws_key=AKIAIOSFODNN7EXAMPLE");
    expect(result.sanitized).toContain("[REDACTED]");
    expect(result.sanitized).not.toContain("AKIAIOSFODNN7EXAMPLE");
  });

  it("redacts database URLs with passwords", () => {
    const result = redactSecrets(
      "DATABASE_URL=postgresql://admin:secretpass@db.example.com:5432/mydb"
    );
    expect(result.sanitized).toContain("[REDACTED]");
    expect(result.sanitized).not.toContain("secretpass");
  });

  it("redacts private key blocks", () => {
    const result = redactSecrets(
      "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkq\n-----END PRIVATE KEY-----"
    );
    expect(result.sanitized).toContain("[REDACTED]");
    expect(result.sanitized).not.toContain("MIIEvg");
  });

  it("returns wasModified=true when changes made", () => {
    const result = redactSecrets("key = sk-abc123456789012345678901");
    expect(result.wasModified).toBe(true);
  });

  it("returns wasModified=false when no secrets found", () => {
    const result = redactSecrets("hello world, this is safe text");
    expect(result.wasModified).toBe(false);
  });

  it("includes redaction details", () => {
    const result = redactSecrets("key = sk-abc123456789012345678901");
    expect(result.redactions.length).toBeGreaterThan(0);
    expect(result.redactions[0]!.type).toBeDefined();
    expect(result.redactions[0]!.original).toBeDefined();
    expect(result.redactions[0]!.replaced).toBe("[REDACTED]");
  });

  it("redacts multiple secrets in one string", () => {
    const input =
      "openai_key=sk-abc123456789012345678901 aws_key=AKIAIOSFODNN7EXAMPLE";
    const result = redactSecrets(input);
    expect(result.sanitized).not.toContain("sk-abc");
    expect(result.sanitized).not.toContain("AKIA");
    expect(result.redactions.length).toBeGreaterThanOrEqual(2);
  });
});
