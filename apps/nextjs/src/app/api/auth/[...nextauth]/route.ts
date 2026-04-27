import { handlers } from "@/auth";

// Auth.js v5 route handler — handles all /api/auth/* requests:
// GET/POST /api/auth/signin, /api/auth/callback/*, /api/auth/signout, etc.
export const { GET, POST } = handlers;
