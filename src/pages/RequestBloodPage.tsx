import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import {
  BENGALURU_LOCALITIES,
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  REQUEST_URGENCIES,
  isValidIndianMobile,
  isValidIndianPincode,
} from '../utils/geoAndValidation';
import type { BloodComponent, BloodGroup, RequestUrgency } from '../types/lifelink';
import type { AppRoute } from '../components/layout/Navbar';

export function RequestBloodPage({ navigate }: { navigate: (to: AppRoute) => void }) {
  const { user, loginWithGoogle, getIdToken } = useAuth();

  const [requesterName, setRequesterName] = useState(user?.displayName || '');
  const [requesterMobile, setRequesterMobile] = useState('');
  const [patientBloodGroup, setPatientBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent>('Packed Red Blood Cells (PRBC)');
  const [unitsRequested, setUnitsRequested] = useState(1);
  const [hospitalName, setHospitalName] = useState('');
  const [hospitalLocation, setHospitalLocation] = useState(BENGALURU_LOCALITIES[0].name);
  const [city, setCity] = useState('Bengaluru');
  const [pincode, setPincode] = useState(BENGALURU_LOCALITIES[0].pincode);
  const [urgency, setUrgency] = useState<RequestUrgency>('Urgent (Within 12 hrs)');
  const [requiredBy, setRequiredBy] = useState(() => {
    const dt = new Date(Date.now() + 6 * 3600 * 1000);
    return dt.toISOString().slice(0, 16);
  });
  const [relationship, setRelationship] = useState('Family Member');
  const [hospitalContact, setHospitalContact] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [createdRequestId, setCreatedRequestId] = useState('');

  const handleLocalityChange = (locName: string) => {
    setHospitalLocation(locName);
    const match = BENGALURU_LOCALITIES.find((l) => l.name === locName);
    if (match) setPincode(match.pincode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setCreatedRequestId('');

    if (!user) {
      setErrors(['Please sign in so you can track, manage, or cancel your blood request securely.']);
      return;
    }

    const clientErrors: string[] = [];
    if (requesterName.trim().length < 2) clientErrors.push('Requester name is required.');
    if (!isValidIndianMobile(requesterMobile)) clientErrors.push('Valid 10-digit Indian mobile number is required.');
    if (hospitalName.trim().length < 3) clientErrors.push('Hospital or blood centre name is required.');
    if (!isValidIndianPincode(pincode)) clientErrors.push('Valid 6-digit PIN code is required.');
    if (hospitalContact.trim().length < 6) clientErrors.push('Hospital or blood-centre contact phone is required.');

    if (clientErrors.length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      const token = await getIdToken();
      const resp = await fetch('/api/validate/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          requesterName,
          requesterMobile,
          patientBloodGroup,
          component,
          unitsRequested,
          hospitalName,
          hospitalLocation,
          city,
          pincode,
          urgency,
          requiredBy,
          relationship,
          hospitalContact,
        }),
      });

      const data = await resp.json();
      if (!resp.ok || !data.valid) {
        setErrors(data.errors || [data.error || 'Request validation failed.']);
        setSubmitting(false);
        return;
      }

      const s = data.sanitized;

      // Duplicate-request check for same requester + signature in active/submitted state
      const dupQuery = query(
        collection(db, 'blood_requests'),
        where('requesterUid', '==', user.uid),
        where('duplicateHash', '==', s.duplicateHash),
        limit(5)
      );
      const dupSnap = await getDocs(dupQuery);
      const hasOpenDuplicate = dupSnap.docs.some((d) => {
        const st = String(d.data().status || '');
        return !['Fulfilled', 'Cancelled', 'Expired'].includes(st);
      });

      if (hasOpenDuplicate) {
        setErrors([
          'An open request with identical blood group, component, hospital, and PIN code already exists under your account. Please manage it from your Requester Dashboard instead of creating a duplicate.',
        ]);
        setSubmitting(false);
        return;
      }

      const requestId = `LL-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;

      await setDoc(doc(db, 'blood_requests', requestId), {
        requestId,
        requesterUid: user.uid,
        requesterName: s.requesterName,
        requesterMobile: s.requesterMobile,
        patientBloodGroup: s.patientBloodGroup,
        component: s.component,
        unitsRequested: s.unitsRequested,
        hospitalName: s.hospitalName,
        hospitalLocation: s.hospitalLocation,
        city: s.city,
        pincode: s.pincode,
        approxLat: s.approxLat,
        approxLng: s.approxLng,
        geohash: s.geohash,
        urgency: s.urgency,
        requiredBy: s.requiredBy,
        relationship: s.relationship,
        hospitalContact: s.hospitalContact,
        status: 'Submitted',
        currentWaveKm: 0,
        duplicateHash: s.duplicateHash,
        verifiedByUid: '',
        verifiedByOrg: '',
        verificationNotes: '',
        donorResponseCount: 0,
        expiresAt: s.expiresAt,
        auditHistory: [
          {
            at: new Date().toISOString(),
            by: user.uid,
            action: 'Submitted',
            note: 'Request submitted; awaiting hospital/admin verification before donor notifications.',
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setCreatedRequestId(requestId);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'blood_requests');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Mandatory Emergency Disclaimer */}
      <div className="mb-8 rounded-xl border border-[#E5383B]/45 bg-[#660708]/30 p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E5383B]" />
          <div className="text-sm leading-relaxed text-[#F5F3F4]">
            <p className="font-semibold text-white">Emergency Medical Disclaimer</p>
            <p className="mt-1">
              In a life-threatening emergency, contact the hospital blood bank, licensed blood centres, or India
              emergency helplines (<strong>112</strong> / <strong>108</strong>) immediately — do not rely solely on this
              website. Unverified requests never trigger mass alerts; every request is verified before potential donors
              are contacted.
            </p>
          </div>
        </div>
      </div>

      <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">Submit Emergency Blood Request</h1>
      <p className="mt-2 text-sm text-[#B1A7A6]">
        Provide accurate hospital details so verification teams and authorised blood centres can confirm authenticity
        rapidly.
      </p>

      {!user ? (
        <div className="mt-8 rounded-xl border border-white/12 bg-[#161A1D] p-8 text-center">
          <h2 className="font-display text-xl font-semibold text-white">Sign in to submit &amp; track your request</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#B1A7A6]">
            Signing in lets you track verification updates in real time, manage responses, and cancel once fulfilled.
          </p>
          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="mt-6 min-h-[46px] rounded-lg bg-[#BA181B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B]"
          >
            Continue with Google
          </button>
        </div>
      ) : createdRequestId ? (
        <div className="mt-8 rounded-xl border border-white/15 bg-[#161A1D] p-8">
          <div className="flex items-center gap-2.5 text-[#E5383B]">
            <CheckCircle2 className="h-6 w-6" />
            <h2 className="font-display text-2xl font-bold text-white">Blood Request Submitted</h2>
          </div>
          <p className="mt-3 text-sm text-[#D3D3D3]">
            Your request has been logged with status <strong>Submitted</strong>. No alerts will be dispatched until an
            administrator or verified hospital partner verifies hospital authenticity.
          </p>
          <div className="mt-5 rounded-lg border border-white/12 bg-[#0B090A] p-4">
            <p className="text-xs text-[#B1A7A6]">Unique Request ID</p>
            <p className="font-mono-num mt-1 text-xl font-bold text-white">{createdRequestId}</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/dashboard/requester')}
              className="min-h-[44px] rounded-lg bg-[#BA181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B]"
            >
              Open Requester Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/track-request')}
              className="min-h-[44px] rounded-lg border border-white/20 bg-[#0B090A] px-5 py-2.5 text-sm font-medium text-white"
            >
              Track Request
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-6 rounded-xl border border-white/12 bg-[#161A1D] p-6 sm:p-8">
          {errors.length > 0 && (
            <div className="rounded-lg border border-[#E5383B]/50 bg-[#660708]/35 p-4 text-sm text-white">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 text-[#E5383B]" />
                <span>Unable to submit request:</span>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-name">
                Requester Name *
              </label>
              <input
                id="req-name"
                type="text"
                required
                maxLength={100}
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-mobile">
                Requester Mobile (+91, 10 digits) *
              </label>
              <input
                id="req-mobile"
                type="tel"
                required
                maxLength={10}
                placeholder="9876543210"
                value={requesterMobile}
                onChange={(e) => setRequesterMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-group">
                Patient Required Blood Group *
              </label>
              <select
                id="req-group"
                value={patientBloodGroup}
                onChange={(e) => setPatientBloodGroup(e.target.value as BloodGroup)}
                className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              >
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-component">
                Blood Component Required *
              </label>
              <select
                id="req-component"
                value={component}
                onChange={(e) => setComponent(e.target.value as BloodComponent)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              >
                {BLOOD_COMPONENTS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-units">
                Units Requested (1–10) *
              </label>
              <input
                id="req-units"
                type="number"
                min={1}
                max={10}
                required
                value={unitsRequested}
                onChange={(e) => setUnitsRequested(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-urgency">
                Urgency Level *
              </label>
              <select
                id="req-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as RequestUrgency)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              >
                {REQUEST_URGENCIES.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-hospital">
                Hospital / Authorised Blood Centre Name *
              </label>
              <input
                id="req-hospital"
                type="text"
                required
                maxLength={140}
                placeholder="e.g. St. John's Medical College Hospital"
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-hospital-contact">
                Hospital / Blood Bank Official Contact *
              </label>
              <input
                id="req-hospital-contact"
                type="text"
                required
                maxLength={80}
                placeholder="e.g. 080-22065000 (Blood Bank Desk)"
                value={hospitalContact}
                onChange={(e) => setHospitalContact(e.target.value)}
                className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-loc">
                Hospital Area / Locality *
              </label>
              <select
                id="req-loc"
                value={hospitalLocation}
                onChange={(e) => handleLocalityChange(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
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
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-city">
                  City *
                </label>
                <input
                  id="req-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-pin">
                  PIN Code *
                </label>
                <input
                  id="req-pin"
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-by">
                Required Date &amp; Time *
              </label>
              <input
                id="req-by"
                type="datetime-local"
                required
                value={requiredBy}
                onChange={(e) => setRequiredBy(e.target.value)}
                className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="req-rel">
                Relationship to Patient *
              </label>
              <input
                id="req-rel"
                type="text"
                required
                maxLength={80}
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
            <p className="text-xs text-[#B1A7A6]">
              Do not enter sensitive clinical diagnoses. Only hospital coordination fields are required.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[46px] rounded-lg bg-[#BA181B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B] disabled:opacity-50"
            >
              {submitting ? 'Validating & Submitting...' : 'Submit Request for Verification'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
