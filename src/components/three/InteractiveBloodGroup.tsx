import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { RotateCw, ShieldAlert } from 'lucide-react';
import { BloodCell3D } from './BloodCell3D';
import { DepthCard } from '../scroll/DepthCard';
import { Staggered3DGrid } from '../scroll/Staggered3DGrid';
import type { BloodGroup } from '../../types/lifelink';

interface BloodGroupSpecimen {
  group: BloodGroup;
  antigens: string;
  plasmaAntibodies: string;
  rbcSummary: string;
  clinicalNote: string;
  hasA: boolean;
  hasB: boolean;
  hasRh: boolean;
}

const BLOOD_GROUP_SPECIMENS: BloodGroupSpecimen[] = [
  {
    group: 'A+',
    antigens: 'A antigen · Rh(D) positive',
    plasmaAntibodies: 'Anti-B antibodies in plasma',
    rbcSummary: 'Common ABO/Rh group frequently requested for surgical and trauma care.',
    clinicalNote:
      'Clinical blood centres verify ABO & Rh(D) grouping and perform cross-matching before transfusion.',
    hasA: true,
    hasB: false,
    hasRh: true,
  },
  {
    group: 'A-',
    antigens: 'A antigen · Rh(D) negative',
    plasmaAntibodies: 'Anti-B antibodies in plasma',
    rbcSummary: 'Carries A surface glycoproteins without the Rh(D) protein factor.',
    clinicalNote:
      'Rh-negative requests often benefit from verified voluntary donor availability nearby.',
    hasA: true,
    hasB: false,
    hasRh: false,
  },
  {
    group: 'B+',
    antigens: 'B antigen · Rh(D) positive',
    plasmaAntibodies: 'Anti-A antibodies in plasma',
    rbcSummary:
      'Widely represented across Karnataka and India; essential for routine and urgent blood bank inventory.',
    clinicalNote:
      'Hospital blood banks confirm component-specific compatibility (PRBC, platelets, plasma).',
    hasA: false,
    hasB: true,
    hasRh: true,
  },
  {
    group: 'B-',
    antigens: 'B antigen · Rh(D) negative',
    plasmaAntibodies: 'Anti-A antibodies in plasma',
    rbcSummary: 'Less common Rh-negative group carrying B surface antigens.',
    clinicalNote: 'Final selection is always managed by a licensed blood centre pathologist.',
    hasA: false,
    hasB: true,
    hasRh: false,
  },
  {
    group: 'AB+',
    antigens: 'A & B antigens · Rh(D) positive',
    plasmaAntibodies: 'Neither Anti-A nor Anti-B',
    rbcSummary:
      'Expresses both A and B surface markers alongside Rh(D) proteins on the red cell membrane.',
    clinicalNote:
      'Plasma components and red cell components follow distinct hospital transfusion protocols.',
    hasA: true,
    hasB: true,
    hasRh: true,
  },
  {
    group: 'AB-',
    antigens: 'A & B antigens · Rh(D) negative',
    plasmaAntibodies: 'Neither Anti-A nor Anti-B',
    rbcSummary: 'Rare Rh-negative group with both A and B surface markers.',
    clinicalNote:
      'Rare donor networks rely on verified voluntary registration and timely blood centre screening.',
    hasA: true,
    hasB: true,
    hasRh: false,
  },
  {
    group: 'O+',
    antigens: 'No A/B antigens · Rh(D) positive',
    plasmaAntibodies: 'Anti-A and Anti-B in plasma',
    rbcSummary:
      'Lacks A and B carbohydrate chains while expressing the Rh(D) surface protein.',
    clinicalNote: 'One of the highest-demand groups across hospital emergency departments.',
    hasA: false,
    hasB: false,
    hasRh: true,
  },
  {
    group: 'O-',
    antigens: 'No A/B antigens · Rh(D) negative',
    plasmaAntibodies: 'Anti-A and Anti-B in plasma',
    rbcSummary: 'Smooth erythrocyte surface lacking A, B, and Rh(D) surface antigens.',
    clinicalNote:
      'Even in emergencies, licensed clinicians govern transfusion decisions and cross-matching.',
    hasA: false,
    hasB: false,
    hasRh: false,
  },
];

