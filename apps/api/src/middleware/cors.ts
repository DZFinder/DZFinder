import type { Request, Response, NextFunction } from "express";

export interface CorsConfig {
  allowedOrigins: string[];
  allowedMethods?: string[];
  allowedHeaders?: string[];
  exposedHeaders?: string[];
  allowCredentials?: boolean;
  maxAge?: number;
}

const DEFAULT_METHODS = ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"];
const DEFAULT_HEADERS = ["Content-Type", "Authorization", "X-CSRF-Token", "X-Request-Id"];
const DEFAULT_EXPOSED = ["X-Security-Findings", "X-Request-Id"];

let _config: CorsConfig = {
  allowedOrigins: process.env.CORS_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean) ?? [
    "http://localhost:3000",
    "http://localhost:3001",
  ],
  allowedMethods: DEFAULT_METHODS,
  allowedHeaders: DEFAULT_HEADERS,
  exposedHeaders: DEFAULT_EXPOSED,
  allowCredentials: true,
  maxAge: 86400,
};

export function updateCorsConfig(cfg: Partial<CorsConfig>): void {
  _config = { ..._config, ...cfg };
}

export function getCorConfig(): CorsConfig {
  return { ..._config };
}

export function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;

  if (origin && _config.allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else if (_config.allowedOrigins.includes("*")) {
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else {
    res.setHeader("Access-Control-Allow-Origin", _config.allowedOrigins[0] ?? "");
  }

  res.setHeader("Access-Control-Allow-Methods", (_config.allowedMethods ?? DEFAULT_METHODS).join(", "));
  res.setHeader("Access-Control-Allow-Headers", (_config.allowedHeaders ?? DEFAULT_HEADERS).join(", "));
  res.setHeader("Access-Control-Expose-Headers", (_config.exposedHeaders ?? DEFAULT_EXPOSED).join(", "));

  if (_config.allowCredentials) {
    res.setHeader("Access-Control-Allow-Credentials", "true");
  }

  if (_config.maxAge) {
    res.setHeader("Access-Control-Max-Age", _config.maxAge.toString());
  }

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  next();
}
