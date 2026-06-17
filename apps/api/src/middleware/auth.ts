import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";

export interface AuthConfig {
  jwtSecret?: string;
  apiKeys?: string[];
  enabled?: boolean;
}

let _config: AuthConfig = {
  jwtSecret: process.env.AUTH_SECRET,
  apiKeys: process.env.API_KEYS?.split(",").map((k) => k.trim()).filter(Boolean) ?? [],
  enabled: process.env.AUTH_ENABLED !== "false" && process.env.AUTH_DISABLED !== "true",
};

export function updateAuthConfig(cfg: Partial<AuthConfig>): void {
  _config = { ..._config, ...cfg };
}

export function getAuthConfig(): AuthConfig {
  return { ..._config };
}

declare global {
  namespace Express {
    interface Request {
      auth?: { method: "jwt" | "api_key"; subject: string };
    }
  }
}

function verifyJwt(token: string, secret: string): { sub: string; exp?: number; iat?: number; type?: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;

  try {
    const header = JSON.parse(Buffer.from(headerB64!, "base64url").toString("utf-8"));
    if (header.alg !== "HS256") return null;

    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest("base64url");

    if (!crypto.timingSafeEqual(Buffer.from(signatureB64!, "utf-8"), Buffer.from(expectedSig, "utf-8"))) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(payloadB64!, "base64url").toString("utf-8"));

    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function createJwt(subject: string, secret: string, opts?: { expiresInSec?: number; type?: string }): string {
  const expiresInSec = opts?.expiresInSec ?? 3600;
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: subject,
    iat: now,
    exp: now + expiresInSec,
    type: opts?.type ?? "access",
  };

  const headerB64 = Buffer.from(JSON.stringify(header)).toString("base64url");
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest("base64url");

  return `${headerB64}.${payloadB64}.${signature}`;
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!_config.enabled || process.env.AUTH_DISABLED === "true") {
    req.auth = { method: "jwt", subject: "anonymous" };
    next();
    return;
  }

  // Extension origins are trusted local clients that cannot present
  // browser cookies or JWTs. Allow them through when no API keys are
  // configured (development mode). When API keys are set, the extension
  // must send one via the Authorization header.
  const origin = req.headers.origin ?? "";
  const isExtension = origin.startsWith("chrome-extension://") || origin.startsWith("moz-extension://");
  if (isExtension && (!_config.apiKeys || _config.apiKeys.length === 0)) {
    req.auth = { method: "api_key", subject: "extension-user" };
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader) {
    res.status(401).json({ error: "Missing Authorization header" });
    return;
  }

  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7);

    if (_config.apiKeys?.length && _config.apiKeys.includes(token)) {
      req.auth = { method: "api_key", subject: "api-key-user" };
      next();
      return;
    }

    if (_config.jwtSecret) {
      const payload = verifyJwt(token, _config.jwtSecret);
      if (!payload) {
        res.status(401).json({ error: "Invalid or expired JWT token" });
        return;
      }
      req.auth = { method: "jwt", subject: payload.sub ?? "jwt-user" };
      next();
      return;
    }

    res.status(401).json({ error: "No JWT secret configured; cannot validate token" });
    return;
  }

  if (authHeader.startsWith("ApiKey ")) {
    const key = authHeader.slice(7);
    if (_config.apiKeys?.length && _config.apiKeys.includes(key)) {
      req.auth = { method: "api_key", subject: "api-key-user" };
      next();
      return;
    }
    res.status(401).json({ error: "Invalid API key" });
    return;
  }

  res.status(401).json({ error: "Unsupported Authorization scheme. Use Bearer or ApiKey." });
}
