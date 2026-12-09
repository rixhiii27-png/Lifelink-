import { motion, useReducedMotion } from 'motion/react';

interface EmergencyPulseAnimationProps {
  activeWaveKm?: number;
  statusLabel?: string;
  compact?: boolean;
}

/**
 * Calibrated concentric crimson wave animation visualizing LifeLink's
 * expanding geographical donor coordination radii (5 km -> 10 km -> 25 km).
 */
export function EmergencyPulseAnimation({
  activeWaveKm = 5,
  statusLabel = 'Wave Coordination Active',
  compact = false,
}: EmergencyPulseAnimationProps) {
  const prefersReducedMotion = useReducedMotion();
  const size = compact ? 116 : 168;
  const center = size / 2;
  const rings = compact ? [22, 37, 52] : [30, 52, 74];

  return (
    <div className="flex items-center gap-4">
      <div
        className="relative flex shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#0B090A]"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
          <defs>
            <radialGradient id="ll-wave-core" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E5383B" stopOpacity="0.34" />
              <stop offset="65%" stopColor="#A4161A" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#0B090A" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle crosshair calibration ticks */}
          <line
            x1={center}
            y1={10}
            x2={center}
            y2={size - 10}
            stroke="#D3D3D3"
            strokeOpacity="0.1"
            strokeWidth="1"
          />
          <line
            x1={10}
            y1={center}
            x2={size - 10}
            y2={center}
            stroke="#D3D3D3"
            strokeOpacity="0.1"
            strokeWidth="1"
          />

          <circle cx={center} cy={center} r={rings[2]} fill="url(#ll-wave-core)" />

          {/* Static calibrated radius rings */}
          {rings.map((r, idx) => {
            const waveVal = idx === 0 ? 5 : idx === 1 ? 10 : 25;
            const reached = activeWaveKm >= waveVal;
            return (
              <circle
                key={r}
                cx={center}
                cy={center}
                r={r}
                fill="none"
                stroke={reached ? '#E5383B' : '#D3D3D3'}
                strokeOpacity={reached ? 0.42 : 0.14}
                strokeWidth={reached ? 1.25 : 1}
                strokeDasharray={idx === 2 ? '3 4' : undefined}
              />
            );
          })}

          {/* Expanding calibrated wave front */}
          {!prefersReducedMotion && (
            <motion.circle
              cx={center}
              cy={center}
              r={rings[0]}
              fill="none"
              stroke="#E5383B"
              strokeWidth="1.5"
              initial={{ r: 8, opacity: 0.8 }}
              animate={{ r: rings[2], opacity: 0 }}
              transition={{ duration: 3.1, repeat: Infinity, ease: 'easeOut' }}
            />
          )}

          {!prefersReducedMotion && (
            <motion.circle
              cx={center}
              cy={center}
              r={rings[0]}
              fill="none"
              stroke="#BA181B"
              strokeWidth="1.25"
              initial={{ r: 8, opacity: 0.7 }}
              animate={{ r: rings[2], opacity: 0 }}
              transition={{ duration: 3.1, delay: 1.55, repeat: Infinity, ease: 'easeOut' }}
            />
          )}

          {/* Central verified request beacon */}
          <circle cx={center} cy={center} r={5.5} fill="#BA181B" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      </div>

      <div className="min-w-0 space-y-1.5">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[#E5383B] uppercase">
          {statusLabel}
        </p>
        <p className="font-mono-num text-lg font-semibold text-white">
          {activeWaveKm > 0 ? `${activeWaveKm} km radius` : 'Awaiting verification'}
        </p>
        <p className="text-xs leading-relaxed text-[#B1A7A6]">
          Progressive radius expansion · 5 km · 10 km · 25 km approximate locality waves
        </p>
      </div>
    </div>
  );
}
