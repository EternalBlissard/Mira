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
    desc: "Try on outfits without leaving your couch",
  },
  {
    id: 2,
    before: "/examples/before/example-2.jpg",
    after: "/examples/after/example-2.jpg",
    label: "Makeup",
    desc: "See how products look on your actual skin tone",
  },
  {
    id: 3,
    before: "/examples/before/example-3.jpg",
    after: "/examples/after/example-3.jpg",
    label: "Hairstyle",
    desc: "Preview a new look before committing",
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
    <main className="min-h-screen bg-gradient-to-b from-white via-gray-50/50 to-white flex flex-col">
      {/* Hero */}
      <section className="flex flex-col items-center justify-center px-6 pt-28 pb-20 text-center">
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-gray-900 leading-tight">
          Meet <span className="text-[var(--accent)]">Mira</span>
        </h1>
        <p className="mt-2 text-lg md:text-xl text-gray-400 font-medium">
          Your personal stylist, always on call
        </p>
        <p className="mt-5 text-base md:text-lg text-gray-500 max-w-lg leading-relaxed">
          Upload a selfie, chat naturally, and see virtual try-ons for makeup,
          hairstyles, and clothing — all in one conversation.
        </p>
        <Link
          href="/chat"
          className="mt-10 inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-gray-900 text-white font-medium text-base hover:bg-gray-800 transition-all shadow-sm hover:shadow-md"
        >
          Try Mira now
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </section>

      {/* Before / After Sliders */}
      <section className="px-6 pb-24 max-w-5xl mx-auto w-full">
        <p className="text-center text-sm text-gray-400 uppercase tracking-wider mb-8">
          Drag to compare
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {examples.map((ex) => (
            <div
              key={ex.id}
              className="flex flex-col rounded-2xl overflow-hidden bg-white border border-gray-100 shadow-sm hover:shadow-lg transition-shadow duration-300"
            >
              <div className="flex flex-1 items-center justify-center bg-gray-50/80 px-4 py-8">
                <div className="flex w-[min(33.333vw,100%)] max-w-full flex-col items-stretch">
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg shadow-sm ring-1 ring-gray-200/80">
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
                  <div className="mt-2 flex justify-between px-0.5">
                    <span className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">
                      Before
                    </span>
                    <span className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">
                      After
                    </span>
                  </div>
                </div>
              </div>
              <div className="px-4 py-3 text-center">
                <p className="text-sm font-semibold text-gray-800">{ex.label}</p>
                <p className="text-xs text-gray-400 mt-0.5">{ex.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="px-6 py-20 bg-gray-50/70">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-center text-gray-900 mb-12">
            Three steps to your new look
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {steps.map((step, i) => (
              <div key={i} className="text-center">
                <div className="text-4xl mb-4">{step.icon}</div>
                <h3 className="font-semibold text-gray-900 text-base">
                  {step.title}
                </h3>
                <p className="text-sm text-gray-500 mt-2 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="px-6 py-16 text-center">
        <p className="text-gray-500 text-base mb-5">Ready to find your look?</p>
        <Link
          href="/chat"
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-gray-900 text-white font-medium hover:bg-gray-800 transition-all shadow-sm hover:shadow-md"
        >
          Start a session
          <span aria-hidden="true">&rarr;</span>
        </Link>
        <p className="mt-8 text-xs text-gray-300">
          Built with Perfect Corp &middot; TrueFoundry &middot; LangGraph
        </p>
      </section>
    </main>
  );
}
