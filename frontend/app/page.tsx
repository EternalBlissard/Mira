"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import MiraCompareSliderHandle from "@/components/MiraCompareSliderHandle";

const ReactCompareSlider = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSlider),
  { ssr: false }
);

type Example = {
  id: number;
  before: string;
  after: string;
  label: string;
  beforeLabel: string;
  afterLabel: string;
};

const examples: Example[] = [
  {
    id: 1,
    before: "/examples/before/example-1.jpg",
    after: "/examples/after/example-1.jpg",
    label: "Outfit",
    beforeLabel: "Everyday",
    afterLabel: "Styled",
  },
  {
    id: 2,
    before: "/examples/before/example-2.jpg",
    after: "/examples/after/example-2.jpg",
    label: "Makeup",
    beforeLabel: "Natural look",
    afterLabel: "Glam look",
  },
  {
    id: 3,
    before: "/examples/before/example-3.jpg",
    after: "/examples/after/example-3.jpg",
    label: "Hairstyle",
    beforeLabel: "Before",
    afterLabel: "New style",
  },
];

const makeupHero = examples[1];
const hairstyleSecondary = examples[2];
const outfitSecondary = examples[0];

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

function CompareSliderCard({
  ex,
  variant = "default",
  showCaption = false,
}: {
  ex: Example;
  variant?: "default" | "hero" | "secondary";
  showCaption?: boolean;
}) {
  const cardClass =
    variant === "hero"
      ? "compare-card compare-card--hero"
      : variant === "secondary"
        ? "compare-card compare-card--secondary"
        : "compare-card";

  return (
    <div className={`${cardClass} flex flex-col items-center`}>
      {showCaption ? (
        <p className="mb-5 text-center text-sm font-medium text-[var(--text-secondary)] tracking-[-0.01em]">
          Slide to reveal transformation
        </p>
      ) : (
        <p className="mb-4 text-center text-sm font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
          {ex.label}
        </p>
      )}
      <div className="compare-frame">
        <div className="absolute inset-x-0 top-3 z-10 flex justify-between px-3 pointer-events-none">
          <span className="image-label-pill">{ex.beforeLabel}</span>
          <span className="image-label-pill">{ex.afterLabel}</span>
        </div>
        <ReactCompareSlider
          handle={<MiraCompareSliderHandle />}
          itemOne={
            <img
              src={ex.before}
              alt={`${ex.label} - before`}
              className="block h-full w-full object-cover object-center"
            />
          }
          itemTwo={
            <img
              src={ex.after}
              alt={`${ex.label} - after`}
              className="block h-full w-full object-cover object-center"
            />
          }
          className="absolute inset-0 h-full w-full"
        />
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <main className="landing-page flex flex-col">
      {/* Hero */}
      <section className="hero-copy flex flex-col items-center px-6 sm:px-10 pt-20 md:pt-28 pb-16 md:pb-20 text-center w-full">
        <h1 className="font-display text-[clamp(2.75rem,6vw,4.5rem)] font-medium tracking-[-0.03em] text-[var(--text-primary)] leading-[1.05]">
          Meet <span className="text-[var(--accent)]">Mira</span>
        </h1>
        <p className="hero-tagline mt-6 text-[var(--text-primary)]">
          Your AI beauty stylist, always on call.
        </p>
        <p className="hero-body mt-5 text-[var(--text-secondary)]">
          Upload a selfie, chat naturally, and preview makeup, hairstyles, and
          outfits in one conversation.
        </p>
        <Link href="/chat/start" className="btn-primary mt-10">
          Try Mira now
          <span aria-hidden="true">&rarr;</span>
        </Link>
        <p className="social-proof">
          Join thousands exploring their next look
        </p>
      </section>

      {/* Before / After Sliders */}
      <section className="content-wide mt-20 md:mt-28 px-4 sm:px-8 pb-32 md:pb-40">
        <div className="flex flex-col items-center gap-12 md:gap-16">
          <CompareSliderCard ex={makeupHero} variant="hero" showCaption />

          <div className="compare-secondary-row w-full">
            <CompareSliderCard ex={hairstyleSecondary} variant="secondary" />
            <CompareSliderCard ex={outfitSecondary} variant="secondary" />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mt-8 md:mt-12 px-6 sm:px-10 py-28 md:py-36 bg-[var(--surface-tint)]/50">
        <div className="content-wide mx-auto">
          <h2 className="font-display text-3xl md:text-4xl font-medium tracking-[-0.03em] text-center text-[var(--text-primary)] mb-16 md:mb-20">
            Three steps to your new look
          </h2>
          <div className="steps-grid">
            {steps.map((step, i) => (
              <article key={i} className="step-card">
                <div className="step-icon-wrap" aria-hidden="true">
                  {step.icon}
                </div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <footer className="landing-footer px-6 pb-24 md:pb-32 text-center">
        <p className="hero-body mx-auto text-[var(--text-secondary)] mb-6">
          Ready to find your look?
        </p>
        <Link href="/chat/start" className="btn-primary">
          Start a session
          <span aria-hidden="true">&rarr;</span>
        </Link>
        <p className="tech-stack mt-10 text-[var(--text-muted)] tracking-wide">
          Built with Perfect Corp &middot; TrueFoundry &middot; LangGraph
        </p>
      </footer>
    </main>
  );
}
