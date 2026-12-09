import React, { Suspense, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { DepthCard } from '../components/scroll/DepthCard';
import {
  Bell,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, fcmStatus, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import type { AppNotification, DonorMatch, DonorResponseStatus } from '../types/lifelink';
import type { AppRoute } from '../components/layout/Navbar';

const BloodCell3D = React.lazy(() =>
  import('../components/three/BloodCell3D').then((m) => ({ default: m.BloodCell3D }))
);

export function DonorDashboardPage({ navigate }: { navigate: (to: AppRoute) => void }) {
  const { user, authReady, donorProfile, userAccount, refreshProfile, loginWithGoogle } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [matches, setMatches] = useState<DonorMatch[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [savingToggle, setSavingToggle] = useState(false);
  const [shareConsentMap, setShareConsentMap] = useState<Record<string, boolean>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [donationCountInput, setDonationCountInput] = useState<number>(donorProfile?.donationCount ?? 0);
  const [lastDonatedInput, setLastDonatedInput] = useState<string>(donorProfile?.lastDonatedDate ?? '');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setDonationCountInput(donorProfile?.donationCount ?? 0);
    setLastDonatedInput(donorProfile?.lastDonatedDate ?? '');
  }, [donorProfile]);

  useEffect(() => {
    if (!authReady || !user?.uid) {
      setLoadingMatches(false);
      return;
    }

    const matchQuery = query(
      collection(db, 'donor_matches'),
      where('donorUid', '==', user.uid),
      limit(30)
    );
    const unsubMatches = onSnapshot(
      matchQuery,
      (snap) => {
        setMatches(snap.docs.map((d) => d.data() as DonorMatch));
        setLoadingMatches(false);
      },
      (err) => {
        setLoadingMatches(false);
        handleFirestoreError(err, OperationType.LIST, 'donor_matches');
      }
    );

    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      limit(30)
    );
    const unsubNotifs = onSnapshot(
      notifQuery,
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as AppNotification));
      },
      (err) => {
        console.warn('Notification read warning:', err.message);
      }
    );

    return () => {
      unsubMatches();
      unsubNotifs();
    };
  }, [authReady, user?.uid]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="ll-surface-elevated rounded-2xl p-10">
          <UserCheck className="mx-auto h-10 w-10 text-[#E5383B]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-white">Donor Dashboard</h1>
          <p className="mt-2 text-sm text-[#B1A7A6]">
            Sign in to manage your voluntary availability, verified alerts, and privacy controls.
          </p>
          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="ll-btn-primary mt-6 min-h-[46px] rounded-xl px-7 py-2.5 text-sm font-semibold text-white"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  if (!donorProfile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="ll-surface-elevated rounded-2xl p-10">
          <UserCheck className="mx-auto h-10 w-10 text-[#E5383B]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-white">
            Join the Voluntary Donor Network
          </h1>
          <p className="mt-2 text-sm text-[#B1A7A6]">
            Complete your adult donor registration to receive verified nearby requests in Bengaluru.
          </p>
          <button
            type="button"
            onClick={() => navigate('/register-donor')}
            className="ll-btn-primary mt-6 min-h-[46px] rounded-xl px-7 py-2.5 text-sm font-semibold text-white"
          >
            Register as a Donor
          </button>
        </div>
      </div>
    );
  }

  const toggleAvailability = async () => {
    setSavingToggle(true);
    setFeedback('');
    try {
      const nextVal = !donorProfile.available;
      const batch = writeBatch(db);
      batch.update(doc(db, 'donor_profiles', user.uid), {
        available: nextVal,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'donor_availability', user.uid), {
        available: nextVal,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await refreshProfile();
      setFeedback(
        nextVal ? 'You are now marked Available for verified alerts.' : 'Emergency alerts paused.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `donor_profiles/${user.uid}`);
    } finally {
      setSavingToggle(false);
    }
  };

  const toggleNotificationPref = async (
    field: 'notifyInApp' | 'notifyPush' | 'notifyEmergencyOnly'
  ) => {
    setSavingToggle(true);
    try {
      const nextVal = !donorProfile[field];
      const batch = writeBatch(db);
      batch.update(doc(db, 'donor_profiles', user.uid), {
        [field]: nextVal,
        updatedAt: serverTimestamp(),
      });
      if (field === 'notifyInApp' || field === 'notifyPush') {
        batch.update(doc(db, 'donor_availability', user.uid), {
          [field]: nextVal,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await refreshProfile();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `donor_profiles/${user.uid}`);
    } finally {
      setSavingToggle(false);
    }
  };

  const respondToMatch = async (match: DonorMatch, nextStatus: DonorResponseStatus) => {
    setFeedback('');
    const shareContact = Boolean(shareConsentMap[match.matchId]);
    const note = (noteMap[match.matchId] || '').slice(0, 300);

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'donor_matches', match.matchId), {
        responseStatus: nextStatus,
        donorNote: note,
        donorShareContactConsent:
          nextStatus === 'Interested' || nextStatus === 'Contact Requested' ? shareContact : false,
        donorContactMobile:
          (nextStatus === 'Interested' || nextStatus === 'Contact Requested') && shareContact
            ? donorProfile.mobile
            : '',
        updatedAt: serverTimestamp(),
      });

      if (shareContact && (nextStatus === 'Interested' || nextStatus === 'Contact Requested')) {
        const consentId = `con_${user.uid}_${match.matchId}`;
        batch.set(doc(db, 'consents', consentId), {
          consentId,
          uid: user.uid,
          consentType: 'contact_sharing',
          granted: true,
          version: 'v1.0',
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setFeedback(`Response updated to "${nextStatus}" for request ${match.requestId}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `donor_matches/${match.matchId}`);
    }
  };

  const saveVoluntaryDonationLog = async () => {
    setFeedback('');
    try {
      await updateDoc(doc(db, 'donor_profiles', user.uid), {
        donationCount: Math.max(0, Math.min(200, Number(donationCountInput) || 0)),
        lastDonatedDate: lastDonatedInput.slice(0, 20),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      setFeedback('Voluntary donation history saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `donor_profiles/${user.uid}`);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  };

  const requestAccountDeletion = async () => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', user.uid), {
        deletionRequested: true,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'donor_availability', user.uid), {
        available: false,
        notifyInApp: false,
        notifyPush: false,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await refreshProfile();
      setFeedback(
        'Account deletion request recorded and all alerts immediately paused. An admin will finalize removal.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Architectural Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="font-mono-num text-xs font-semibold tracking-[0.18em] text-[#E5383B] uppercase">
            Voluntary Donor Console
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Donor Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#B1A7A6]">
            {donorProfile.fullName} · {donorProfile.locality}, {donorProfile.city} (
            <span className="font-mono-num">{donorProfile.pincode}</span>)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={savingToggle}
            onClick={() => void toggleAvailability()}
            className={`min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${
              donorProfile.available
                ? 'll-btn-primary text-white'
                : 'll-btn-secondary text-[#D3D3D3] hover:text-white'
            }`}
          >
            {donorProfile.available
              ? 'Availability: Active (Pause Alerts)'
              : 'Availability: Paused (Resume)'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/register-donor')}
            className="ll-btn-secondary min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-medium text-white"
          >
            Edit Profile
          </button>
        </div>
      </div>

      {feedback && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 flex items-center gap-2.5 rounded-xl border border-[#E5383B]/40 bg-[#161A1D] p-4 text-sm text-white"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5383B]" />
          <span>{feedback}</span>
        </motion.div>
      )}

      {/* Top Biomedical Specimen + Profile Metric Grid */}
      <div className="mt-7 grid gap-5 lg:grid-cols-12">
        <div className="ll-perspective-stage grid gap-4 sm:grid-cols-2 lg:col-span-8">
          <DepthCard index={0} maxTilt={4} className="ll-surface-elevated rounded-2xl p-5">
            <p className="font-mono-num text-[11px] tracking-wider text-[#B1A7A6] uppercase">
              Blood Group Profile
            </p>
            <p className="font-mono-num mt-2 text-4xl font-bold text-[#E5383B]">
              {donorProfile.bloodGroup}
            </p>
            <p className="mt-2 text-xs text-[#D3D3D3]">
              {donorProfile.bloodGroupVerified
                ? `Partner Verified (${donorProfile.verifiedByPartnerName || 'Authorised Centre'})`
                : 'Self-Reported · Verified during blood-centre visit'}
            </p>
          </DepthCard>

          <DepthCard index={1} maxTilt={4} className="ll-surface-elevated rounded-2xl p-5">
            <p className="font-mono-num text-[11px] tracking-wider text-[#B1A7A6] uppercase">
              Coarse Locality Privacy
            </p>
            <p className="mt-2 flex items-center gap-2 font-display text-xl font-semibold text-white">
              <MapPin className="h-4 w-4 text-[#E5383B]" />
              {donorProfile.locality}
            </p>
            <p className="font-mono-num mt-2 text-xs text-[#B1A7A6]">
              PIN {donorProfile.pincode} · Geohash {donorProfile.geohash}
            </p>
          </DepthCard>

          <DepthCard index={2} maxTilt={4} className="ll-surface rounded-2xl p-5">
            <p className="font-mono-num text-[11px] tracking-wider text-[#B1A7A6] uppercase">
              Matched Requests
            </p>
            <p className="font-mono-num mt-2 text-3xl font-bold text-white">{matches.length}</p>
            <p className="mt-1.5 text-xs text-[#B1A7A6]">Verified nearby alerts dispatched to you</p>
          </DepthCard>

          <DepthCard index={3} maxTilt={4} className="ll-surface rounded-2xl p-5">
            <p className="font-mono-num text-[11px] tracking-wider text-[#B1A7A6] uppercase">
              Notification Channel
            </p>
            <p className="mt-2 font-display text-lg font-semibold text-white">
              {fcmStatus.vapidConfigured ? 'FCM Push Ready' : 'In-App Active · FCM Key Pending'}
            </p>
            <p className="mt-1.5 text-xs text-[#B1A7A6]">Zero patient PII sent on lock screen</p>
          </DepthCard>
        </div>

        {/* Live 3D Specimen of Donor's Own Blood Group */}
        <div className="ll-surface-elevated rounded-2xl p-4 lg:col-span-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono-num text-[11px] font-semibold tracking-wider text-[#E5383B] uppercase">
              3D Specimen · {donorProfile.bloodGroup}
            </span>
            <span className="font-mono-num text-[11px] text-[#B1A7A6]">Interactive</span>
          </div>
          <Suspense
            fallback={
              <div className="ll-dot-grid flex h-52 items-center justify-center rounded-xl border border-white/10 bg-[#0B090A] text-xs text-[#B1A7A6]">
                Loading 3D specimen...
              </div>
            }
          >
            <BloodCell3D
              bloodGroup={donorProfile.bloodGroup}
              heightClass="h-52"
              interactive
              caption={
                donorProfile.available
                  ? 'Active in Bengaluru approximate wave matching'
                  : 'Alerts currently paused by your preference'
              }
            />
          </Suspense>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Incoming Verified Blood Requests */}
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-white">
              Verified Nearby Requests Matched to You
            </h2>
            <span className="font-mono-num text-xs text-[#B1A7A6]">
              Strict row-level isolation · Other donors never visible
            </span>
          </div>

          {loadingMatches ? (
            <div className="space-y-3" aria-label="Loading matched blood requests">
              {[0, 1].map((i) => (
                <div key={i} className="ll-surface animate-pulse rounded-2xl p-6">
                  <div className="h-3 w-36 rounded bg-white/10" />
                  <div className="mt-3 h-5 w-60 rounded bg-white/15" />
                  <div className="mt-2 h-3.5 w-3/4 rounded bg-white/8" />
                </div>
              ))}
            </div>
          ) : matches.length === 0 ? (
            <div className="ll-surface rounded-2xl p-8">
              <p className="font-display text-base font-semibold text-white">
                No active requests matched yet
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#B1A7A6]">
                When an administrator or verified hospital activates a blood request matching your
                blood group within an expanding radius wave (5 km → 10 km → 25 km), it will appear
                here immediately.
              </p>
            </div>
          ) : (
            matches.map((m) => (
              <motion.div
                key={m.matchId}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
                className="ll-surface-elevated rounded-2xl p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="font-mono-num text-xs text-[#B1A7A6]">
                      <span className="text-[#E5383B]">{m.requestId}</span>
                      <span className="mx-1.5">·</span>
                      <span>Wave {m.waveKm} km</span>
                      <span className="mx-1.5">·</span>
                      <span>~{m.approxDistanceKm} km away</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-xl font-bold text-white">
                      {m.bloodGroup} · {m.component} ({m.unitsRequested}{' '}
                      {m.unitsRequested === 1 ? 'unit' : 'units'})
                    </h3>
                    <p className="mt-1 text-sm text-[#D3D3D3]">
                      {m.hospitalName} — {m.hospitalLocation}, {m.city} ({m.pincode})
                    </p>
                    <p className="font-mono-num mt-1 text-xs text-[#B1A7A6]">
                      Authorised Centre Contact: {m.hospitalContact} · {m.urgency}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0B090A] px-3.5 py-2 text-right">
                    <p className="font-mono-num text-[10px] tracking-wider text-[#B1A7A6] uppercase">
                      Your Response
                    </p>
                    <p className="font-display text-sm font-semibold text-white">
                      {m.responseStatus}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-[#B1A7A6]">
                  Final eligibility, haemoglobin screening, and cross-matching will be assessed by
                  the authorised blood centre.
                </p>

                <div className="mt-4 space-y-3">
                  <input
                    type="text"
                    maxLength={250}
                    placeholder="Optional coordination note (e.g., can reach by 5 PM)"
                    value={noteMap[m.matchId] ?? m.donorNote ?? ''}
                    onChange={(e) =>
                      setNoteMap((prev) => ({ ...prev, [m.matchId]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-xs text-white focus:border-[#E5383B] focus:outline-none"
                  />

                  <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#D3D3D3]">
                    <input
                      type="checkbox"
                      checked={shareConsentMap[m.matchId] ?? m.donorShareContactConsent ?? false}
                      onChange={(e) =>
                        setShareConsentMap((prev) => ({ ...prev, [m.matchId]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#BA181B]"
                    />
                    <span>
                      Explicitly consent to share my mobile number ({donorProfile.mobile}) with the
                      requester and authorised blood centre for this request only.
                    </span>
                  </label>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void respondToMatch(m, 'Interested')}
                      className="ll-btn-primary min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
                    >
                      Mark Interested
                    </button>
                    <button
                      type="button"
                      onClick={() => void respondToMatch(m, 'Contact Requested')}
                      className="min-h-[40px] rounded-xl border border-[#E5383B]/50 bg-[#660708]/55 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#660708]"
                    >
                      Request Coordination Call
                    </button>
                    <button
                      type="button"
                      onClick={() => void respondToMatch(m, 'Not Available')}
                      className="min-h-[40px] rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2 text-xs text-[#D3D3D3] transition-colors hover:border-white/30 hover:text-white"
                    >
                      Not Available
                    </button>
                    <button
                      type="button"
                      onClick={() => void respondToMatch(m, 'Withdrawn')}
                      className="min-h-[40px] rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2 text-xs text-[#B1A7A6] transition-colors hover:text-white"
                    >
                      Withdraw Interest
                    </button>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Right Sidebar: Preferences, Alerts, Voluntary Log & Privacy */}
        <div className="space-y-6 lg:col-span-4">
          <div className="ll-surface rounded-2xl p-5">
            <h3 className="font-display text-base font-semibold text-white">
              Notification Preferences
            </h3>
            <div className="mt-3 space-y-2.5">
              {(
                [
                  ['notifyInApp', 'In-App Request Alerts'],
                  ['notifyPush', 'FCM Push Notifications'],
                  ['notifyEmergencyOnly', 'Verified Emergencies Only'],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B090A] px-3.5 py-2.5 text-xs text-[#D3D3D3]"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(donorProfile[field])}
                    disabled={savingToggle}
                    onChange={() => void toggleNotificationPref(field)}
                    className="h-4 w-4 accent-[#BA181B]"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="ll-surface rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                <Bell className="h-4 w-4 text-[#E5383B]" />
                Recent Alerts ({notifications.length})
              </h3>
            </div>
            {notifications.length === 0 ? (
              <p className="mt-3 text-xs text-[#B1A7A6]">No notifications received yet.</p>
            ) : (
              <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                {notifications.map((n) => (
                  <motion.div
                    key={n.notificationId}
                    initial={prefersReducedMotion ? false : { opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
                    className={`rounded-xl border p-3 text-xs ${
                      n.read
                        ? 'border-white/10 bg-[#0B090A] text-[#B1A7A6]'
                        : 'border-[#E5383B]/45 bg-[#660708]/25 text-white'
                    }`}
                  >
                    <p className="font-semibold">{n.title}</p>
                    <p className="mt-1 whitespace-pre-line leading-relaxed">{n.body}</p>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.notificationId)}
                        className="mt-2 font-medium text-[#E5383B] underline underline-offset-2"
                      >
                        Mark as read
                      </button>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          <div className="ll-surface rounded-2xl p-5">
            <h3 className="font-display text-base font-semibold text-white">
              Voluntary Donation Log
            </h3>
            <p className="mt-1 text-xs text-[#B1A7A6]">
              Self-tracked for your personal reference only.
            </p>
            <div className="mt-3 space-y-3">
              <div>
                <label className="block text-xs text-[#D3D3D3]" htmlFor="log-count">
                  Total Voluntary Donations
                </label>
                <input
                  id="log-count"
                  type="number"
                  min={0}
                  max={200}
                  value={donationCountInput}
                  onChange={(e) => setDonationCountInput(Number(e.target.value) || 0)}
                  className="font-mono-num mt-1 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#D3D3D3]" htmlFor="log-last">
                  Last Donation Date (Optional)
                </label>
                <input
                  id="log-last"
                  type="date"
                  value={lastDonatedInput}
                  onChange={(e) => setLastDonatedInput(e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3 py-2 text-sm text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => void saveVoluntaryDonationLog()}
                className="ll-btn-secondary min-h-[40px] w-full rounded-xl text-xs font-semibold text-white"
              >
                Save Donation Log
              </button>
            </div>
          </div>

          <div className="ll-surface rounded-2xl p-5">
            <div className="flex items-center gap-2 text-white">
              <ShieldCheck className="h-4 w-4 text-[#E5383B]" />
              <h3 className="font-display text-base font-semibold">Privacy &amp; Account Controls</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#B1A7A6]">
              Your profile is isolated by Firestore security rules. Requesting account deletion
              immediately halts all matching alerts and flags your records for administrative
              removal.
            </p>
            {userAccount?.deletionRequested ? (
              <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[#E5383B]">
                <ShieldAlert className="h-4 w-4" />
                Account deletion request is pending admin completion.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void requestAccountDeletion()}
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E5383B]/45 bg-[#0B090A] px-3.5 py-2 text-xs font-semibold text-[#E5383B] transition-colors hover:bg-[#660708]/40 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Request Account Deletion
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