function MiniBloodCellGlyph({
  hasA,
  hasB,
  hasRh,
  active,
}: {
  hasA: boolean;
  hasB: boolean;
  hasRh: boolean;
  active: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const gradId = `ll-mini-${hasA ? 'a' : '0'}-${hasB ? 'b' : '0'}-${hasRh ? 'p' : 'n'}`;

  return (
    <motion.svg
      viewBox="0 0 64 64"
      className="h-11 w-11 shrink-0"
      aria-hidden="true"
      animate={
        prefersReducedMotion
          ? undefined
          : active
            ? { rotate: [0, 8, -6, 0], scale: 1.06 }
            : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
    >
      <defs>
        <radialGradient id={gradId} cx="36%" cy="32%" r="66%">
          <stop offset="0%" stopColor={active ? '#E5383B' : '#BA181B'} />
          <stop offset="62%" stopColor="#A4161A" />
          <stop offset="100%" stopColor="#660708" />
        </radialGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="19"
        fill={`url(#${gradId})`}
        stroke={active ? '#FFFFFF' : '#D3D3D3'}
        strokeOpacity={active ? 0.58 : 0.18}
        strokeWidth="1.2"
      />
      <ellipse cx="32" cy="32" rx="8.5" ry="6.2" fill="#0B090A" fillOpacity="0.34" />

      {hasA && (
        <>
          <polygon points="32,7 29,13 35,13" fill="#FFFFFF" />
          <polygon points="57,32 51,29 51,35" fill="#FFFFFF" />
          <polygon points="32,57 29,51 35,51" fill="#FFFFFF" />
          <polygon points="7,32 13,29 13,35" fill="#FFFFFF" />
        </>
      )}

      {hasB && (
        <>
          <circle cx="48" cy="16" r="3" fill="#E5383B" stroke="#FFFFFF" strokeWidth="0.7" />
          <circle cx="48" cy="48" r="3" fill="#E5383B" stroke="#FFFFFF" strokeWidth="0.7" />
          <circle cx="16" cy="48" r="3" fill="#E5383B" stroke="#FFFFFF" strokeWidth="0.7" />
          <circle cx="16" cy="16" r="3" fill="#E5383B" stroke="#FFFFFF" strokeWidth="0.7" />
        </>
      )}

      {hasRh && (
        <>
          <line
            x1="23"
            y1="14"
            x2="21"
            y2="9"
            stroke="#D3D3D3"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="41"
            y1="50"
            x2="43"
            y2="55"
            stroke="#D3D3D3"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}
    </motion.svg>
  );
}

/**
 * Interactive 8-Blood-Group 3D Explorer.
 * - All 8 blood groups enter at staggered 3D depth levels via Staggered3DGrid + zero-re-render DepthCard
 * - Paired with a single offscreen-pausing WebGL BloodCell3D specimen viewport
 * - Explicitly notes educational scope (never implies automated clinical compatibility)
 */
export function InteractiveBloodGroup() {
  const [selected, setSelected] = useState<BloodGroup>('O+');
  const activeSpecimen =
    BLOOD_GROUP_SPECIMENS.find((item) => item.group === selected) ?? BLOOD_GROUP_SPECIMENS[6];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left 7 cols: 8 staggered 3D blood group cards */}
      <Staggered3DGrid className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:col-span-7">
        {BLOOD_GROUP_SPECIMENS.map((item, idx) => {
          const isSelected = item.group === selected;
          return (
            <DepthCard
              key={item.group}
              index={idx}
              maxTilt={5.5}
              className={
                isSelected
                  ? '!border-[#E5383B] !bg-gradient-to-b !from-[#660708]/45 !to-[#161A1D] shadow-[0_14px_34px_rgba(102,7,8,0.45)]'
                  : ''
              }
            >
              <button
                type="button"
                onClick={() => setSelected(item.group)}
                onMouseEnter={() => setSelected(item.group)}
                aria-pressed={isSelected}
                className="flex h-full w-full flex-col justify-between p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5383B]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-2xl font-bold tracking-tight text-white">
                    {item.group}
                  </span>
                  <MiniBloodCellGlyph
                    hasA={item.hasA}
                    hasB={item.hasB}
                    hasRh={item.hasRh}
                    active={isSelected}
                  />
                </div>

                <div className="mt-4 space-y-1 border-t border-white/8 pt-2.5">
                  <p className="font-mono-num text-[10px] tracking-wider text-[#D3D3D3]/80 uppercase">
                    {item.hasRh ? 'Rh(D) Positive' : 'Rh(D) Negative'}
                  </p>
                  <p className="line-clamp-1 text-[11px] text-[#B1A7A6]">
                    {item.hasA && item.hasB
                      ? 'A + B surface'
                      : item.hasA
                        ? 'A surface marker'
                        : item.hasB
                          ? 'B surface marker'
                          : 'No A/B markers'}
                  </p>
                </div>
              </button>
            </DepthCard>
          );
        })}
      </Staggered3DGrid>

      {/* Right 5 cols: Shared live PBR 3D BloodCell3D Specimen + Educational Detail */}
      <div className="ll-surface-elevated flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.18em] text-[#E5383B] uppercase">
                Live 3D Specimen · Group {activeSpecimen.group}
              </p>
              <p className="mt-0.5 text-xs text-[#B1A7A6]">{activeSpecimen.antigens}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] text-[#D3D3D3]/80">
              <RotateCw className="h-3.5 w-3.5 text-[#E5383B]" />
              Drag to orbit
            </span>
          </div>

          <BloodCell3D
            bloodGroup={activeSpecimen.group}
            heightClass="h-56 sm:h-64"
            interactive
            caption="Educational 3D antigen model · White cones: A · Crimson spheres: B · Silver posts: Rh(D)"
          />

          <motion.div
            key={activeSpecimen.group}
            initial={{ opacity: 0.2, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="mt-4 space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-white/8 pb-2 text-xs">
              <span className="text-[#B1A7A6]">Plasma profile</span>
              <span className="font-medium text-white">{activeSpecimen.plasmaAntibodies}</span>
            </div>
            <p className="text-sm leading-relaxed text-[#D3D3D3]">{activeSpecimen.rbcSummary}</p>
            <p className="text-xs leading-relaxed text-[#B1A7A6]">{activeSpecimen.clinicalNote}</p>
          </motion.div>
        </div>

        {/* Mandatory clinical compatibility disclaimer */}
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#BA181B]/35 bg-[#660708]/20 p-3.5 text-xs leading-relaxed text-[#D3D3D3]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E5383B]" />
          <p>
            <strong className="font-semibold text-white">Educational visual only:</strong> These 3D
            animations do not represent automated clinical compatibility or donor eligibility. Final
            blood grouping, infectious-disease screening, and cross-matching are always performed by
            licensed blood centre clinicians.
          </p>
        </div>
      </div>
    </div>
  );
}
