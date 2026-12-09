import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Clock, Phone, Plus, Search, XCircle } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import type { BloodRequest, DonorMatch, RequestStatus } from '../types/lifelink';
import type { AppRoute } from '../components/layout/Navbar';
import { EmergencyPulseAnimation } from '../components/ui/EmergencyPulseAnimation';

const LIFECYCLE_STAGES: RequestStatus[] = [
  'Submitted',
  'Under Verification',
  'Verified',
  'Active',
  'Donors Responding',
  'Coordination in Progress',
  'Fulfilled',
];

export function RequesterDashboardPage({
  navigate,
  mode = 'dashboard',
}: {
  navigate: (to: AppRoute) => void;
  mode?: 'dashboard' | 'track';
}) {
  const { user, authReady, loginWithGoogle } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [matchesByRequest, setMatchesByRequest] = useState<Record<string, DonorMatch[]>>({});
  const [loading, setLoading] = useState(true);
  const [lookupId, setLookupId] = useState('');
  const [lookupResult, setLookupResult] = useState<BloodRequest | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!authReady || !user?.uid) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'blood_requests'),
      where('requesterUid', '==', user.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as BloodRequest);
        setRequests(docs);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'blood_requests');
      }
    );

    const mq = query(
      collection(db, 'donor_matches'),
      where('requesterUid', '==', user.uid),
      limit(60)
    );
    const unsubMatches = onSnapshot(
      mq,
      (snap) => {
        const grouped: Record<string, DonorMatch[]> = {};
        snap.docs.forEach((d) => {
          const item = d.data() as DonorMatch;
          if (!grouped[item.requestId]) grouped[item.requestId] = [];
          grouped[item.requestId].push(item);
        });
        setMatchesByRequest(grouped);
      },
      (err) => {
        console.warn('Requester matches read warning:', err.message);
      }
    );

    return () => {
      unsub();
      unsubMatches();
    };
  }, [authReady, user?.uid]);

  const handleLookupById = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    const cleanId = lookupId.trim();
    if (!cleanId) return;
    if (!user) {
      setLookupError(
        'Please sign in with the account that submitted the request (or an authorized hospital/admin account) to view protected request details.'
      );
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'blood_requests', cleanId));
      if (!snap.exists()) {
        setLookupError('No blood request found with that Request ID.');
      } else {
        setLookupResult(snap.data() as BloodRequest);
      }
    } catch {
      setLookupError(
        'Access denied or invalid Request ID. Only the requester, verified hospital partners, and administrators can inspect full request records.'
      );
    }
  };

  const updateOwnRequestStatus = async (
    req: BloodRequest,
    nextStatus: 'Cancelled' | 'Fulfilled'
  ) => {
    setStatusMessage('');
    try {
      const nextHistory = [
        ...(req.auditHistory || []).slice(-23),
        {
          at: new Date().toISOString(),
          by: user?.uid || 'requester',
          action: nextStatus,
          note:
            nextStatus === 'Cancelled'
              ? 'Cancelled by requester — donor alert dispatches halted immediately.'
              : 'Confirmed resolved/fulfilled by requester.',
        },
      ];
      await updateDoc(doc(db, 'blood_requests', req.requestId), {
        status: nextStatus,
        auditHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });
      setStatusMessage(`Request ${req.requestId} marked as ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `blood_requests/${req.requestId}`);
    }
  };

  const activeNonTerminal = requests.filter(
    (r) => !['Fulfilled', 'Cancelled', 'Expired'].includes(r.status)
  );
  const highestWaveKm = activeNonTerminal.reduce(
    (max, r) => Math.max(max, r.currentWaveKm || 0),
    0
  );

  const renderRequestCard = (req: BloodRequest) => {
    const reqMatches = matchesByRequest[req.requestId] || [];
    const responding = reqMatches.filter((m) =>
      ['Interested', 'Contact Requested', 'Connected'].includes(m.responseStatus)
    );
    const isTerminal = ['Fulfilled', 'Cancelled', 'Expired'].includes(req.status);
    const stageIdx = LIFECYCLE_STAGES.indexOf(req.status);

    return (
      <motion.div
        key={req.requestId}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.24 }}
        className="ll-surface-elevated rounded-2xl p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="font-mono-num text-xs text-[#B1A7A6]">
              <span className="text-[#E5383B]">{req.requestId}</span>
              <span className="mx-1.5">·</span>
              <span>{req.urgency}</span>
              <span className="mx-1.5">·</span>
              <span>
                Wave: {req.currentWaveKm > 0 ? `${req.currentWaveKm} km` : 'Awaiting Verification'}
              </span>
            </div>
            <h3 className="mt-1.5 font-display text-xl font-bold text-white">
              {req.patientBloodGroup} · {req.component} ({req.unitsRequested}{' '}
              {req.unitsRequested === 1 ? 'unit' : 'units'})
            </h3>
            <p className="mt-1 text-sm text-[#D3D3D3]">
              {req.hospitalName} — {req.hospitalLocation}, {req.city} ({req.pincode})
            </p>
            <p className="font-mono-num mt-1 text-xs text-[#B1A7A6]">
              Hospital Contact: {req.hospitalContact}
              {req.verifiedByOrg ? ` · Verified by ${req.verifiedByOrg}` : ''}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B090A] px-4 py-2.5 text-right">
            <p className="font-mono-num text-[10px] tracking-wider text-[#B1A7A6] uppercase">
              Current Status
            </p>
            <p className="font-display text-base font-bold text-white">{req.status}</p>
            <p className="font-mono-num mt-0.5 text-xs text-[#E5383B]">
              {responding.length} donor response{responding.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {/* Architectural 7-Stage Progress Rail */}
        <div className="mt-5 overflow-x-auto pb-1">
          <div className="flex min-w-[620px] items-center justify-between gap-2 text-xs">
            {LIFECYCLE_STAGES.map((stage, idx) => {
              const reached = !isTerminal && stageIdx >= idx;
              const completed = req.status === 'Fulfilled' || reached;
              return (
                <div key={stage} className="flex-1">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      req.status === 'Cancelled' || req.status === 'Expired'
                        ? 'bg-white/15'
                        : completed
                          ? 'bg-gradient-to-r from-[#A4161A] to-[#E5383B]'
                          : 'bg-white/10'
                    }`}
                  />
                  <p
                    className={`mt-1.5 truncate text-[11px] ${
                      completed ? 'font-semibold text-white' : 'text-[#B1A7A6]'
                    }`}
                  >
                    {stage}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Consent-Gated Donor Responses */}
        <div className="mt-5 rounded-xl border border-white/10 bg-[#0B090A] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm font-semibold text-white">
              Interested Donors ({responding.length} responded / {reqMatches.length} notified)
            </h4>
            <span className="text-xs text-[#B1A7A6]">
              Contact appears only with explicit donor consent
            </span>
          </div>

          {responding.length === 0 ? (
            <p className="mt-2 text-xs text-[#B1A7A6]">
              {req.status === 'Submitted' || req.status === 'Under Verification'
                ? 'Waiting for hospital/admin verification before backend donor waves are dispatched.'
                : 'No voluntary donors have marked themselves interested yet.'}
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {responding.map((m) => (
                <div
                  key={m.matchId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#161A1D] p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      Voluntary Donor · {m.responseStatus} (~{m.approxDistanceKm} km away)
                    </p>
                    {m.donorNote && <p className="mt-1 text-[#D3D3D3]">Note: {m.donorNote}</p>}
                  </div>
                  <div>
                    {m.donorShareContactConsent && m.donorContactMobile ? (
                      <span className="font-mono-num inline-flex items-center gap-1.5 font-semibold text-[#E5383B]">
                        <Phone className="h-3.5 w-3.5" />
                        +91 {m.donorContactMobile}
                      </span>
                    ) : (
                      <span className="text-[#B1A7A6]">
                        Coordinate via authorised blood centre desk
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Audit History */}
        {req.auditHistory && req.auditHistory.length > 0 && (
          <div className="mt-4">
            <p className="font-mono-num text-[11px] font-medium tracking-wider text-[#B1A7A6] uppercase">
              Verification &amp; Audit History
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-[#D3D3D3]">
              {req.auditHistory.slice(-4).map((entry, idx) => (
                <li key={`${entry.at}-${idx}`} className="flex flex-wrap gap-2">
                  <span className="font-mono-num text-[#B1A7A6]">
                    {entry.at.slice(0, 16).replace('T', ' ')}
                  </span>
                  <span className="font-semibold text-white">{entry.action}</span>
                  <span className="text-[#B1A7A6]">— {entry.note}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Requester Actions */}
        {!isTerminal && user && req.requesterUid === user.uid && (
          <div className="mt-5 flex flex-wrap gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => void updateOwnRequestStatus(req, 'Fulfilled')}
              className="ll-btn-primary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm Request Fulfilled
            </button>
            <button
              type="button"
              onClick={() => void updateOwnRequestStatus(req, 'Cancelled')}
              className="ll-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-[#D3D3D3] hover:text-white"
            >
              <XCircle className="h-4 w-4" />
              Cancel Request &amp; Stop Alerts
            </button>
          </div>
        )}
      </motion.div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header + Emergency Wave Telemetry Banner */}
      <div className="grid gap-6 border-b border-white/10 pb-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <p className="font-mono-num text-xs font-semibold tracking-[0.18em] text-[#E5383B] uppercase">
            Emergency Request Tracking
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {mode === 'track' ? 'Track Blood Request' : 'Requester Dashboard'}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#B1A7A6]">
            Monitor hospital verification progress, expanding Bengaluru radius waves, and voluntary
            donor responses in real time.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => navigate('/request-blood')}
              className="ll-btn-primary inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              New Blood Request
            </button>
          </div>
        </div>

        <div className="ll-surface-elevated rounded-2xl p-4 lg:col-span-5">
          <EmergencyPulseAnimation
            compact
            activeWaveKm={highestWaveKm}
            statusLabel={
              activeNonTerminal.length > 0
                ? `${activeNonTerminal.length} Active Request${activeNonTerminal.length === 1 ? '' : 's'}`
                : 'Ready to Coordinate'
            }
          />
        </div>
      </div>

      {/* Request ID Lookup Bar */}
      <form onSubmit={handleLookupById} className="ll-surface mt-7 rounded-2xl p-5">
        <label
          htmlFor="track-id"
          className="font-mono-num block text-xs font-medium tracking-wider text-[#D3D3D3] uppercase"
        >
          Look up by Unique Request ID (e.g. LL-...)
        </label>
        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
          <input
            id="track-id"
            type="text"
            placeholder="Enter Request ID"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            className="font-mono-num flex-1 rounded-xl border border-white/15 bg-[#0B090A] px-4 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
          />
          <button
            type="submit"
            className="ll-btn-secondary inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
          >
            <Search className="h-4 w-4 text-[#E5383B]" />
            Track Status
          </button>
        </div>
        {lookupError && <p className="mt-2.5 text-xs text-[#E5383B]">{lookupError}</p>}
      </form>

      {lookupResult && (
        <div className="mt-6">
          <h2 className="mb-3 font-display text-lg font-semibold text-white">Lookup Result</h2>
          {renderRequestCard(lookupResult)}
        </div>
      )}

      {statusMessage && (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#E5383B]/40 bg-[#161A1D] p-4 text-sm text-white">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5383B]" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Signed-in Requester's Requests */}
      <div className="mt-8">
        <h2 className="font-display text-xl font-bold text-white">
          Your Submitted Blood Requests
        </h2>

        {!user ? (
          <div className="ll-surface-elevated mt-4 rounded-2xl p-10 text-center">
            <Clock className="mx-auto h-9 w-9 text-[#E5383B]" />
            <p className="mt-3 text-sm text-[#D3D3D3]">
              Sign in to view all requests submitted under your account and manage active alerts.
            </p>
            <button
              type="button"
              onClick={() => void loginWithGoogle()}
              className="ll-btn-primary mt-5 min-h-[44px] rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
            >
              Sign in with Google
            </button>
          </div>
        ) : loading ? (
          <div className="mt-4 space-y-3" aria-label="Loading your blood requests">
            {[0, 1].map((i) => (
              <div key={i} className="ll-surface animate-pulse rounded-2xl p-6">
                <div className="h-3 w-36 rounded bg-white/10" />
                <div className="mt-3 h-5 w-64 rounded bg-white/15" />
                <div className="mt-2 h-3.5 w-2/3 rounded bg-white/8" />
              </div>
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="ll-surface mt-4 rounded-2xl p-8 text-sm text-[#B1A7A6]">
            You have not submitted any blood requests yet.
          </div>
        ) : (
          <div className="mt-4 space-y-5">{requests.map(renderRequestCard)}</div>
        )}
      </div>
    </div>
  );
}
