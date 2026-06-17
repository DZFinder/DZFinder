import type { Request, Response, NextFunction } from "express";
import { z, ZodSchema } from "zod/v4";

const schemas: Record<string, ZodSchema> = {
  "POST:/api/runs": z.object({
    messages: z.array(z.object({
      role: z.enum(["user", "assistant", "system"]),
      content: z.union([z.string(), z.array(z.any())]),
    })).min(1),
    config: z.object({
      max_new_tokens: z.number().int().min(1).max(32768).optional(),
      temperature: z.number().min(0).max(2).optional(),
      top_p: z.number().min(0).max(1).optional(),
      top_k: z.number().int().min(1).optional(),
      repetition_penalty: z.number().min(1).max(2).optional(),
      do_sample: z.boolean().optional(),
    }).optional(),
  }),

  "POST:/api/sandbox/execute": z.object({
    code: z.string().min(1).max(500_000),
    language: z.enum(["python", "javascript", "typescript", "bash"]).optional(),
    timeout: z.number().int().min(1000).max(120_000).optional(),
    threadId: z.string().optional(),
  }),

  "POST:/api/auth/login": z.object({
    username: z.string().min(1).max(256),
    password: z.string().min(1).max(256),
  }),

  "POST:/api/auth/refresh": z.object({
    refresh_token: z.string().min(1),
  }),

  "POST:/api/skills/install": z.object({
    url: z.string().url(),
    name: z.string().min(1).max(128).optional(),
  }).passthrough(),
};

export function validationMiddleware(req: Request, res: Response, next: NextFunction): void {
  const key = `${req.method}:${req.route?.path ?? req.path}`;
  const schema = schemas[key];

  if (!schema) {
    next();
    return;
  }

  const result = schema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: "Validation failed",
      details: result.error.issues.map((i: any) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    });
    return;
  }

  req.body = result.data;
  next();
}
