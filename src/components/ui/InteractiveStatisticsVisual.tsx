import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { BloodGroup, PlatformStats } from '../../types/lifelink';

interface RadialMetricProps {
  label: string;
  value: number;
  sublabel: string;
  accent?: 'primary' | 'white';
  index: number;
}

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || value === 0) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const duration = 700;
    const from = display;

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{display.toLocaleString('en-IN')}</>;
}

function RadialMetricGauge({ label, value, sublabel, accent = 'primary', index }: RadialMetricProps) {
  const prefersReducedMotion = useReducedMotion();
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  // Calibrated logarithmic fill so genuine live values > 0 animate crisply, while 0 stays honest at 0%
  const ratio = value <= 0 ? 0 : Math.min(0.92, 0.22 + Math.log10(value + 1) * 0.28);
  const dashOffset = circumference * (1 - ratio);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{
        duration: prefersReducedMotion ? 0 : 0.45,
        delay: prefersReducedMotion ? 0 : index * 0.06,
        ease: [0.16, 1, 0.3, 1],
      }}
      className="ll-surface-elevated relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-colors duration-200 hover:border-white/20"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-[#B1A7A6]">{label}</p>
          <p className="font-mono-num mt-2 text-3xl font-bold tracking-tight text-white">
            <AnimatedNumber value={value} />
          </p>
        </div>

        {/* Precision circular calibration ring (strictly brand crimson & monochrome) */}
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
          <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.09"
              strokeWidth="5"
            />
            <motion.circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke={accent === 'primary' ? '#E5383B' : '#D3D3D3'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={prefersReducedMotion ? false : { strokeDashoffset: circumference }}
              whileInView={{ strokeDashoffset: dashOffset }}
              viewport={{ once: true }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.85,
                delay: prefersReducedMotion ? 0 : index * 0.06,
                ease: [0.16, 1, 0.3, 1],
              }}
            />
          </svg>
          <span className="font-mono-num absolute text-[11px] font-semibold text-[#D3D3D3]">
            {value === 0 ? '0' : 'LIVE'}
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3 text-[11px] text-[#B1A7A6]">
        <span>{sublabel}</span>
        <span className="font-mono-num text-[#D3D3D3]/70">Firestore</span>
      </div>
    </motion.div>
  );
}

interface InteractiveStatisticsVisualProps {
  stats: PlatformStats;
  labels?: {
    donors: string;
    activeRequests: string;
    verifiedPartners: string;
    connections: string;
  };
  /** Optional real Firestore breakdowns rendered on Admin Dashboard */
  bloodGroupDistribution?: Partial<Record<BloodGroup, number>>;
  requestStatusDistribution?: Array<{ label: string; count: number }>;
}

const ALL_GROUPS: BloodGroup[] = ['O+', 'B+', 'A+', 'AB+', 'O-', 'B-', 'A-', 'AB-'];

/**
 * InteractiveStatisticsVisual — Precision radial ring gauges & real-data distribution bars.
 * Displays authentic live Firestore counts (0 when empty — never fabricated numbers).
 */
export function InteractiveStatisticsVisual({
  stats,
  labels = {
    donors: 'Registered Voluntary Donors',
    activeRequests: 'Active Verified Requests',
    verifiedPartners: 'Verified Hospital Partners',
    connections: 'Successful Donor Connections',
  },
  bloodGroupDistribution,
  requestStatusDistribution,
}: InteractiveStatisticsVisualProps) {
  const prefersReducedMotion = useReducedMotion();
  const maxGroupCount = bloodGroupDistribution
    ? Math.max(1, ...ALL_GROUPS.map((g) => bloodGroupDistribution[g] ?? 0))
    : 1;
  const maxStatusCount = requestStatusDistribution
    ? Math.max(1, ...requestStatusDistribution.map((s) => s.count))
    : 1;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <RadialMetricGauge
          index={0}
          label={labels.donors}
          value={stats.registeredDonors}
          sublabel="Opted-in 18+ community"
          accent="primary"
        />
        <RadialMetricGauge
          index={1}
          label={labels.activeRequests}
          value={stats.activeRequests}
          sublabel="Verified hospital needs"
          accent="primary"
        />
        <RadialMetricGauge
          index={2}
          label={labels.verifiedPartners}
          value={stats.verifiedPartners}
          sublabel="Licensed centres & hospitals"
          accent="white"
        />
        <RadialMetricGauge
          index={3}
          label={labels.connections}
          value={stats.successfulConnections}
          sublabel="Consent-confirmed links"
          accent="primary"
        />
      </div>

      {(bloodGroupDistribution || requestStatusDistribution) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {bloodGroupDistribution && (
            <div className="ll-surface rounded-2xl p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold tracking-wide text-white uppercase">
                  Registered Donor Blood Groups
                </h3>
                <span className="font-mono-num text-[11px] text-[#B1A7A6]">Live Firestore Count</span>
              </div>
              <div className="space-y-2.5">
                {ALL_GROUPS.map((group) => {
                  const count = bloodGroupDistribution[group] ?? 0;
                  const scaleRatio = count === 0 ? 0 : Math.max(0.06, count / maxGroupCount);
                  return (
                    <div key={group} className="flex items-center gap-3">
                      <span className="font-mono-num w-9 text-xs font-semibold text-white">
                        {group}
                      </span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/8">
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleX: 0 }}
                          animate={{ scaleX: scaleRatio }}
                          transition={{
                            duration: prefersReducedMotion ? 0 : 0.6,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          style={{ transformOrigin: '0% 50%' }}
                          className="h-full w-full rounded-full bg-gradient-to-r from-[#A4161A] to-[#E5383B]"
                        />
                      </div>
                      <span className="font-mono-num w-8 text-right text-xs text-[#D3D3D3]">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {requestStatusDistribution && (
            <div className="ll-surface rounded-2xl p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold tracking-wide text-white uppercase">
                  Request Pipeline Distribution
                </h3>
                <span className="font-mono-num text-[11px] text-[#B1A7A6]">Real-time Snapshot</span>
              </div>
              <div className="space-y-2.5">
                {requestStatusDistribution.map((row) => {
                  const scaleRatio =
                    row.count === 0 ? 0 : Math.max(0.06, row.count / maxStatusCount);
                  return (
                    <div key={row.label} className="flex items-center gap-3">
                      <span className="w-36 truncate text-xs text-[#D3D3D3]">{row.label}</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/8">
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleX: 0 }}
                          animate={{ scaleX: scaleRatio }}
                          transition={{
                            duration: prefersReducedMotion ? 0 : 0.6,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          style={{ transformOrigin: '0% 50%' }}
                          className="h-full w-full rounded-full bg-gradient-to-r from-[#660708] via-[#BA181B] to-[#E5383B]"
                        />
                      </div>
                      <span className="font-mono-num w-8 text-right text-xs text-white">
                        {row.count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
