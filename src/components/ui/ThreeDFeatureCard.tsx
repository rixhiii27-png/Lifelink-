import { DepthCard } from '../scroll/DepthCard';

interface ThreeDFeatureCardProps {
  stepNumber: string;
  title: string;
  description: string;
  metaLabel?: string;
  index?: number;
}

function IsometricStepEmblem({ step }: { step: string }) {
  switch (step) {
    case '01':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11" aria-hidden="true">
          <defs>
            <linearGradient id="ll-iso-1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E5383B" />
              <stop offset="100%" stopColor="#660708" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="46" rx="20" ry="7" fill="#660708" fillOpacity="0.45" />
          <circle cx="32" cy="24" r="10" fill="url(#ll-iso-1)" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1" />
          <path d="M18 45c2.2-7.5 8.5-11 14-11s11.8 3.5 14 11" fill="none" stroke="#E5383B" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="48" cy="18" r="3" fill="#FFFFFF" />
        </svg>
      );
    case '02':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11" aria-hidden="true">
          <defs>
            <linearGradient id="ll-iso-2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E5383B" />
              <stop offset="100%" stopColor="#A4161A" />
            </linearGradient>
          </defs>
          <path
            d="M32 9L50 16.5V31c0 12.2-7.6 20.3-18 24-10.4-3.7-18-11.8-18-24V16.5L32 9z"
            fill="#161A1D"
            stroke="url(#ll-iso-2)"
            strokeWidth="2"
          />
          <path d="M32 22v18M23 31h18" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case '03':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11" aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="none" stroke="#D3D3D3" strokeOpacity="0.18" strokeDasharray="3 4" />
          <circle cx="32" cy="32" r="14" fill="none" stroke="#BA181B" strokeOpacity="0.65" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="6" fill="#E5383B" stroke="#FFFFFF" strokeWidth="1.4" />
          <circle cx="48" cy="21" r="3" fill="#FFFFFF" />
          <circle cx="17" cy="42" r="2.6" fill="#E5383B" />
        </svg>
      );
    case '04':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11" aria-hidden="true">
          <path d="M16 38C22 20 42 20 48 38" fill="none" stroke="#E5383B" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 38C24 44 40 44 48 38" fill="none" stroke="#D3D3D3" strokeOpacity="0.28" strokeWidth="1.4" />
          <circle cx="16" cy="38" r="6.5" fill="#BA181B" stroke="#FFFFFF" strokeWidth="1.4" />
          <circle cx="48" cy="38" r="6.5" fill="#161A1D" stroke="#E5383B" strokeWidth="2" />
          <circle cx="32" cy="24" r="3" fill="#FFFFFF" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11" aria-hidden="true">
          <polygon points="32,10 52,21 32,32 12,21" fill="#BA181B" fillOpacity="0.88" stroke="#FFFFFF" strokeOpacity="0.25" />
          <polygon points="12,21 32,32 32,53 12,42" fill="#660708" stroke="#FFFFFF" strokeOpacity="0.16" />
          <polygon points="52,21 32,32 32,53 52,42" fill="#161A1D" stroke="#E5383B" strokeOpacity="0.45" />
          <path d="M27 21h10M32 16v10" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

/**
 * Upgraded ThreeDFeatureCard built on zero-re-render DepthCard (eliminates mousemove setState lag).
 */
export function ThreeDFeatureCard({
  stepNumber,
  title,
  description,
  metaLabel,
  index = 0,
}: ThreeDFeatureCardProps) {
  return (
    <DepthCard index={index} className="p-6">
      <div className="flex h-full flex-col justify-between">
        <div>
          <div className="mb-5 flex items-center justify-between">
            <IsometricStepEmblem step={stepNumber} />
            <span className="font-mono-num text-xs font-semibold tracking-[0.2em] text-[#B1A7A6]">
              {stepNumber}
            </span>
          </div>

          <h3 className="font-display text-lg font-semibold leading-snug text-white">{title}</h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#B1A7A6]">{description}</p>
        </div>

        {metaLabel && (
          <div className="mt-6 border-t border-white/8 pt-3 font-mono-num text-[11px] tracking-wide text-[#D3D3D3]/75">
            {metaLabel}
          </div>
        )}
      </div>
    </DepthCard>
  );
}
