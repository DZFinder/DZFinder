import Link from "next/link";
import { Zap, Shield, Cpu, Globe } from "lucide-react";

const features = [
  {
    icon: Cpu,
    title: "On-Device Inference",
    description:
      "All AI computation happens directly in your browser via WebGPU. No cloud calls, no latency.",
  },
  {
    icon: Shield,
    title: "Private by Design",
    description:
      "Your conversations never leave your device. No telemetry, no accounts, no data collection.",
  },
  {
    icon: Zap,
    title: "WebGPU Accelerated",
    description:
      "Harnesses your GPU for up to 10× faster inference than CPU-only alternatives.",
  },
  {
    icon: Globe,
    title: "Works Offline",
    description:
      "Once models are downloaded, AgentiX works without an internet connection.",
  },
];

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center px-4 py-20">
      {/* Hero */}
      <section className="max-w-3xl text-center space-y-6">
        <h1 className="text-5xl font-extrabold tracking-tight text-foreground">
          AgentiX<span className="text-primary">.</span>
        </h1>
        <p className="text-xl text-muted-foreground max-w-xl mx-auto">
          On-device AI, right in your browser. Private. Fast. No cloud required.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link
            href="/chat"
            className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
          >
            Open Chat →
          </Link>
          <a
            href="https://chromewebstore.google.com"
            className="rounded-xl border px-6 py-3 text-sm font-semibold hover:bg-muted transition-colors"
          >
            Get Chrome Extension
          </a>
        </div>
      </section>

      {/* Features grid */}
      <section className="mt-24 grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-4xl w-full">
        {features.map((f) => (
          <div key={f.title} className="rounded-2xl border p-6 space-y-2 hover:border-primary/50 transition-colors">
            <f.icon className="h-7 w-7 text-primary" />
            <h3 className="font-semibold text-base">{f.title}</h3>
            <p className="text-sm text-muted-foreground">{f.description}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
