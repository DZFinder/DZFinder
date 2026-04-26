import type { Metadata } from "next";
import "@agentix/ui/globals.css";

export const metadata: Metadata = {
  title: "Agentic Automation Companion",
  description: "On-device AI assistant — powered by WebGPU",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans bg-background text-foreground antialiased">{children}</body>
    </html>
  );
}
