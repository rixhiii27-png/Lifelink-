import React, { Suspense, useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import { ChevronRight } from 'lucide-react';

const DonorConnectionNetwork = React.lazy(() =>
  import('../three/DonorConnectionNetwork').then((m) => ({
    default: m.DonorConnectionNetwork,
  }))
);

export interface PinnedStoryStep {
  num: string;
  title: string;
  desc: string;
  stageTag: string;
}

interface CinematicPinnedSectionProps {
  eyebrow: string;
  heading: string;
  subheading: string;
  steps: PinnedStoryStep[];
  onLearnMore?: () => void;
}

/**
 * CinematicPinnedSection — Scroll-scrubbed pinned 3D storytelling for "How LifeLink Works".
 * - Desktop (`lg+`): Pins the 3D DonorConnectionNetwork visual while actual scroll progress scrubs
 *   smoothly across Steps 1–5 (zero React state churn during intermediate frames; state updates only
 *   when crossing a discrete step boundary 0..4).
 * - Mobile (`< lg`): Uses an ergonomic touch-friendly tap stepper + 3D viewport so scrolling stays
 *   natural and never feels trapped.
 */
export function CinematicPinnedSection({
  eyebrow,
  heading,
  subheading,
  steps,
  onLearnMore,
}: CinematicPinnedSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stepProgressRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  // Update mutable ref continuously (0 re-renders), and update activeIndex only on discrete step change
  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const clamped = Math.min(Math.max(latest, 0), 1);
    stepProgressRef.current = clamped;
    const nextIdx = Math.min(steps.length - 1, Math.floor(clamped * steps.length));
    setActiveIndex((prev) => (prev === nextIdx ? prev : nextIdx));
  });

  // Allow direct step selection (especially helpful on mobile or keyboard navigation)
  const selectStep = (idx: number) => {
    setActiveIndex(idx);
    stepProgressRef.current = (idx + 0.5) / steps.length;
  };

  useEffect(() => {
    if (prefersReducedMotion) {
      stepProgressRef.current = 0.65;
    }
  }, [prefersReducedMotion]);

  const currentStep = steps[activeIndex] ?? steps[0];

  return (
    <section
      ref={trackRef}
      className="relative border-b border-white/10 bg-[#161A1D] py-16 lg:min-h-[250vh] lg:py-0"
    >
      <div className="lg:sticky lg:top-16 lg:flex lg:min-h-[calc(100vh-4rem)] lg:items-center">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-12">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="font-mono-num text-xs font-semibold tracking-[0.2em] text-[#E5383B] uppercase">
                {eyebrow}
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[42px]">
                {heading}
              </h2>
              <p className="mt-2.5 text-sm text-[#D3D3D3] sm:text-base">{subheading}</p>
            </div>
            {onLearnMore && (
              <button
                type="button"
                onClick={onLearnMore}
                className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-[#E5383B] transition-colors hover:text-white md:self-end"
              >
                <span>Read full safety protocol</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Main Split: Pinned 3D Visual Left + 5-Stage Narrative Rail Right */}
          <div className="mt-8 grid items-center gap-8 lg:grid-cols-12">
            {/* Pinned 3D Scroll-Driven Coordination Scene */}
            <div className="lg:col-span-7">
              <Suspense
                fallback={
                  <div className="ll-dot-grid flex h-[340px] items-center justify-center rounded-2xl border border-white/12 bg-[#0B090A] text-sm text-[#B1A7A6] sm:h-[420px]">
                    Initializing 3D coordination scene...
                  </div>
                }
              >
                <DonorConnectionNetwork
                  variant="story"
                  stepProgressRef={stepProgressRef}
                  heightClass="h-[320px] sm:h-[410px]"
                />
              </Suspense>

              {/* Progress Rail beneath 3D Viewport */}
              <div className="mt-4 grid grid-cols-5 gap-2">
                {steps.map((s, idx) => {
                  const isReached = idx <= activeIndex;
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => selectStep(idx)}
                      className="group text-left focus:outline-none"
                    >
                      <div
                        className={`h-1.5 rounded-full transition-colors duration-300 ${
                          isCurrent
                            ? 'bg-[#E5383B]'
                            : isReached
                              ? 'bg-[#A4161A]'
                              : 'bg-white/12 group-hover:bg-white/25'
                        }`}
                      />
                      <p
                        className={`font-mono-num mt-1.5 text-[10px] tracking-wider uppercase ${
                          isCurrent ? 'font-semibold text-white' : 'text-[#B1A7A6]'
                        }`}
                      >
                        Step {s.num}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Story Explanation + Interactive Step List */}
            <div className="space-y-4 lg:col-span-5">
              {/* Highlighted Current Stage Card */}
              <motion.div
                key={currentStep.num}
                initial={prefersReducedMotion ? undefined : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="ll-surface-elevated rounded-2xl border-[#E5383B]/40 p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold tracking-[0.18em] text-[#E5383B] uppercase">
                    STAGE {currentStep.num} / 0{steps.length}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#D3D3D3]">
                    {currentStep.stageTag}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold text-white">
                  {currentStep.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#D3D3D3]">{currentStep.desc}</p>
              </motion.div>

              {/* Compact 5-step vertical ledger (clickable for instant jump) */}
              <div className="space-y-2">
                {steps.map((s, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => selectStep(idx)}
                      className={`flex w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-all ${
                        active
                          ? 'border-[#E5383B]/60 bg-[#660708]/30 text-white'
                          : 'border-white/10 bg-[#0B090A]/85 text-[#B1A7A6] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <span
                        className={`font-mono-num text-xs font-bold ${
                          active ? 'text-[#E5383B]' : 'text-[#B1A7A6]/80'
                        }`}
                      >
                        {s.num}
                      </span>
                      <span className="flex-1 text-sm font-medium">{s.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
