import { signIn } from "@/auth";
import { Shield } from "lucide-react";

/**
 * Login page — immediately offers the single Microsoft sign-in button.
 * Since we only have one provider (Microsoft Entra ID), there is no
 * provider-selection screen; clicking the button starts the OAuth flow
 * directly on login.microsoftonline.com.
 *
 * MFA (the Authenticator app approval) is handled entirely by Microsoft —
 * we never see or touch the credentials.
 */
export default function LoginPage({
  searchParams,
}: {
  searchParams: { callbackUrl?: string; error?: string };
}) {
  const callbackUrl = searchParams.callbackUrl ?? "/chat";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <Shield className="h-12 w-12 text-primary" />
        <h1 className="text-3xl font-bold tracking-tight">AgentiX</h1>
        <p className="text-muted-foreground text-sm max-w-xs">
          Sign in with your Volvo Microsoft account to continue. MFA is handled
          by your organisation's Authenticator app.
        </p>
      </div>

      {searchParams.error === "RefreshAccessTokenError" && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          Your session has expired. Please sign in again.
        </p>
      )}

      <form
        action={async () => {
          "use server";
          await signIn("microsoft-entra-id", { redirectTo: callbackUrl });
        }}
      >
        <button
          type="submit"
          className="flex items-center gap-3 rounded-xl border bg-white px-6 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 transition-colors dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-700 dark:border-zinc-700"
        >
          {/* Microsoft logo mark */}
          <svg width="20" height="20" viewBox="0 0 21 21" aria-hidden="true">
            <rect x="1"  y="1"  width="9" height="9" fill="#f25022" />
            <rect x="11" y="1"  width="9" height="9" fill="#7fba00" />
            <rect x="1"  y="11" width="9" height="9" fill="#00a4ef" />
            <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
          </svg>
          Sign in with Microsoft
        </button>
      </form>
    </main>
  );
}
