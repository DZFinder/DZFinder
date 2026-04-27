import { NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * Authenticated proxy for the Microsoft Graph profile photo endpoint.
 *
 * The photo lives behind an auth wall at:
 *   GET https://graph.microsoft.com/v1.0/me/photo/$value
 *
 * We never expose the raw access token to the browser. Instead every
 * <img src="/api/auth/profile-photo" /> request hits this route which
 * fetches the image server-side using the session's access token and
 * streams it back to the client.
 *
 * The response is cached privately for 1 hour to avoid hitting Graph on
 * every page render.
 */
export async function GET() {
  const session = await auth();

  if (!session?.accessToken) {
    return new NextResponse(null, { status: 401 });
  }

  const graphResponse = await fetch(
    "https://graph.microsoft.com/v1.0/me/photo/$value",
    {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      // Next.js fetch cache — revalidate every hour per user
      next: { revalidate: 3600 },
    },
  );

  if (!graphResponse.ok) {
    // User has no profile photo set — return 404 so the UI can show initials
    return new NextResponse(null, { status: 404 });
  }

  const imageBuffer = await graphResponse.arrayBuffer();
  const contentType =
    graphResponse.headers.get("Content-Type") ?? "image/jpeg";

  return new NextResponse(imageBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      // Private cache: browser caches for 1 h, CDN must not cache (user-specific)
      "Cache-Control": "private, max-age=3600, must-revalidate",
    },
  });
}
