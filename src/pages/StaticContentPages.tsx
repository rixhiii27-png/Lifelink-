import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { sanitizeText } from '../utils/geoAndValidation';
import type { AbuseReport } from '../types/lifelink';
import type { AppRoute } from '../components/layout/Navbar';

export function HowItWorksPage({ navigate }: { navigate: (to: AppRoute) => void }) {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">{t.steps.heading}</h1>
      <p className="mt-3 max-w-2xl text-base text-[#D3D3D3]">{t.steps.subheading}</p>

      <div className="mt-10 space-y-5">
        {t.steps.items.map((step) => (
          <div key={step.num} className="rounded-xl border border-white/12 bg-[#161A1D] p-6">
            <div className="flex items-baseline gap-3">
              <span className="font-mono-num text-base font-bold text-[#E5383B]">{step.num}.</span>
              <h2 className="font-display text-xl font-semibold text-white">{step.title}</h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#D3D3D3]">{step.desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-xl border border-white/12 bg-[#161A1D] p-6">
        <h2 className="font-display text-xl font-bold text-white">Geographical Wave Matching Strategy</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#D3D3D3]">
          Once an administrator or verified partner confirms a request, LifeLink&apos;s backend matching engine notifies
          opted-in potential donors in configurable expanding waves:
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {[
            { wave: 'Wave 1 · 5 km', detail: 'Immediate neighbourhood around the verified hospital or blood centre.' },
            { wave: 'Wave 2 · 10 km', detail: 'Expanded Bengaluru urban zone if additional responses are needed.' },
            { wave: 'Wave 3 · 25 km', detail: 'Metropolitan coverage for rare blood groups or urgent platelet needs.' },
          ].map((w) => (
            <div key={w.wave} className="rounded-lg border border-white/10 bg-[#0B090A] p-4">
              <p className="font-mono-num text-sm font-bold text-[#E5383B]">{w.wave}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#B1A7A6]">{w.detail}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-[#B1A7A6]">
          These search radii are configurable operational waves and never guarantee donor availability. Alerts cease
          immediately when a request is cancelled, fulfilled, or expired.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigate('/register-donor')}
          className="min-h-[44px] rounded-lg bg-[#BA181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B]"
        >
          Become a Voluntary Donor
        </button>
        <button
          type="button"
          onClick={() => navigate('/request-blood')}
          className="min-h-[44px] rounded-lg border border-white/20 bg-[#161A1D] px-5 py-2.5 text-sm font-semibold text-white hover:border-[#E5383B]"
        >
          Submit Blood Request
        </button>
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  {
    category: 'Medical Safety',
    q: 'Does LifeLink decide whether I am eligible to donate blood?',
    a: 'No. LifeLink never makes medical eligibility decisions or declares blood compatibility. Authorised blood-centre clinicians perform haemoglobin checks, donor screening, and laboratory cross-matching before every donation.',
  },
  {
    category: 'Medical Safety',
    q: 'Why is my blood group shown as "Self-Reported (Unverified)"?',
    a: 'Self-reported blood groups can occasionally be misremembered. Marking them unverified protects patients until a verified partner blood centre confirms your group via laboratory typing.',
  },
  {
    category: 'Privacy & Security',
    q: 'Is my phone number or home location visible to the public?',
    a: 'Never. Donor profiles are isolated in Firestore so only you and authorised administrators can read them. Your coordinates are coarsened to ~1.5 km before storage, and your phone number is shared with a requester only if you explicitly tick consent on a specific verified request.',
  },
  {
    category: 'Requests',
    q: 'Why does a blood request require verification before alerting donors?',
    a: 'Verification prevents hoaxes, spam, duplicate alerts, and donor fatigue. Only requests confirmed by a LifeLink administrator or verified hospital partner enter the backend matching waves.',
  },
  {
    category: 'Requests',
    q: 'Should I wait for LifeLink in a life-threatening emergency?',
    a: 'No. Always contact the hospital blood bank, licensed blood centres, and national emergency helplines (112 / 108) immediately. Use LifeLink alongside hospital coordination.',
  },
  {
    category: 'Account Controls',
    q: 'How do I pause notifications or delete my donor account?',
    a: 'Open your Donor Dashboard to pause availability with one click, adjust notification channels, or submit an account deletion request that immediately halts all alerts.',
  },
];

export function FaqPage() {
  const [search, setSearch] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const visible = FAQ_ITEMS.filter(
    (item) =>
      !search.trim() ||
      item.q.toLowerCase().includes(search.toLowerCase()) ||
      item.a.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">Frequently Asked Questions</h1>
      <p className="mt-2 text-sm text-[#B1A7A6]">
        Clear, medically responsible answers about voluntary donation, verification, and privacy on LifeLink.
      </p>

      <input
        type="text"
        placeholder="Filter questions (e.g. privacy, eligibility, alerts)..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mt-6 w-full rounded-lg border border-white/15 bg-[#161A1D] px-4 py-3 text-sm text-white focus:border-[#E5383B] focus:outline-none"
      />

      <div className="mt-6 space-y-3">
        {visible.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="rounded-xl border border-white/12 bg-[#161A1D]">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <div>
                  <span className="text-xs text-[#E5383B]">{item.category}</span>
                  <p className="mt-0.5 font-display text-base font-semibold text-white">{item.q}</p>
                </div>
                {isOpen ? (
                  <ChevronUp className="h-5 w-5 shrink-0 text-[#B1A7A6]" />
                ) : (
                  <ChevronDown className="h-5 w-5 shrink-0 text-[#B1A7A6]" />
                )}
              </button>
              {isOpen && (
                <div className="border-t border-white/10 px-5 py-4 text-sm leading-relaxed text-[#D3D3D3]">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AboutUsPage() {
  const { user, loginWithGoogle } = useAuth();
  const [category, setCategory] = useState<AbuseReport['category']>('Feedback');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [targetRef, setTargetRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    try {
      const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'reports', reportId), {
        reportId,
        reporterUid: user.uid,
        category,
        subject: sanitizeText(subject, 120),
        description: sanitizeText(description, 1000),
        targetRef: sanitizeText(targetRef, 128),
        status: 'Open',
        createdAt: serverTimestamp(),
      });
      setSubmitted(true);
      setSubject('');
      setDescription('');
      setTargetRef('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reports');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">About LifeLink</h1>
      <p className="mt-3 text-base leading-relaxed text-[#D3D3D3]">
        <strong>Every connection can make a difference.</strong> LifeLink is a voluntary blood donor coordination
        network built initially for Bengaluru, Karnataka, with scalable architecture designed to serve communities across
        India.
      </p>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <div className="rounded-xl border border-white/12 bg-[#161A1D] p-5">
          <h2 className="font-display text-lg font-semibold text-white">Voluntary &amp; Non-Remunerated</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#B1A7A6]">
            Aligned with national blood transfusion guidelines, LifeLink strictly prohibits commercial solicitation or
            paid donation requests.
          </p>
        </div>
        <div className="rounded-xl border border-white/12 bg-[#161A1D] p-5">
          <h2 className="font-display text-lg font-semibold text-white">Voluntary Donation Camps</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#B1A7A6]">
            Colleges, resident welfare associations, and workplaces in Bengaluru can coordinate authorised blood-centre
            drives using the camp inquiry form below.
          </p>
        </div>
        <div className="rounded-xl border border-white/12 bg-[#161A1D] p-5">
          <h2 className="font-display text-lg font-semibold text-white">Emergency Helplines (India)</h2>
          <ul className="font-mono-num mt-2 space-y-1 text-sm text-[#D3D3D3]">
            <li>National Emergency: 112</li>
            <li>Ambulance (Karnataka): 108</li>
            <li>Health Helpline: 104</li>
          </ul>
        </div>
      </div>

      {/* Contact, Feedback & Abuse Reporting Form */}
      <div className="mt-12 rounded-xl border border-white/12 bg-[#161A1D] p-6 sm:p-8">
        <div className="flex items-center gap-2 text-white">
          <ShieldAlert className="h-5 w-5 text-[#E5383B]" />
          <h2 className="font-display text-2xl font-bold">Contact, Donation Camps &amp; Abuse Reporting</h2>
        </div>
        <p className="mt-2 text-sm text-[#B1A7A6]">
          Report suspicious blood requests, commercial solicitation, privacy issues, or inquire about hosting a Bengaluru
          blood donation camp.
        </p>

        {!user ? (
          <div className="mt-5">
            <button
              type="button"
              onClick={() => void loginWithGoogle()}
              className="min-h-[44px] rounded-lg bg-[#BA181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B]"
            >
              Sign in to Submit Report or Inquiry
            </button>
          </div>
        ) : submitted ? (
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-white/15 bg-[#0B090A] p-4 text-sm text-white">
            <CheckCircle2 className="h-5 w-5 text-[#E5383B]" />
            <span>Your submission has been logged for LifeLink administrator review.</span>
          </div>
        ) : (
          <form onSubmit={handleReportSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[#D3D3D3]" htmlFor="rep-cat">
                  Category
                </label>
                <select
                  id="rep-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AbuseReport['category'])}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white"
                >
                  <option value="Abuse / Suspicious Request">Abuse / Suspicious Request</option>
                  <option value="Privacy Concern">Privacy Concern</option>
                  <option value="Donation Camp Inquiry">Donation Camp Inquiry</option>
                  <option value="Feedback">Feedback</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#D3D3D3]" htmlFor="rep-ref">
                  Related Request ID (Optional)
                </label>
                <input
                  id="rep-ref"
                  type="text"
                  maxLength={128}
                  placeholder="e.g. LL-..."
                  value={targetRef}
                  onChange={(e) => setTargetRef(e.target.value)}
                  className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#D3D3D3]" htmlFor="rep-sub">
                Subject *
              </label>
              <input
                id="rep-sub"
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#D3D3D3]" htmlFor="rep-desc">
                Details *
              </label>
              <textarea
                id="rep-desc"
                rows={4}
                required
                minLength={10}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-[#BA181B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B] disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Report / Feedback'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">Privacy Policy</h1>
      <p className="mt-2 text-xs text-[#B1A7A6]">Effective 2026 · LifeLink Voluntary Donor Network</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#D3D3D3]">
        <section>
          <h2 className="font-display text-lg font-semibold text-white">1. Data Minimization</h2>
          <p className="mt-2">
            LifeLink collects only the minimum fields required to coordinate voluntary blood donations: full name, Indian
            mobile number, optional email, adult age verification (date of birth), self-reported blood group, and
            approximate locality/PIN code. We never request or store government identity documents (such as Aadhaar/PAN)
            or clinical medical histories.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-white">2. Approximate Location Privacy</h2>
          <p className="mt-2">
            Exact donor home coordinates are never persisted or plotted on any map. Coordinates provided with explicit
            consent are coarsened to a ~1.5 km grid before database storage to enable wave-based geographical alerts
            while protecting personal safety.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-white">3. PII Isolation &amp; Access Controls</h2>
          <p className="mt-2">
            Donor personal records are protected by strict Cloud Firestore security rules allowing read/write access
            exclusively to the donor account owner and verified administrators. Other donors and requesters can never
            browse or export the donor database. Lock-screen notifications omit sensitive patient information and donor
            contact details.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-white">4. Consent, Opt-Out &amp; Account Deletion</h2>
          <p className="mt-2">
            All consents are logged in an immutable audit collection. Donors can pause availability, modify notification
            channels, withdraw interest from any request, or submit an account deletion request at any time from the
            Donor Dashboard.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">Terms and Conditions</h1>
      <p className="mt-2 text-xs text-[#B1A7A6]">Effective 2026 · LifeLink Voluntary Donor Network</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#D3D3D3]">
        <section>
          <h2 className="font-display text-lg font-semibold text-white">1. Non-Medical Coordination Platform</h2>
          <p className="mt-2">
            LifeLink facilitates communication between voluntary blood donors, verified emergency blood requests, and
            authorised blood centres. LifeLink is not a medical provider, blood bank, or emergency ambulance service,
            and does not guarantee donor availability or blood supply.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-white">2. Mandatory Clinical Screening</h2>
          <p className="mt-2">
            Matching results identify potential voluntary donors only. Final donor eligibility, infectious disease
            screening, blood component selection, and serological cross-matching must always be performed by qualified
            professionals at a licensed blood centre.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-white">3. Voluntary Non-Remunerated Donation</h2>
          <p className="mt-2">
            Donors must be adults aged 18 or older participating voluntarily without financial compensation. Any attempt
            to solicit money, submit fraudulent blood requests, harass donors, or impersonate a hospital will result in
            immediate account suspension and administrative logging.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-white">4. Emergency Responsibility</h2>
          <p className="mt-2">
            Requesters must contact treating hospitals, licensed blood centres, and local emergency services (112 / 108)
            immediately rather than relying exclusively on digital platforms.
          </p>
        </section>
      </div>
    </div>
  );
}
