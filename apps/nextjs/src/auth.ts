import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import type { JWT } from "next-auth/jwt";

/**
 * Exchanges an expired Microsoft access token for a fresh one using the
 * stored refresh token. Refresh tokens issued with `offline_access` scope
 * are valid for up to 90 days in most Entra ID tenants.
 */
async function refreshAccessToken(token: JWT): Promise<JWT> {
  try {
    const url = `https://login.microsoftonline.com/${process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID}/oauth2/v2.0/token`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.AUTH_MICROSOFT_ENTRA_ID_ID!,
        client_secret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET!,
        grant_type: "refresh_token",
        refresh_token: token.refreshToken as string,
        scope: "openid profile email User.Read offline_access",
      }),
    });

    const refreshed = await response.json();
    if (!response.ok) throw refreshed;

    return {
      ...token,
      accessToken: refreshed.access_token,
      // Microsoft may rotate the refresh token; fall back to the previous one
      refreshToken: refreshed.refresh_token ?? token.refreshToken,
      accessTokenExpires: Date.now() + (refreshed.expires_in as number) * 1000,
      error: undefined,
    };
  } catch {
    // Signal to the client that a re-login is required
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID!,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET!,
      tenantId: process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID!,
      authorization: {
        params: {
          // offline_access → refresh tokens so users stay logged in
          // User.Read     → profile photo via Microsoft Graph
          scope: "openid profile email User.Read offline_access",
        },
      },
    }),
  ],

  session: {
    strategy: "jwt",
    // Session cookie valid for 30 days; silently refreshed every 24 h of use.
    // This mirrors the "log in once, stay logged in" behaviour of Jira/Office365.
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60,   // refresh cookie daily while active
  },

  pages: {
    signIn: "/login",
  },

  callbacks: {
    async jwt({ token, account }) {
      // First sign-in: persist Microsoft tokens inside the encrypted JWT
      if (account) {
        return {
          ...token,
          accessToken: account.access_token,
          refreshToken: account.refresh_token,
          // expires_at is in seconds; convert to ms for Date.now() comparison
          accessTokenExpires: (account.expires_at ?? 0) * 1000,
        };
      }

      // Access token still valid — return as-is
      if (Date.now() < (token.accessTokenExpires as number)) {
        return token;
      }

      // Access token expired — transparently refresh using refresh token
      return refreshAccessToken(token);
    },

    session({ session, token }) {
      // Surface a refresh error so the UI can redirect to /login if needed
      if (token.error) {
        session.error = token.error as string;
      }
      if (session.user) {
        // Point image to our authenticated Graph proxy so the photo loads
        // without exposing the raw access token to the client
        session.user.image = "/api/auth/profile-photo";
        session.accessToken = token.accessToken as string;
      }
      return session;
    },
  },
});
