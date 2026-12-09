import React, { Suspense, useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Globe,
  Layers,
  Lock,
  MapPin,
  Radio,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useLanguage } from '../context/LanguageContext';
import type { LanguageCode, PartnerOrganisation, PlatformStats } from '../types/lifelink';
import type { AppRoute } from '../components/layout/Navbar';
import { ScrollProgressIndicator } from '../components/scroll/ScrollProgressIndicator';
import { ScrollSection3D } from '../components/scroll/ScrollSection3D';
import { ScrollReveal3D } from '../components/scroll/ScrollReveal3D';
import { ParallaxLayer } from '../components/scroll/ParallaxLayer';
import { DepthCard } from '../components/scroll/DepthCard';
import { Staggered3DGrid } from '../components/scroll/Staggered3DGrid';
import {
  CinematicPinnedSection,
  type PinnedStoryStep,
} from '../components/scroll/CinematicPinnedSection';
import { InteractiveStatisticsVisual } from '../components/ui/InteractiveStatisticsVisual';

const BloodCellScrollScene = React.lazy(() =>
  import('../components/three/BloodCellScrollScene').then((m) => ({
    default: m.BloodCellScrollScene,
  }))
);
const DonorConnectionNetwork = React.lazy(() =>
  import('../components/three/DonorConnectionNetwork').then((m) => ({
    default: m.DonorConnectionNetwork,
  }))
);
const InteractiveBloodGroup = React.lazy(() =>
  import('../components/three/InteractiveBloodGroup').then((m) => ({
    default: m.InteractiveBloodGroup,
  }))
);
const InteractiveCellExplorer3D = React.lazy(() =>
  import('../components/three/InteractiveCellExplorer3D').then((m) => ({
    default: m.InteractiveCellExplorer3D,
  }))
);
const BloodCellParticleField = React.lazy(() =>
  import('../components/three/BloodCellParticleField').then((m) => ({
    default: m.BloodCellParticleField,
  }))
);

const PINNED_STAGE_TAGS = [
  'Donor Profile Appears',
  'Emergency Request Logged',
  'Wave Network Formed',
  'Donor Alert Dispatched',
  'Blood Centre Coordination',
];

const PLATFORM_FEATURES = [
  {
    icon: ShieldCheck,
    tag: 'Verification Gate',
    title: 'Zero Unverified Mass Alerts',
    desc: 'Every blood request is verified by LifeLink administrators or an authorised hospital partner before a single donor notification is triggered.',
  },
  {
    icon: Lock,
    tag: 'Privacy Architecture',
    title: 'Approximate Locality Coarsening',
    desc: 'Exact home addresses are never stored or displayed. Matching uses coarse ~1.5 km locality coordinates isolated by Firestore security rules.',
  },
  {
    icon: Radio,
    tag: 'Backend Matching Engine',
    title: 'Progressive 5 km · 10 km · 25 km Waves',
    desc: 'Smart expanding radius waves with 24-hour notification rate limits prevent alert fatigue and halt immediately on fulfilment or cancellation.',
  },
  {
    icon: UserCheck,
    tag: 'Consent Ledger',
    title: 'Explicit Per-Request Contact Sharing',
    desc: 'Voluntary donors review hospital details first and explicitly choose whether to share their phone number or coordinate through the blood centre.',
  },
  {
    icon: Building2,
    tag: 'Clinical Safety',
    title: 'Authorised Blood-Centre Protocol',
    desc: 'LifeLink coordinates human connection only. Licensed blood-bank clinicians always conduct screening, haemoglobin checks, and cross-matching.',
  },
  {
    icon: Globe,
    tag: 'Bengaluru & Beyond',
    title: 'Multilingual EN · ಕನ್ನಡ · हिन्दी Access',
    desc: 'Designed for Bengaluru, Karnataka with native English, Kannada, and Hindi language support ready to scale cleanly across India.',
  },
];

