import { auth } from "@/auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Edge middleware — runs before every matched request.
 *
 * Protected routes: /chat and all sub-paths.
 * Public routes: /, /login, /api/auth/*, static assets.
 *
 * If the user is not authenticated, they are redirected to /login with
 * the original URL preserved as `callbackUrl` so they land back where
 * they were after signing in.
 *
 * If the session carries a RefreshAccessTokenError (expired refresh token)
 * the user is also redirected to /login so they can re-authenticate.
 */
export default auth((req: NextRequest & { auth: Awaited<ReturnType<typeof auth>> }) => {
  const { nextUrl } = req;
  const session = req.auth;
  const isLoggedIn = !!session?.user;
  const hasTokenError = session?.error === "RefreshAccessTokenError";

  if (!isLoggedIn || hasTokenError) {
    const loginUrl = new URL("/login", nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
    if (hasTokenError) {
      loginUrl.searchParams.set("error", "RefreshAccessTokenError");
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  // Protect /chat and all sub-routes.
  // Everything else (landing page, login, api/auth, static files) is public.
  matcher: ["/chat/:path*"],
};
