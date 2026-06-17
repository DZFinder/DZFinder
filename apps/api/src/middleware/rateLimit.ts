import type { Request, Response, NextFunction } from "express";

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

const DEFAULT_LIMITS: Record<string, RateLimitConfig> = {
  default: { windowMs: 60_000, maxRequests: 100 },
  auth: { windowMs: 15 * 60_000, maxRequests: 10 },
  sandbox: { windowMs: 60_000, maxRequests: 30 },
  runs: { windowMs: 60_000, maxRequests: 30 },
};

let _customLimits: Record<string, RateLimitConfig> = {};

export function updateRateLimitConfig(limits: Record<string, RateLimitConfig>): void {
  _customLimits = { ...limits };
}

function getConfig(key: string): RateLimitConfig {
  return _customLimits[key] ?? DEFAULT_LIMITS[key] ?? DEFAULT_LIMITS["default"]!;
}

function getClientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = typeof forwarded === "string" ? forwarded.split(",")[0]?.trim() ?? "unknown" : req.ip ?? "unknown";
  return ip;
}

export function rateLimitMiddleware(routeGroup: string = "default"): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction): void => {
    const config = getConfig(routeGroup);
    const clientKey = `${getClientKey(req)}:${routeGroup}`;
    const now = Date.now();

    const entry = store.get(clientKey);
    if (!entry || now > entry.resetAt) {
      store.set(clientKey, { count: 1, resetAt: now + config.windowMs });
      res.setHeader("X-RateLimit-Limit", config.maxRequests.toString());
      res.setHeader("X-RateLimit-Remaining", (config.maxRequests - 1).toString());
      res.setHeader("X-RateLimit-Reset", new Date(now + config.windowMs).toISOString());
      next();
      return;
    }

    entry.count++;
    const remaining = Math.max(0, config.maxRequests - entry.count);

    res.setHeader("X-RateLimit-Limit", config.maxRequests.toString());
    res.setHeader("X-RateLimit-Remaining", remaining.toString());
    res.setHeader("X-RateLimit-Reset", new Date(entry.resetAt).toISOString());

    if (entry.count > config.maxRequests) {
      res.status(429).json({
        error: "Too many requests",
        retryAfter: Math.ceil((entry.resetAt - now) / 1000),
      });
      return;
    }

    next();
  };
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now > entry.resetAt) store.delete(key);
  }
}, 60_000);
