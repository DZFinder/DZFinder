import type { DefaultSession } from "next-auth";

// Extend the built-in Auth.js types to include our custom fields.
// These extra fields are populated in the `session` and `jwt` callbacks
// defined in src/auth.ts.

declare module "next-auth" {
  interface Session {
    /** Microsoft Graph access token — available server-side only via `auth()` */
    accessToken?: string;
    /**
     * Set to "RefreshAccessTokenError" when the refresh token has expired.
     * The UI should redirect the user to /login when this is present.
     */
    error?: string;
    user: DefaultSession["user"]; // keeps the default fields (name, email, image)
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    /** Unix timestamp (ms) when the access token expires */
    accessTokenExpires?: number;
    error?: string;
  }
}
