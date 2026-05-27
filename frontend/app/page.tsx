"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import MiraCompareSliderHandle from "@/components/MiraCompareSliderHandle";

const ReactCompareSlider = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSlider),
  { ssr: false }
);

const examples = [
  {
    id: 1,
    before: "/examples/before/example-1.jpg",
    after: "/examples/after/example-1.jpg",
    label: "Clothing",
  },
  {
    id: 2,
    before: "/examples/before/example-2.jpg",
    after: "/examples/after/example-2.jpg",
    label: "Makeup",
  },
  {
    id: 3,
    before: "/examples/before/example-3.jpg",
    after: "/examples/after/example-3.jpg",
    label: "Hairstyle",
  },
];

const steps = [
  {
    icon: "📸",
    title: "Snap a selfie",
    desc: "Upload a photo or use your webcam. Mira reads your skin tone, face shape, and features.",
  },
  {
    icon: "💬",
    title: "Have a conversation",
    desc: "Tell Mira what you're looking for — a wedding look, a fresh haircut, or everyday makeup.",
  },
  {
    icon: "✨",
    title: "See it on you",
    desc: "Virtual try-ons appear in real time. Save your favorites to a Look Card and share.",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[var(--bg-primary)] flex flex-col">
      {/* Hero */}
      <section className="hero-copy flex flex-col items-center px-6 pt-20 md:pt-24 pb-10 md:pb-12 text-center w-full">
        <h1 className="font-display text-5xl md:text-7xl lg:text-8xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.05]">
          Meet <span className="text-[var(--accent)]">Mira</span>
        </h1>
        <p className="mt-4 text-xl md:text-2xl font-medium text-[var(--text-primary)] leading-snug">
          Your AI beauty stylist, always on call.
        </p>
        <p className="mt-4 text-base md:text-lg text-[var(--text-secondary)] leading-relaxed">
          Upload a selfie, chat naturally, and preview makeup, hairstyles, and
          outfits in one conversation.
        </p>
        <Link
          href="/chat"
          className="mt-8 inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[var(--accent)] text-white font-medium text-base hover:bg-[var(--accent-hover)] transition-all shadow-md hover:shadow-lg"
        >
          Try Mira now
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </section>

      {/* Before / After Sliders */}
      <section className="px-4 md:px-6 pb-20 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6 items-start">
          {examples.map((ex) => (
            <div key={ex.id} className="flex flex-col items-center w-full">
              <div
                className="compare-card rounded-3xl p-4 md:p-5"
                style={{
                  backgroundColor: "var(--surface-tint)",
                  boxShadow: "var(--shadow-soft)",
                }}
              >
                <div className="flex justify-center mb-3">
                  <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Drag to compare
                  </span>
                </div>
                <div className="compare-frame relative overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-black/5">
                  <ReactCompareSlider
                    handle={<MiraCompareSliderHandle />}
                    itemOne={
                      <img
                        src={ex.before}
                        alt={`${ex.label} - before`}
                        className="block h-full w-full object-contain object-center"
                      />
                    }
                    itemTwo={
                      <img
                        src={ex.after}
                        alt={`${ex.label} - after`}
                        className="block h-full w-full object-contain object-center"
                      />
                    }
                    className="absolute inset-0 h-full w-full"
                  />
                </div>
                <div className="mt-4 flex justify-center">
                  <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-white px-3.5 py-1.5 text-xs font-medium tracking-wide text-[var(--text-primary)]">
                    {ex.label} try-on
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="px-6 py-20 bg-[var(--surface-tint)]/50">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-center text-[var(--text-primary)] mb-12">
            Three steps to your new look
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {steps.map((step, i) => (
              <div key={i} className="text-center">
                <div className="text-4xl mb-4">{step.icon}</div>
                <h3 className="font-semibold text-[var(--text-primary)] text-base">
                  {step.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="px-6 py-16 text-center">
        <p className="text-[var(--text-secondary)] text-base mb-5">
          Ready to find your look?
        </p>
        <Link
          href="/chat"
          className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] transition-all shadow-md hover:shadow-lg"
        >
          Start a session
          <span aria-hidden="true">&rarr;</span>
        </Link>
        <p className="mt-8 text-xs text-[var(--text-muted)]">
          Built with Perfect Corp &middot; TrueFoundry &middot; LangGraph
        </p>
      </section>
    </main>
  );
}