export function HomePage({ navigate }: { navigate: (to: AppRoute) => void }) {
  const { t, lang, setLang } = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);
  const heroScrollProgressRef = useRef(0);

  const [stats, setStats] = useState<PlatformStats>({
    registeredDonors: 0,
    activeRequests: 0,
    verifiedPartners: 0,
    successfulConnections: 0,
  });
  const [verifiedPartners, setVerifiedPartners] = useState<PartnerOrganisation[]>([]);
  const [showAnatomyExplorer, setShowAnatomyExplorer] = useState(false);

  // Scroll-driven Hero MotionValues (0 React re-renders during scroll)
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  useMotionValueEvent(heroScrollProgress, 'change', (latest) => {
    heroScrollProgressRef.current = Math.min(Math.max(latest, 0), 1);
  });

  const heroCopyOpacity = useTransform(heroScrollProgress, [0, 0.65, 1], [1, 0.55, 0.1]);
  const heroCopyY = useTransform(heroScrollProgress, [0, 1], [0, -68]);
  const heroCopyScale = useTransform(heroScrollProgress, [0, 1], [1, 0.96]);

  // Authentic Firestore queries — zero fabricated numbers
  useEffect(() => {
    let active = true;
    async function loadPublicData() {
      try {
        const statsSnap = await getDoc(doc(db, 'public_stats', 'platform'));
        if (active && statsSnap.exists()) {
          const data = statsSnap.data() as Partial<PlatformStats>;
          setStats({
            registeredDonors: Number(data.registeredDonors ?? 0),
            activeRequests: Number(data.activeRequests ?? 0),
            verifiedPartners: Number(data.verifiedPartners ?? 0),
            successfulConnections: Number(data.successfulConnections ?? 0),
          });
        }
      } catch {
        // Keep honest 0 defaults until database counters exist
      }

      try {
        const q = query(
          collection(db, 'partners'),
          where('verificationStatus', '==', 'Verified'),
          limit(6)
        );
        const snap = await getDocs(q);
        if (active) {
          setVerifiedPartners(snap.docs.map((d) => d.data() as PartnerOrganisation));
        }
      } catch {
        // Empty until administrators verify partner blood centres
      }
    }

    void loadPublicData();
    return () => {
      active = false;
    };
  }, []);

  const pinnedSteps: PinnedStoryStep[] = t.steps.items.map((item, idx) => ({
    num: item.num,
    title: item.title,
    desc: item.desc,
    stageTag: PINNED_STAGE_TAGS[idx] ?? `Stage ${item.num}`,
  }));

  return (
    <div className="bg-[#0B090A] text-white">
      <ScrollProgressIndicator />

      {/* ===================================================================== */}
      {/* SECTION 1 — CINEMATIC SCROLL-DRIVEN 3D HERO                           */}
      {/* ===================================================================== */}
      <section
        ref={heroRef}
        className="relative flex min-h-[92vh] items-center overflow-hidden border-b border-white/10"
      >
        <Suspense
          fallback={
            <div
              className="absolute inset-0 bg-[#0B090A]"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 72% 48%, rgba(164,22,26,0.34) 0%, #0B090A 68%)',
              }}
            />
          }
        >
          <BloodCellScrollScene scrollProgressRef={heroScrollProgressRef} />
        </Suspense>

        {/* Directional dark studio scrim: keeps left typography legible & right 3D cell crisp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(11,9,10,0.92) 0%, rgba(11,9,10,0.72) 44%, rgba(11,9,10,0.2) 76%, rgba(11,9,10,0.52) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
          style={{
            background: 'linear-gradient(180deg, rgba(11,9,10,0) 0%, #0B090A 100%)',
          }}
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <motion.div
            style={
              prefersReducedMotion
                ? undefined
                : { opacity: heroCopyOpacity, y: heroCopyY, scale: heroCopyScale }
            }
            className="max-w-2xl"
          >
            <motion.div
              initial={prefersReducedMotion ? undefined : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="font-mono-num text-xs font-medium tracking-[0.2em] text-[#E5383B] uppercase">
                {t.hero.regionNote}
              </p>

              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[62px]">
                {lang === 'en' ? (
                  <>
                    One Community.
                    <br />
                    One Connection.
                    <br />
                    <span className="bg-gradient-to-r from-[#FFFFFF] via-[#F5F3F4] to-[#E5383B] bg-clip-text text-transparent">
                      A Lifeline for Someone.
                    </span>
                  </>
                ) : (
                  t.hero.headline
                )}
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#D3D3D3] sm:text-lg">
                {t.hero.supporting}
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate('/request-blood')}
                  className="ll-btn-primary inline-flex min-h-[50px] items-center gap-2.5 rounded-xl px-7 py-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>{t.hero.ctaRequest}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/register-donor')}
                  className="ll-btn-secondary inline-flex min-h-[50px] items-center gap-2.5 rounded-xl px-7 py-3 text-sm font-semibold text-white"
                >
                  <span>{t.hero.ctaDonor}</span>
                  <ArrowRight className="h-4 w-4 text-[#E5383B]" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/blood-banks')}
                  className="inline-flex min-h-[50px] items-center gap-1.5 px-3 py-3 text-sm font-medium text-[#D3D3D3] transition-colors hover:text-white"
                >
                  <MapPin className="h-4 w-4 text-[#E5383B]" />
                  <span>{t.hero.ctaBanks}</span>
                </button>
              </div>

              {/* Clean unboxed clinical safeguards & language selector */}
              <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-[#B1A7A6]">
                <span>Verified Requests Only</span>
                <span aria-hidden="true">·</span>
                <span>Coarse Location Privacy</span>
                <span aria-hidden="true">·</span>
                <span>Authorised Blood Centres</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-2.5">
                  {(
                    [
                      ['en', 'EN'],
                      ['kn', 'ಕನ್ನಡ'],
                      ['hi', 'हिन्दी'],
                    ] as Array<[LanguageCode, string]>
                  ).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`transition-colors ${
                        lang === code
                          ? 'font-semibold text-white underline underline-offset-4'
                          : 'hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Calibrated scientific ruler footer strip */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-4 z-10 mx-auto hidden max-w-7xl items-center justify-between px-8 font-mono-num text-[10px] tracking-[0.22em] text-[#B1A7A6]/65 uppercase sm:flex"
        >
          <span>01 · ERYTHROCYTE SCROLL ENGINE</span>
          <span>BENGALURU · 12.9716° N · 77.5946° E</span>
          <span>SCROLL TO EXPERIENCE</span>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SECTION 2 — OUR MISSION (3D DEPTH REVEAL + SUBTLE PARALLAX)           */}
      {/* ===================================================================== */}
      <ScrollSection3D className="relative border-b border-white/10 bg-[#0B090A] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <ParallaxLayer distance={24} className="lg:col-span-6">
              <p className="font-mono-num text-xs font-semibold tracking-[0.2em] text-[#E5383B] uppercase">
                02 · Our Mission
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Every connection matters.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#D3D3D3]">
                In an emergency, finding willing voluntary blood donors often turns into fragmented
                forwarded messages and unverified phone numbers. LifeLink replaces chaos with a
                verified, privacy-engineered donor coordination network built for Bengaluru&apos;s
                hospitals, licensed blood centres, and voluntary community.
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <ScrollReveal3D delay={0.05}>
                  <div className="ll-surface rounded-2xl p-4">
                    <p className="font-mono-num text-xs font-semibold text-[#E5383B]">
                      VERIFIED FIRST
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#D3D3D3]">
                      Requests undergo hospital or admin verification before notifying donors.
                    </p>
                  </div>
                </ScrollReveal3D>
                <ScrollReveal3D delay={0.14}>
                  <div className="ll-surface rounded-2xl p-4">
                    <p className="font-mono-num text-xs font-semibold text-[#E5383B]">
                      CLINICAL SAFETY
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#D3D3D3]">
                      Licensed blood centres always govern eligibility and cross-matching.
                    </p>
                  </div>
                </ScrollReveal3D>
              </div>
            </ParallaxLayer>

            <ParallaxLayer distance={-20} className="lg:col-span-6">
              <div className="ll-surface-elevated rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                  <span className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                    <Bell className="h-4 w-4 text-[#E5383B]" />
                    Lock-Screen Safe Alert Format
                  </span>
                  <span className="font-mono-num text-xs text-[#E5383B]">
                    Wave 1 · 5 km · Zero PII
                  </span>
                </div>

                <div className="mt-4 rounded-xl border border-[#BA181B]/45 bg-[#0B090A] p-5">
                  <p className="font-mono-num text-[11px] font-bold tracking-wider text-[#E5383B]">
                    LIFELINK — VERIFIED BLOOD DONATION REQUEST
                  </p>
                  <p className="mt-2 text-sm text-white">
                    A verified blood request has been received in your selected Bengaluru locality.
                  </p>
                  <div className="mt-3 space-y-1 font-mono-num text-xs text-[#D3D3D3]">
                    <p>Blood Group: O+ · Packed Red Blood Cells (PRBC)</p>
                    <p>Hospital: Verified Partner Facility · Bengaluru</p>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#B1A7A6]">
                    If you are willing and available, open LifeLink to review and respond. Final
                    eligibility and compatibility are always determined by the authorised blood
                    centre.
                  </p>
                </div>

                <p className="mt-4 text-xs leading-relaxed text-[#B1A7A6]">
                  Patient names, diagnoses, and private donor phone numbers are never placed in
                  alert payloads.
                </p>
              </div>
            </ParallaxLayer>
          </div>
        </div>
      </ScrollSection3D>

      {/* ===================================================================== */}
      {/* SECTION 3 — HOW IT WORKS (PINNED 3D SCROLL STORYTELLING)              */}
      {/* ===================================================================== */}
      <CinematicPinnedSection
        eyebrow="03 · How LifeLink Works"
        heading={t.steps.heading}
        subheading={t.steps.subheading}
        steps={pinnedSteps}
        onLearnMore={() => navigate('/how-it-works')}
      />

      {/* ===================================================================== */}
      {/* SECTION 4 — BLOOD GROUPS (8 STAGGERED 3D DEPTH CARDS + LIVE SPECIMEN) */}
      {/* ===================================================================== */}
      <ScrollSection3D className="relative border-b border-white/10 bg-[#0B090A] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="font-mono-num text-xs font-semibold tracking-[0.2em] text-[#E5383B] uppercase">
                04 · Blood Groups
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Blood Group &amp; Antigen Explorer
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#D3D3D3]">
                Inspect all eight ABO and Rh(D) profiles emerging in layered depth. Select any group
                to examine its educational surface antigen structure on a live physically based 3D
                erythrocyte.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAnatomyExplorer((prev) => !prev)}
              className="ll-btn-secondary inline-flex items-center gap-2 self-start rounded-xl px-4 py-2.5 text-xs font-semibold text-white lg:self-end"
            >
              <Layers className="h-4 w-4 text-[#E5383B]" />
              <span>
                {showAnatomyExplorer
                  ? 'Hide Cutaway Cell Anatomy'
                  : 'Open Exploded 3D Cell Cutaway'}
              </span>
              {showAnatomyExplorer ? (
                <ChevronUp className="h-4 w-4 text-[#B1A7A6]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#B1A7A6]" />
              )}
            </button>
          </div>

          <Suspense
            fallback={
              <div className="ll-dot-grid flex h-[420px] items-center justify-center rounded-2xl border border-white/12 bg-[#161A1D] text-sm text-[#B1A7A6]">
                Loading 3D blood group specimens...
              </div>
            }
          >
            <InteractiveBloodGroup />
          </Suspense>

          {showAnatomyExplorer && (
            <div className="mt-8">
              <Suspense
                fallback={
                  <div className="flex h-[520px] items-center justify-center rounded-2xl border border-white/12 bg-[#161A1D] text-sm text-[#B1A7A6]">
                    Loading exploded erythrocyte cutaway...
                  </div>
                }
              >
                <InteractiveCellExplorer3D />
              </Suspense>
            </div>
          )}
        </div>
      </ScrollSection3D>

      {/* ===================================================================== */}
      {/* SECTION 5 — DONOR COMMUNITY (3D NETWORK + REAL FIRESTORE COUNTERS)    */}
      {/* ===================================================================== */}
      <ScrollSection3D className="relative border-b border-white/10 bg-[#161A1D] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="font-mono-num text-xs font-semibold tracking-[0.2em] text-[#E5383B] uppercase">
                05 · Donor Community
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                {t.stats.heading}
              </h2>
              <p className="mt-3 text-base text-[#D3D3D3]">{t.stats.subheading}</p>
            </div>
            <p className="font-mono-num text-xs text-[#B1A7A6]">{t.stats.liveCaption}</p>
          </div>

          <div className="mt-10">
            <InteractiveStatisticsVisual
              stats={stats}
              labels={{
                donors: t.stats.donors,
                activeRequests: t.stats.activeRequests,
                verifiedPartners: t.stats.verifiedPartners,
                connections: t.stats.connections,
              }}
            />
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <ParallaxLayer distance={18} className="lg:col-span-6">
              <Suspense
                fallback={
                  <div className="ll-dot-grid flex h-[340px] items-center justify-center rounded-2xl border border-white/12 bg-[#0B090A] text-sm text-[#B1A7A6]">
                    Loading community network topology...
                  </div>
                }
              >
                <DonorConnectionNetwork variant="community" heightClass="h-[340px]" />
              </Suspense>
            </ParallaxLayer>

            <ParallaxLayer distance={-16} className="lg:col-span-6">
              <div className="ll-surface flex h-full flex-col justify-between rounded-2xl p-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                    <div>
                      <h3 className="font-display text-xl font-bold text-white">
                        Verified Partner Blood Centres
                      </h3>
                      <p className="mt-1 text-xs text-[#B1A7A6]">
                        Administrator-verified hospitals &amp; licensed centres · Zero invented
                        stock
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/blood-banks')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#E5383B] hover:text-white"
                    >
                      <span>Bengaluru Map</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {verifiedPartners.length === 0 ? (
                    <div className="mt-5 rounded-xl border border-white/10 bg-[#0B090A] p-5">
                      <p className="font-display text-sm font-semibold text-white">
                        Partner Onboarding Open in Bengaluru
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#B1A7A6]">
                        No hospital or licensed blood centre has completed administrator verification
                        in this database instance yet. Authorised hospitals and blood banks in
                        Karnataka can apply via the Partner Portal.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard/hospital')}
                        className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#161A1D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[#E5383B]"
                      >
                        <span>Register a Hospital or Blood Centre</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {verifiedPartners.slice(0, 4).map((p) => (
                        <div
                          key={p.partnerId}
                          className="rounded-xl border border-white/10 bg-[#0B090A] p-4"
                        >
                          <p className="font-mono-num text-[10px] tracking-wider text-[#E5383B] uppercase">
                            {p.orgType} · Verified
                          </p>
                          <p className="mt-1 font-display text-sm font-semibold text-white">
                            {p.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[#B1A7A6]">
                            {p.locality}, {p.city} — {p.pincode}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-[#B1A7A6]">
                  <span>Questions on voluntary eligibility or privacy?</span>
                  <button
                    type="button"
                    onClick={() => navigate('/faq')}
                    className="inline-flex items-center gap-1 font-semibold text-white hover:text-[#E5383B]"
                  >
                    <span>Explore Safety FAQs</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </ParallaxLayer>
          </div>
        </div>
      </ScrollSection3D>

      {/* ===================================================================== */}
      {/* SECTION 6 — PLATFORM FEATURES (STAGGERED 3D DEPTH CARDS)              */}
      {/* ===================================================================== */}
      <ScrollSection3D className="relative border-b border-white/10 bg-[#0B090A] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono-num text-xs font-semibold tracking-[0.2em] text-[#E5383B] uppercase">
              06 · Platform Features
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Engineered for Trust, Speed &amp; Privacy
            </h2>
            <p className="mt-3 text-base text-[#D3D3D3]">
              Every layer of LifeLink is designed to protect voluntary donors while accelerating
              verified hospital coordination.
            </p>
          </div>

          <Staggered3DGrid className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PLATFORM_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <DepthCard key={feat.title} index={idx} className="p-6">
                  <div className="flex h-full flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-[#0B090A] text-[#E5383B]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="font-mono-num text-[11px] tracking-wider text-[#B1A7A6] uppercase">
                          {feat.tag}
                        </span>
                      </div>
                      <h3 className="mt-5 font-display text-lg font-semibold text-white">
                        {feat.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#B1A7A6]">{feat.desc}</p>
                    </div>
                  </div>
                </DepthCard>
              );
            })}
          </Staggered3DGrid>
        </div>
      </ScrollSection3D>

      {/* ===================================================================== */}
      {/* SECTION 7 — FINAL CALL TO ACTION                                      */}
      {/* ===================================================================== */}
      <ScrollSection3D className="relative overflow-hidden bg-[#0B090A] py-28">
        <Suspense fallback={null}>
          <BloodCellParticleField density="medium" />
        </Suspense>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(102,7,8,0.3) 0%, rgba(11,9,10,0.88) 68%)',
          }}
        />

        <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <ParallaxLayer distance={22}>
            <p className="font-mono-num text-xs font-semibold tracking-[0.22em] text-[#E5383B] uppercase">
              07 · Join LifeLink Bengaluru
            </p>
            <h2 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Be Part of Someone&apos;s Lifeline.
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#D3D3D3] sm:text-lg">
              Every voluntary donor profile strengthens Bengaluru&apos;s verified response network.
              Register in minutes with complete control over your availability and privacy.
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/register-donor')}
                className="ll-btn-primary inline-flex min-h-[52px] items-center gap-2.5 rounded-xl px-8 py-3.5 text-sm font-semibold text-white"
              >
                <span>Become a Donor</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/request-blood')}
                className="ll-btn-secondary inline-flex min-h-[52px] items-center gap-2.5 rounded-xl px-8 py-3.5 text-sm font-semibold text-white"
              >
                <span>Request Blood</span>
                <ArrowRight className="h-4 w-4 text-[#E5383B]" />
              </button>
            </div>
          </ParallaxLayer>
        </div>
      </ScrollSection3D>
    </div>
  );
}
