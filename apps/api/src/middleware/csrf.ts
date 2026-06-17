import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";

const CSRF_COOKIE_NAME = "csrf_token";
const CSRF_HEADER_NAME = "x-csrf-token";
const TOKEN_LENGTH = 32;

export interface CsrfConfig {
  enabled?: boolean;
  cookieName?: string;
  headerName?: string;
}

let _config: CsrfConfig = {
  enabled: process.env.CSRF_ENABLED !== "false",
  cookieName: CSRF_COOKIE_NAME,
  headerName: CSRF_HEADER_NAME,
};

export function updateCsrfConfig(cfg: Partial<CsrfConfig>): void {
  _config = { ..._config, ...cfg };
}

function generateToken(): string {
  return crypto.randomBytes(TOKEN_LENGTH).toString("hex");
}

export function csrfMiddleware(req: Request, res: Response, next: NextFunction): void {
  const cookieName = _config.cookieName ?? CSRF_COOKIE_NAME;
  const headerName = _config.headerName ?? CSRF_HEADER_NAME;

  if (!_config.enabled) {
    next();
    return;
  }

  // Browsers enforce same-origin cookie access, so cross-origin clients
  // (extensions, native apps) cannot read or send the csrf_token cookie.
  // Skip CSRF for these origins — CSRF protection is meant to prevent
  // unauthenticated cross-site forgery, not to block trusted clients
  // that have no access to cookies in the first place.
  const origin = req.headers.origin ?? "";
  if (
    origin.startsWith("chrome-extension://") ||
    origin.startsWith("moz-extension://") ||
    !origin
  ) {
    next();
    return;
  }

  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    const existingToken = req.cookies?.[cookieName];
    if (!existingToken) {
      const token = generateToken();
      res.cookie(cookieName, token, {
        httpOnly: false,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });
    }
    next();
    return;
  }

  const cookieToken = req.cookies?.[cookieName];
  const headerToken = req.headers[headerName] as string | undefined;

  if (!cookieToken || !headerToken) {
    res.status(403).json({
      error: "CSRF validation failed",
      detail: "Missing CSRF token. Include X-CSRF-Token header matching csrf_token cookie.",
    });
    return;
  }

  if (cookieToken !== headerToken) {
    res.status(403).json({
      error: "CSRF validation failed",
      detail: "CSRF token mismatch between cookie and header.",
    });
    return;
  }

  next();
}
