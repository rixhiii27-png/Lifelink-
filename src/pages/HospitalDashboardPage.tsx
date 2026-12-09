import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Building2, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { BENGALURU_LOCALITIES, isValidIndianPincode, sanitizeText } from '../utils/geoAndValidation';
import type { BloodRequest } from '../types/lifelink';

export function HospitalDashboardPage() {
  const { user, ownedPartner, loginWithGoogle, refreshProfile } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [name, setName] = useState(ownedPartner?.name || '');
  const [orgType, setOrgType] = useState<'Hospital' | 'Blood Centre'>(
    ownedPartner?.orgType || 'Blood Centre'
  );
  const [address, setAddress] = useState(ownedPartner?.address || '');
  const [locality, setLocality] = useState(ownedPartner?.locality || BENGALURU_LOCALITIES[0].name);
  const [city, setCity] = useState(ownedPartner?.city || 'Bengaluru');
  const [pincode, setPincode] = useState(ownedPartner?.pincode || BENGALURU_LOCALITIES[0].pincode);
  const [officialContact, setOfficialContact] = useState(ownedPartner?.officialContact || '');
  const [licenceNumber, setLicenceNumber] = useState(ownedPartner?.licenceNumber || '');
  const [operatingHours, setOperatingHours] = useState(
    ownedPartner?.operatingHours || '24x7 Emergency Desk'
  );

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [cityRequests, setCityRequests] = useState<BloodRequest[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(false);

  const isVerifiedPartner = ownedPartner?.verificationStatus === 'Verified';

  useEffect(() => {
    if (!isVerifiedPartner || !ownedPartner) return;
    const partnerCity = ownedPartner.city;
    let active = true;
    async function loadCoordinationRequests() {
      setLoadingReqs(true);
      try {
        const q = query(
          collection(db, 'blood_requests'),
          where('city', '==', partnerCity),
          limit(25)
        );
        const snap = await getDocs(q);
        if (active) {
          setCityRequests(snap.docs.map((d) => d.data() as BloodRequest));
        }
      } catch (err) {
        console.warn('Partner request fetch notice:', err);
      } finally {
        if (active) setLoadingReqs(false);
      }
    }
    void loadCoordinationRequests();
    return () => {
      active = false;
    };
  }, [isVerifiedPartner, ownedPartner]);

  const handleLocalitySelect = (locName: string) => {
    setLocality(locName);
    const match = BENGALURU_LOCALITIES.find((l) => l.name === locName);
    if (match) setPincode(match.pincode);
  };

  const handleRegisterPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!user) return;

    if (!isValidIndianPincode(pincode)) {
      setError('Enter a valid 6-digit Indian PIN code.');
      return;
    }

    const locData =
      BENGALURU_LOCALITIES.find((l) => l.name === locality) || BENGALURU_LOCALITIES[11];
    const partnerId = `partner_${user.uid}`;

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'partners', partnerId), {
        partnerId,
        ownerUid: user.uid,
        name: sanitizeText(name, 140),
        orgType,
        address: sanitizeText(address, 240),
        city: sanitizeText(city, 60),
        pincode: pincode.trim(),
        locality: sanitizeText(locality, 80),
        lat: locData.lat,
        lng: locData.lng,
        officialContact: sanitizeText(officialContact, 80),
        licenceNumber: sanitizeText(licenceNumber, 80),
        verificationStatus: 'Pending',
        verifiedByUid: '',
        operatingHours: sanitizeText(operatingHours, 80),
        createdAt: ownedPartner?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      setMessage(
        'Partner application submitted with status Pending. Only LifeLink administrators can verify and approve partner organisations.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `partners/${partnerId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePartnerConfirmRequest = async (
    req: BloodRequest,
    nextStatus: 'Verified' | 'Coordination in Progress'
  ) => {
    if (!user || !ownedPartner || !isVerifiedPartner) return;
    setMessage('');
    try {
      const nextHistory = [
        ...(req.auditHistory || []).slice(-23),
        {
          at: new Date().toISOString(),
          by: user.uid,
          action: nextStatus,
          note: `Updated by verified partner: ${ownedPartner.name}`,
        },
      ];
      await updateDoc(doc(db, 'blood_requests', req.requestId), {
        status: nextStatus,
        verifiedByUid: user.uid,
        verifiedByOrg: ownedPartner.name,
        auditHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });
      setCityRequests((prev) =>
        prev.map((r) =>
          r.requestId === req.requestId
            ? {
                ...r,
                status: nextStatus,
                verifiedByOrg: ownedPartner.name,
                auditHistory: nextHistory,
              }
            : r
        )
      );
      setMessage(`Request ${req.requestId} updated to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `blood_requests/${req.requestId}`);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="ll-surface-elevated rounded-2xl p-10">
          <Building2 className="mx-auto h-10 w-10 text-[#E5383B]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-white">
            Hospital &amp; Blood Centre Portal
          </h1>
          <p className="mt-2 text-sm text-[#B1A7A6]">
            Authorised hospitals and licensed blood centres in Karnataka can register here for
            administrator verification.
          </p>
          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="ll-btn-primary mt-6 min-h-[46px] rounded-xl px-7 py-2.5 text-sm font-semibold text-white"
          >
            Sign in with Official Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-white/10 pb-6">
        <p className="font-mono-num text-xs font-semibold tracking-[0.18em] text-[#E5383B] uppercase">
          Institutional Partner Console
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Hospital &amp; Blood Centre Portal
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-[#B1A7A6]">
          Separate partner onboarding and request authenticity verification console. Organisations
          are never marked verified until approved by a LifeLink administrator.
        </p>
      </div>

      {message && (
        <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-[#E5383B]/40 bg-[#161A1D] p-4 text-sm text-white">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5383B]" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="mt-5 rounded-xl border border-[#E5383B]/50 bg-[#660708]/35 p-4 text-sm text-white">
          {error}
        </div>
      )}

      {/* Partner Credential Card */}
      {ownedPartner && (
        <div className="ll-surface-elevated mt-6 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-mono-num text-xs text-[#B1A7A6]">
                <span className="text-[#E5383B]">{ownedPartner.orgType}</span>
                <span className="mx-1.5">·</span>
                <span>Licence: {ownedPartner.licenceNumber}</span>
                <span className="mx-1.5">·</span>
                <span>{ownedPartner.operatingHours}</span>
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-white">
                {ownedPartner.name}
              </h2>
              <p className="mt-1 text-sm text-[#D3D3D3]">
                {ownedPartner.address}, {ownedPartner.locality}, {ownedPartner.city} —{' '}
                {ownedPartner.pincode}
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-[#0B090A] px-5 py-3.5 text-right">
              <p className="font-mono-num text-[10px] tracking-wider text-[#B1A7A6] uppercase">
                Verification Status
              </p>
              <p className="mt-1 flex items-center justify-end gap-1.5 font-display text-sm font-bold text-white">
                {isVerifiedPartner ? (
                  <ShieldCheck className="h-4 w-4 text-[#E5383B]" />
                ) : (
                  <Clock className="h-4 w-4 text-[#B1A7A6]" />
                )}
                {ownedPartner.verificationStatus}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Verified Partner Coordination Queue */}
      {isVerifiedPartner && ownedPartner && (
        <div className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Incoming Blood Requests in {ownedPartner.city}
              </h2>
              <p className="mt-1 text-xs text-[#B1A7A6]">
                Confirm request authenticity or advance active coordination. Blood availability is
                never fabricated.
              </p>
            </div>
            <span className="font-mono-num text-xs text-[#D3D3D3]">
              {cityRequests.length} regional record{cityRequests.length === 1 ? '' : 's'}
            </span>
          </div>

          {loadingReqs ? (
            <div className="mt-4 space-y-3" aria-label="Loading regional blood requests">
              {[0, 1].map((i) => (
                <div key={i} className="ll-surface animate-pulse rounded-2xl p-5">
                  <div className="h-3 w-32 rounded bg-white/10" />
                  <div className="mt-3 h-5 w-60 rounded bg-white/15" />
                  <div className="mt-2 h-3.5 w-2/3 rounded bg-white/8" />
                </div>
              ))}
            </div>
          ) : cityRequests.length === 0 ? (
            <div className="ll-surface mt-4 rounded-2xl p-6 text-sm text-[#B1A7A6]">
              No blood requests currently logged for {ownedPartner.city}.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {cityRequests.map((req) => (
                <motion.div
                  key={req.requestId}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
                  className="ll-surface-elevated rounded-2xl p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-mono-num text-xs text-[#E5383B]">{req.requestId}</p>
                      <h3 className="mt-1 font-display text-lg font-bold text-white">
                        {req.patientBloodGroup} · {req.component} ({req.unitsRequested} units)
                      </h3>
                      <p className="mt-0.5 text-sm text-[#D3D3D3]">
                        {req.hospitalName} ({req.hospitalLocation}, {req.pincode}) · Contact:{' '}
                        {req.hospitalContact}
                      </p>
                      <p className="mt-1 text-xs text-[#B1A7A6]">
                        Requester: {req.requesterName} · Status:{' '}
                        <strong className="text-white">{req.status}</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['Submitted', 'Under Verification'].includes(req.status) && (
                        <button
                          type="button"
                          onClick={() => void handlePartnerConfirmRequest(req, 'Verified')}
                          className="ll-btn-primary min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
                        >
                          Confirm Request Authenticity
                        </button>
                      )}
                      {['Verified', 'Active', 'Donors Responding'].includes(req.status) && (
                        <button
                          type="button"
                          onClick={() =>
                            void handlePartnerConfirmRequest(req, 'Coordination in Progress')
                          }
                          className="ll-btn-secondary min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold text-white"
                        >
                          Mark Coordination in Progress
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Partner Registration Form */}
      {!ownedPartner && (
        <form
          onSubmit={handleRegisterPartner}
          className="ll-surface-elevated mt-8 space-y-6 rounded-2xl p-6 sm:p-8"
        >
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Register Hospital or Licensed Blood Centre
            </h2>
            <p className="mt-1 text-xs text-[#B1A7A6]">
              Submitted organisations remain strictly in Pending status until verified by a
              LifeLink administrator.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-name">
                Organisation Name *
              </label>
              <input
                id="p-name"
                type="text"
                required
                maxLength={140}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-type">
                Organisation Type *
              </label>
              <select
                id="p-type"
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as 'Hospital' | 'Blood Centre')}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              >
                <option value="Blood Centre">Licensed Blood Centre</option>
                <option value="Hospital">Hospital</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-addr">
                Full Street Address *
              </label>
              <input
                id="p-addr"
                type="text"
                required
                maxLength={240}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-loc">
                Bengaluru Locality *
              </label>
              <select
                id="p-loc"
                value={locality}
                onChange={(e) => handleLocalitySelect(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              >
                {BENGALURU_LOCALITIES.map((l) => (
                  <option key={l.pincode} value={l.name}>
                    {l.name} ({l.pincode})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-city">
                  City *
                </label>
                <input
                  id="p-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-pin">
                  PIN Code *
                </label>
                <input
                  id="p-pin"
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="font-mono-num mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-contact">
                Official Desk Contact *
              </label>
              <input
                id="p-contact"
                type="text"
                required
                maxLength={80}
                placeholder="e.g. 080-22223333"
                value={officialContact}
                onChange={(e) => setOfficialContact(e.target.value)}
                className="font-mono-num mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-licence">
                Blood Bank Licence / Clinical Reg. No. *
              </label>
              <input
                id="p-licence"
                type="text"
                required
                maxLength={80}
                placeholder="e.g. KTK/BB/2026/001"
                value={licenceNumber}
                onChange={(e) => setLicenceNumber(e.target.value)}
                className="font-mono-num mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="p-hours">
                Operating Hours
              </label>
              <input
                id="p-hours"
                type="text"
                maxLength={80}
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="ll-btn-primary min-h-[48px] rounded-xl px-7 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {submitting
              ? 'Submitting Application...'
              : 'Submit Partner Application for Verification'}
          </button>
        </form>
      )}
    </div>
  );
}
