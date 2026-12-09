import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Building2,
  CheckCircle2,
  Radio,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import type {
  AbuseReport,
  AdminLog,
  BloodGroup,
  BloodRequest,
  DonorAvailabilityIndex,
  DonorMatch,
  DonorProfile,
  PartnerOrganisation,
  RequestStatus,
  UserAccount,
} from '../types/lifelink';
import { InteractiveStatisticsVisual } from '../components/ui/InteractiveStatisticsVisual';

type AdminTab = 'requests' | 'partners' | 'users' | 'reports' | 'logs';

export function AdminDashboardPage() {
  const { user, isAdmin, authReady, getIdToken, loginWithGoogle } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [tab, setTab] = useState<AdminTab>('requests');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [banner, setBanner] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [partners, setPartners] = useState<PartnerOrganisation[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [donors, setDonors] = useState<DonorProfile[]>([]);
  const [availabilityIndex, setAvailabilityIndex] = useState<DonorAvailabilityIndex[]>([]);
  const [matches, setMatches] = useState<DonorMatch[]>([]);
  const [reports, setReports] = useState<AbuseReport[]>([]);
  const [logs, setLogs] = useState<AdminLog[]>([]);

  const loadAdminData = async () => {
    if (!isAdmin || !user) return;
    setLoading(true);
    try {
      const [reqSnap, partSnap, userSnap, donorSnap, availSnap, matchSnap, repSnap, logSnap] =
        await Promise.all([
          getDocs(collection(db, 'blood_requests')),
          getDocs(collection(db, 'partners')),
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'donor_profiles')),
          getDocs(collection(db, 'donor_availability')),
          getDocs(collection(db, 'donor_matches')),
          getDocs(collection(db, 'reports')),
          getDocs(collection(db, 'admin_logs')),
        ]);

      setRequests(reqSnap.docs.map((d) => d.data() as BloodRequest));
      setPartners(partSnap.docs.map((d) => d.data() as PartnerOrganisation));
      setUsers(userSnap.docs.map((d) => d.data() as UserAccount));
      setDonors(donorSnap.docs.map((d) => d.data() as DonorProfile));
      setAvailabilityIndex(availSnap.docs.map((d) => d.data() as DonorAvailabilityIndex));
      setMatches(matchSnap.docs.map((d) => d.data() as DonorMatch));
      setReports(repSnap.docs.map((d) => d.data() as AbuseReport));
      setLogs(logSnap.docs.map((d) => d.data() as AdminLog));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin && user) {
      void loadAdminData();
    } else if (authReady) {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAdmin, user?.uid]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="ll-surface-elevated rounded-2xl p-10">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#E5383B]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-white">
            Administrator Verification Console
          </h1>
          <p className="mt-2 text-sm text-[#B1A7A6]">
            Sign in with an authorised administrator account.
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

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="ll-surface-elevated rounded-2xl p-10">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#E5383B]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-white">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-[#B1A7A6]">
            Your account ({user.email}) does not hold administrator privileges. Users cannot
            self-assign admin roles; privileges are governed strictly by Firestore security rules
            and server-managed records.
          </p>
        </div>
      </div>
    );
  }

  const writeAdminAudit = async (
    action: string,
    targetCollection: string,
    targetId: string,
    details: string
  ) => {
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await setDoc(doc(db, 'admin_logs', logId), {
      logId,
      adminUid: user.uid,
      adminEmail: user.email || '',
      action,
      targetCollection,
      targetId,
      details: details.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  };

  const syncPublicCounters = async (
    nextDonors = donors,
    nextRequests = requests,
    nextPartners = partners,
    nextMatches = matches
  ) => {
    const activeCount = nextRequests.filter((r) =>
      ['Verified', 'Active', 'Donors Responding', 'Coordination in Progress'].includes(r.status)
    ).length;
    const verifiedPartnerCount = nextPartners.filter(
      (p) => p.verificationStatus === 'Verified'
    ).length;
    const connectionsCount = nextMatches.filter((m) =>
      ['Interested', 'Contact Requested', 'Connected'].includes(m.responseStatus)
    ).length;

    await setDoc(doc(db, 'public_stats', 'platform'), {
      registeredDonors: nextDonors.length,
      activeRequests: activeCount,
      verifiedPartners: verifiedPartnerCount,
      successfulConnections: connectionsCount,
      updatedAt: serverTimestamp(),
    });
    setBanner('Public platform statistics synchronized directly from Firestore database counts.');
  };

  const updateRequestStatus = async (
    req: BloodRequest,
    nextStatus: RequestStatus,
    note: string
  ) => {
    setBusyId(req.requestId);
    setBanner('');
    try {
      const nextHistory = [
        ...(req.auditHistory || []).slice(-23),
        {
          at: new Date().toISOString(),
          by: user.email || user.uid,
          action: nextStatus,
          note,
        },
      ];
      await updateDoc(doc(db, 'blood_requests', req.requestId), {
        status: nextStatus,
        verifiedByUid: ['Verified', 'Active'].includes(nextStatus) ? user.uid : req.verifiedByUid,
        verifiedByOrg: ['Verified', 'Active'].includes(nextStatus)
          ? 'LifeLink Verification Desk'
          : req.verifiedByOrg,
        verificationNotes: note,
        auditHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });

      const notifId = `notif_${req.requestId}_${Date.now()}`;
      await setDoc(doc(db, 'notifications', notifId), {
        notificationId: notifId,
        recipientUid: req.requesterUid,
        type: nextStatus === 'Cancelled' ? 'request_cancelled' : 'status_update',
        title: `Request ${req.requestId} — ${nextStatus}`,
        body: `Your blood request (${req.patientBloodGroup}, ${req.hospitalName}) status is now ${nextStatus}. ${note}`,
        requestId: req.requestId,
        read: false,
        deliveryChannel: 'in_app',
        deliveryStatus: 'delivered',
        createdAt: serverTimestamp(),
      });

      await writeAdminAudit(
        `REQUEST_${nextStatus.toUpperCase()}`,
        'blood_requests',
        req.requestId,
        note
      );
      await loadAdminData();
      setBanner(`Request ${req.requestId} updated to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `blood_requests/${req.requestId}`);
    } finally {
      setBusyId('');
    }
  };

  const dispatchMatchingWave = async (req: BloodRequest, waveKm: 5 | 10 | 25 | 50) => {
    setBusyId(req.requestId);
    setBanner('');
    try {
      const token = await getIdToken();
      const existingDonorIdsForReq = matches
        .filter((m) => m.requestId === req.requestId)
        .map((m) => m.donorUid);

      const resp = await fetch('/api/matching/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          request: req,
          candidates: availabilityIndex,
          alreadyNotifiedDonorIds: existingDonorIdsForReq,
          waveKm,
        }),
      });

      const result = await resp.json();
      if (!resp.ok) {
        setBanner(result.error || 'Matching engine rejected this request.');
        setBusyId('');
        return;
      }

      const matchedList = result.matches as Array<{
        donorUid: string;
        approxDistanceKm: number;
        waveKm: number;
        deliveryChannel: 'in_app' | 'push_and_in_app';
        notificationTitle: string;
        notificationBody: string;
      }>;

      const batch = writeBatch(db);
      const nowMs = Date.now();

      for (const m of matchedList) {
        const matchId = `m_${req.requestId}_${m.donorUid.slice(0, 12)}`;
        batch.set(doc(db, 'donor_matches', matchId), {
          matchId,
          requestId: req.requestId,
          donorUid: m.donorUid,
          requesterUid: req.requesterUid,
          bloodGroup: req.patientBloodGroup,
          component: req.component,
          unitsRequested: req.unitsRequested,
          hospitalName: req.hospitalName,
          hospitalLocation: req.hospitalLocation,
          city: req.city,
          pincode: req.pincode,
          urgency: req.urgency,
          hospitalContact: req.hospitalContact,
          approxDistanceKm: m.approxDistanceKm,
          waveKm: m.waveKm,
          responseStatus: 'Pending',
          donorNote: '',
          donorShareContactConsent: false,
          donorContactMobile: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const notifId = `n_${req.requestId}_${m.donorUid.slice(0, 10)}_${waveKm}`;
        batch.set(doc(db, 'notifications', notifId), {
          notificationId: notifId,
          recipientUid: m.donorUid,
          type: 'new_request',
          title: m.notificationTitle,
          body: m.notificationBody,
          requestId: req.requestId,
          read: false,
          deliveryChannel: m.deliveryChannel,
          deliveryStatus:
            m.deliveryChannel === 'push_and_in_app' ? 'queued_fcm_pending' : 'delivered',
          createdAt: serverTimestamp(),
        });

        batch.update(doc(db, 'donor_availability', m.donorUid), {
          lastNotifiedAt: nowMs,
          updatedAt: serverTimestamp(),
        });
      }

      const nextHistory = [
        ...(req.auditHistory || []).slice(-23),
        {
          at: new Date().toISOString(),
          by: user.email || user.uid,
          action: `Wave ${waveKm} km Dispatched`,
          note: `Backend matching identified ${matchedList.length} potential voluntary donor(s) out of ${result.evaluatedCount} indexed.`,
        },
      ];

      batch.update(doc(db, 'blood_requests', req.requestId), {
        status: 'Active',
        currentWaveKm: Math.max(req.currentWaveKm || 0, waveKm),
        auditHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await writeAdminAudit(
        'DISPATCH_MATCHING_WAVE',
        'blood_requests',
        req.requestId,
        `Wave ${waveKm} km: notified ${matchedList.length} potential donor(s).`
      );
      await loadAdminData();
      setBanner(
        `Backend matching Wave (${waveKm} km) completed for ${req.requestId}: ${matchedList.length} potential voluntary donor(s) notified. ${result.medicalSafetyNotice}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `donor_matches/${req.requestId}`);
    } finally {
      setBusyId('');
    }
  };

  const updatePartnerVerification = async (
    partner: PartnerOrganisation,
    nextStatus: 'Verified' | 'Rejected' | 'Suspended'
  ) => {
    setBusyId(partner.partnerId);
    try {
      await updateDoc(doc(db, 'partners', partner.partnerId), {
        verificationStatus: nextStatus,
        verifiedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
      await writeAdminAudit('PARTNER_STATUS', 'partners', partner.partnerId, `Set to ${nextStatus}`);
      await loadAdminData();
      setBanner(`Partner "${partner.name}" marked ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `partners/${partner.partnerId}`);
    } finally {
      setBusyId('');
    }
  };

  const toggleUserSuspension = async (account: UserAccount) => {
    setBusyId(account.uid);
    try {
      const next = !account.suspended;
      await updateDoc(doc(db, 'users', account.uid), {
        suspended: next,
        updatedAt: serverTimestamp(),
      });
      await writeAdminAudit(
        next ? 'SUSPEND_USER' : 'RESTORE_USER',
        'users',
        account.uid,
        account.email
      );
      await loadAdminData();
      setBanner(`Account ${account.email} ${next ? 'suspended' : 'restored'}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${account.uid}`);
    } finally {
      setBusyId('');
    }
  };

  const verifyDonorBloodGroup = async (donor: DonorProfile) => {
    setBusyId(donor.uid);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'donor_profiles', donor.uid), {
        bloodGroupVerified: true,
        verifiedByPartnerName: 'LifeLink Partner Verification',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'donor_availability', donor.uid), {
        bloodGroupVerified: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await writeAdminAudit(
        'VERIFY_DONOR_BG',
        'donor_profiles',
        donor.uid,
        `Verified ${donor.bloodGroup}`
      );
      await loadAdminData();
      setBanner(`Blood group ${donor.bloodGroup} marked Partner-Verified for ${donor.fullName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `donor_profiles/${donor.uid}`);
    } finally {
      setBusyId('');
    }
  };

  const resolveReport = async (report: AbuseReport) => {
    setBusyId(report.reportId);
    try {
      await updateDoc(doc(db, 'reports', report.reportId), { status: 'Resolved' });
      await writeAdminAudit('RESOLVE_REPORT', 'reports', report.reportId, report.subject);
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${report.reportId}`);
    } finally {
      setBusyId('');
    }
  };

  // Authentic real-time Firestore analytics (zero fabricated metrics)
  const activeDonorsCount = donors.filter((d) => d.available).length;
  const awaitingVerificationCount = requests.filter((r) =>
    ['Submitted', 'Under Verification'].includes(r.status)
  ).length;
  const activeRequestsCount = requests.filter((r) =>
    ['Verified', 'Active', 'Donors Responding', 'Coordination in Progress'].includes(r.status)
  ).length;
  const resolvedRequestsCount = requests.filter((r) => r.status === 'Fulfilled').length;
  const closedRequestsCount = requests.filter((r) =>
    ['Cancelled', 'Expired'].includes(r.status)
  ).length;
  const verifiedPartnersCount = partners.filter((p) => p.verificationStatus === 'Verified').length;
  const connectionsCount = matches.filter((m) =>
    ['Interested', 'Contact Requested', 'Connected'].includes(m.responseStatus)
  ).length;

  const bloodGroupDistribution: Partial<Record<BloodGroup, number>> = {};
  donors.forEach((d) => {
    bloodGroupDistribution[d.bloodGroup] = (bloodGroupDistribution[d.bloodGroup] ?? 0) + 1;
  });

  const requestStatusDistribution = [
    { label: 'Awaiting Verification', count: awaitingVerificationCount },
    { label: 'Active / Coordinating', count: activeRequestsCount },
    { label: 'Fulfilled', count: resolvedRequestsCount },
    { label: 'Cancelled / Expired', count: closedRequestsCount },
  ];

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Executive Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="font-mono-num text-xs font-semibold tracking-[0.18em] text-[#E5383B] uppercase">
            Operations &amp; Verification Telemetry
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Admin Verification &amp; Operations Console
          </h1>
          <p className="mt-1 text-sm text-[#B1A7A6]">
            Authenticated Admin: <span className="font-mono-num text-[#D3D3D3]">{user.email}</span>{' '}
            · {activeDonorsCount} of {donors.length} donors currently active
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void syncPublicCounters()}
            className="ll-btn-secondary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            <Activity className="h-4 w-4 text-[#E5383B]" />
            Sync Homepage Stats
          </button>
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="ll-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh Data
          </button>
        </div>
      </div>

      <AnimatePresence>
        {banner && (
          <motion.div
            key="admin-banner"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#E5383B]/40 bg-[#161A1D] p-4 text-sm text-white"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#E5383B]" />
            <span>{banner}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real-Data Radial Gauges & Animated Distribution Charts */}
      <div className="mt-7">
        <InteractiveStatisticsVisual
          stats={{
            registeredDonors: donors.length,
            activeRequests: activeRequestsCount,
            verifiedPartners: verifiedPartnersCount,
            successfulConnections: connectionsCount,
          }}
          bloodGroupDistribution={bloodGroupDistribution}
          requestStatusDistribution={requestStatusDistribution}
        />
      </div>

      {/* Section Tabs */}
      <div className="mt-9 flex flex-wrap gap-2 border-b border-white/10 pb-3.5">
        {(
          [
            ['requests', `Blood Requests (${requests.length})`],
            ['partners', `Partners (${partners.length})`],
            ['users', `Users & Donors (${users.length})`],
            ['reports', `Reports (${reports.length})`],
            ['logs', `Audit Trail (${logs.length})`],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              tab === key
                ? 'll-btn-primary text-white'
                : 'border border-white/10 bg-[#161A1D] text-[#D3D3D3] hover:border-white/25 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-6 space-y-3" aria-label="Loading Firestore records">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="ll-surface animate-pulse rounded-2xl p-6"
            >
              <div className="h-3 w-40 rounded bg-white/10" />
              <div className="mt-3 h-5 w-72 rounded bg-white/15" />
              <div className="mt-2 h-3.5 w-2/3 rounded bg-white/8" />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
          {/* TAB 1: BLOOD REQUESTS & BACKEND WAVE MATCHING */}
          {tab === 'requests' && (
            <div className="space-y-4">
              {requests.length === 0 ? (
                <div className="ll-surface rounded-2xl p-8 text-sm text-[#B1A7A6]">
                  No blood requests submitted yet.
                </div>
              ) : (
                requests.map((req) => {
                  const isVerifiedOrActive = [
                    'Verified',
                    'Active',
                    'Donors Responding',
                    'Coordination in Progress',
                  ].includes(req.status);
                  const isTerminal = ['Fulfilled', 'Cancelled', 'Expired'].includes(req.status);
                  const notifiedCount = matches.filter((m) => m.requestId === req.requestId).length;

                  return (
                    <div key={req.requestId} className="ll-surface-elevated rounded-2xl p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                        <div>
                          <div className="font-mono-num text-xs text-[#B1A7A6]">
                            <span className="text-[#E5383B]">{req.requestId}</span>
                            <span className="mx-1.5">·</span>
                            <span>{req.urgency}</span>
                            <span className="mx-1.5">·</span>
                            <span>Notified: {notifiedCount}</span>
                          </div>
                          <h3 className="mt-1.5 font-display text-lg font-bold text-white">
                            {req.patientBloodGroup} · {req.component} ({req.unitsRequested} units)
                          </h3>
                          <p className="text-sm text-[#D3D3D3]">
                            {req.hospitalName} — {req.hospitalLocation}, {req.city} ({req.pincode})
                          </p>
                          <p className="font-mono-num mt-1 text-xs text-[#B1A7A6]">
                            Requester: {req.requesterName} (+91 {req.requesterMobile}) · Hospital
                            Desk: {req.hospitalContact}
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#0B090A] px-4 py-2.5 text-right">
                          <p className="font-mono-num text-[10px] tracking-wider text-[#B1A7A6] uppercase">
                            Status
                          </p>
                          <p className="font-display text-base font-bold text-white">{req.status}</p>
                          <p className="font-mono-num text-xs text-[#E5383B]">
                            Wave: {req.currentWaveKm} km
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                          {['Submitted', 'Under Verification'].includes(req.status) && (
                            <button
                              type="button"
                              disabled={busyId === req.requestId}
                              onClick={() =>
                                void updateRequestStatus(
                                  req,
                                  'Verified',
                                  'Hospital details verified by administrator.'
                                )
                              }
                              className="ll-btn-primary min-h-[38px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
                            >
                              Approve &amp; Verify Request
                            </button>
                          )}

                          {isVerifiedOrActive && (
                            <>
                              {([5, 10, 25, 50] as const).map((km) => (
                                <button
                                  key={km}
                                  type="button"
                                  disabled={busyId === req.requestId}
                                  onClick={() => void dispatchMatchingWave(req, km)}
                                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E5383B]/50 bg-[#660708]/55 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#660708]"
                                >
                                  <Radio className="h-3.5 w-3.5" />
                                  Match Wave {km} km
                                </button>
                              ))}
                            </>
                          )}
                        </div>

                        {!isTerminal && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyId === req.requestId}
                              onClick={() =>
                                void updateRequestStatus(
                                  req,
                                  'Fulfilled',
                                  'Marked fulfilled by administrator.'
                                )
                              }
                              className="min-h-[38px] rounded-xl border border-white/20 bg-[#0B090A] px-3.5 py-2 text-xs text-white transition-colors hover:border-white/40"
                            >
                              Mark Fulfilled
                            </button>
                            <button
                              type="button"
                              disabled={busyId === req.requestId}
                              onClick={() =>
                                void updateRequestStatus(
                                  req,
                                  'Expired',
                                  'Closed as expired by administrator.'
                                )
                              }
                              className="min-h-[38px] rounded-xl border border-white/20 bg-[#0B090A] px-3.5 py-2 text-xs text-[#B1A7A6] hover:text-white"
                            >
                              Expire
                            </button>
                            <button
                              type="button"
                              disabled={busyId === req.requestId}
                              onClick={() =>
                                void updateRequestStatus(
                                  req,
                                  'Cancelled',
                                  'Rejected/cancelled by administrator.'
                                )
                              }
                              className="min-h-[38px] rounded-xl border border-[#E5383B]/45 bg-[#0B090A] px-3.5 py-2 text-xs text-[#E5383B] hover:bg-[#660708]/40 hover:text-white"
                            >
                              Reject / Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: PARTNER MANAGEMENT */}
          {tab === 'partners' && (
            <div className="space-y-4">
              {partners.length === 0 ? (
                <div className="ll-surface rounded-2xl p-8 text-sm text-[#B1A7A6]">
                  No hospital or blood centre partner applications yet.
                </div>
              ) : (
                partners.map((p) => (
                  <div key={p.partnerId} className="ll-surface-elevated rounded-2xl p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#B1A7A6]">
                          <Building2 className="h-3.5 w-3.5 text-[#E5383B]" />
                          <span>{p.orgType}</span>
                          <span>·</span>
                          <span className="font-mono-num">Licence: {p.licenceNumber}</span>
                          <span>·</span>
                          <span className="font-semibold text-white">{p.verificationStatus}</span>
                        </div>
                        <h3 className="mt-1.5 font-display text-lg font-bold text-white">
                          {p.name}
                        </h3>
                        <p className="text-sm text-[#D3D3D3]">
                          {p.address}, {p.locality}, {p.city} — {p.pincode} · {p.officialContact}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {p.verificationStatus !== 'Verified' && (
                          <button
                            type="button"
                            disabled={busyId === p.partnerId}
                            onClick={() => void updatePartnerVerification(p, 'Verified')}
                            className="ll-btn-primary min-h-[38px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
                          >
                            Approve &amp; Verify
                          </button>
                        )}
                        {p.verificationStatus !== 'Rejected' && (
                          <button
                            type="button"
                            disabled={busyId === p.partnerId}
                            onClick={() => void updatePartnerVerification(p, 'Rejected')}
                            className="min-h-[38px] rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2 text-xs text-[#D3D3D3]"
                          >
                            Reject
                          </button>
                        )}
                        {p.verificationStatus === 'Verified' && (
                          <button
                            type="button"
                            disabled={busyId === p.partnerId}
                            onClick={() => void updatePartnerVerification(p, 'Suspended')}
                            className="min-h-[38px] rounded-xl border border-[#E5383B]/45 bg-[#0B090A] px-3.5 py-2 text-xs text-[#E5383B]"
                          >
                            Suspend
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: USER & DONOR MANAGEMENT */}
          {tab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  placeholder="Search accounts by name, email, or UID..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full max-w-md rounded-xl border border-white/15 bg-[#161A1D] px-4 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
                <span className="font-mono-num flex items-center gap-1.5 text-xs text-[#B1A7A6]">
                  <Users className="h-4 w-4 text-[#E5383B]" />
                  {filteredUsers.length} account(s)
                </span>
              </div>

              <div className="ll-surface overflow-x-auto rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-[#0B090A] font-mono-num text-[11px] text-[#B1A7A6] uppercase">
                    <tr>
                      <th className="px-4 py-3.5">Account</th>
                      <th className="px-4 py-3.5">Donor Profile</th>
                      <th className="px-4 py-3.5">Flags</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredUsers.map((u) => {
                      const dp = donors.find((d) => d.uid === u.uid);
                      return (
                        <tr key={u.uid} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-white">{u.displayName}</p>
                            <p className="font-mono-num text-[#B1A7A6]">{u.email}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            {dp ? (
                              <div>
                                <p className="font-mono-num text-white">
                                  {dp.bloodGroup} · {dp.bloodGroupVerified ? 'Verified' : 'Unverified'}
                                </p>
                                <p className="text-[#B1A7A6]">
                                  {dp.locality}, {dp.pincode} ·{' '}
                                  {dp.available ? 'Available' : 'Paused'}
                                </p>
                              </div>
                            ) : (
                              <span className="text-[#B1A7A6]">Not registered as donor</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <p
                              className={
                                u.suspended ? 'font-semibold text-[#E5383B]' : 'text-[#D3D3D3]'
                              }
                            >
                              {u.suspended ? 'Suspended' : 'Active'}
                            </p>
                            {u.deletionRequested && (
                              <p className="font-semibold text-[#E5383B]">Deletion Requested</p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex justify-end gap-2">
                              {dp && !dp.bloodGroupVerified && (
                                <button
                                  type="button"
                                  disabled={busyId === dp.uid}
                                  onClick={() => void verifyDonorBloodGroup(dp)}
                                  className="rounded-lg border border-white/20 bg-[#0B090A] px-3 py-1.5 text-white hover:border-[#E5383B]"
                                >
                                  Verify Blood Group
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyId === u.uid}
                                onClick={() => void toggleUserSuspension(u)}
                                className="rounded-lg border border-[#E5383B]/45 bg-[#0B090A] px-3 py-1.5 text-[#E5383B] hover:bg-[#660708]/40 hover:text-white"
                              >
                                {u.suspended ? 'Unsuspend' : 'Suspend'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: ABUSE REPORTS */}
          {tab === 'reports' && (
            <div className="space-y-3">
              {reports.length === 0 ? (
                <div className="ll-surface rounded-2xl p-8 text-sm text-[#B1A7A6]">
                  No abuse reports or contact submissions found.
                </div>
              ) : (
                reports.map((rep) => (
                  <div key={rep.reportId} className="ll-surface-elevated rounded-2xl p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono-num text-xs text-[#E5383B]">
                          {rep.category} · Status: {rep.status}
                        </p>
                        <h3 className="mt-1 font-display text-base font-bold text-white">
                          {rep.subject}
                        </h3>
                        <p className="mt-1 text-sm text-[#D3D3D3]">{rep.description}</p>
                        {rep.targetRef && (
                          <p className="font-mono-num mt-1 text-xs text-[#B1A7A6]">
                            Ref: {rep.targetRef}
                          </p>
                        )}
                      </div>
                      {rep.status !== 'Resolved' && (
                        <button
                          type="button"
                          disabled={busyId === rep.reportId}
                          onClick={() => void resolveReport(rep)}
                          className="ll-btn-primary min-h-[38px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 5: AUDIT TRAIL */}
          {tab === 'logs' && (
            <div className="space-y-2.5">
              {logs.length === 0 ? (
                <div className="ll-surface rounded-2xl p-8 text-sm text-[#B1A7A6]">
                  No administrative audit records yet.
                </div>
              ) : (
                logs.map((l) => (
                  <div key={l.logId} className="ll-surface rounded-xl p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-num font-semibold text-[#E5383B]">{l.action}</span>
                      <span className="font-mono-num text-[#B1A7A6]">{l.adminEmail}</span>
                    </div>
                    <p className="mt-1 text-[#D3D3D3]">
                      Target:{' '}
                      <span className="font-mono-num">
                        {l.targetCollection}/{l.targetId}
                      </span>{' '}
                      — {l.details}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
