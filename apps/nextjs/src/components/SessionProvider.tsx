"use client";

// Re-export Auth.js SessionProvider for use in the App Router layout.
// This must be a client component wrapper because SessionProvider uses
// React context, which cannot be initialised in a Server Component.
export { SessionProvider } from "next-auth/react";
