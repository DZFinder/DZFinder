import type { Request, Response, NextFunction } from "express";
import { ShieldScanner, createDefaultShieldScanner, type ShieldFinding } from "@agentix/orchestrator";
import { sanitizeInput, redactSecrets } from "@agentix/orchestrator";

const scanner = createDefaultShieldScanner();

export interface SecurityMiddlewareOptions {
  scanInputs?: boolean;
  redactOutputSecrets?: boolean;
  maxInputLength?: number;
  blockOnCritical?: boolean;
  blockOnHigh?: boolean;
}

const DEFAULT_OPTIONS: SecurityMiddlewareOptions = {
  scanInputs: true,
  redactOutputSecrets: true,
  maxInputLength: 100_000,
  blockOnCritical: true,
  blockOnHigh: false,
};

export function createSecurityMiddleware(opts: Partial<SecurityMiddlewareOptions> = {}) {
  const options = { ...DEFAULT_OPTIONS, ...opts };

  return function securityMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (!options.scanInputs) {
      next();
      return;
    }

    const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? "");
    const sanitized = sanitizeInput(body, {
      redactSecrets: true,
      stripControlChars: true,
      maxLength: options.maxInputLength,
    });

    if (sanitized.wasModified) {
      const criticalRedactions = sanitized.redactions.filter(
        (r: { type: string }) => r.type.includes("api_key") || r.type.includes("secret") || r.type.includes("private_key")
      );
      if (criticalRedactions.length > 0) {
        res.status(400).json({
          error: "Request contains potentially sensitive data that was redacted for security.",
          redactedCount: criticalRedactions.length,
        });
        return;
      }
    }

    const findings = scanner.scan(body, { source: "input" });
    const criticals = findings.filter((f: ShieldFinding) => f.severity === "critical");
    const highs = findings.filter((f: ShieldFinding) => f.severity === "high");

    if (options.blockOnCritical && criticals.length > 0) {
      res.status(400).json({
        error: "Request blocked by security scanner.",
        findings: criticals.map(formatFinding),
      });
      return;
    }

    if (options.blockOnHigh && highs.length > 0) {
      res.status(400).json({
        error: "Request blocked by security scanner.",
        findings: highs.map(formatFinding),
      });
      return;
    }

    if (findings.length > 0) {
      res.setHeader("X-Security-Findings", findings.length.toString());
    }

    next();
  };
}

export function sanitizeResponseBody(body: string): string {
  if (!body) return body;
  const result = redactSecrets(body);
  return result.sanitized;
}

export function getScanner(): ShieldScanner {
  return scanner;
}

function formatFinding(f: ShieldFinding): object {
  return {
    rule: f.ruleId,
    severity: f.severity,
    message: f.message,
  };
}
