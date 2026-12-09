import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Crosshair, ShieldCheck } from 'lucide-react';
import { doc, increment, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import {
  BENGALURU_LOCALITIES,
  BLOOD_GROUPS,
  isAdultDob,
  isValidEmail,
  isValidIndianMobile,
  isValidIndianPincode,
} from '../utils/geoAndValidation';
import type { BloodGroup } from '../types/lifelink';
import type { AppRoute } from '../components/layout/Navbar';

export function RegisterDonorPage({ navigate }: { navigate: (to: AppRoute) => void }) {
  const { user, donorProfile, loginWithGoogle, refreshProfile, getIdToken } = useAuth();

  const [fullName, setFullName] = useState(donorProfile?.fullName || user?.displayName || '');
  const [mobile, setMobile] = useState(donorProfile?.mobile || '');
  const [email, setEmail] = useState(donorProfile?.email || user?.email || '');
  const [dob, setDob] = useState(donorProfile?.dob || '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(donorProfile?.bloodGroup || 'O+');
  const [stateName, setStateName] = useState(donorProfile?.state || 'Karnataka');
  const [city, setCity] = useState(donorProfile?.city || 'Bengaluru');
  const [locality, setLocality] = useState(donorProfile?.locality || BENGALURU_LOCALITIES[0].name);
  const [pincode, setPincode] = useState(donorProfile?.pincode || BENGALURU_LOCALITIES[0].pincode);
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState('');

  const [notifyInApp, setNotifyInApp] = useState(donorProfile?.notifyInApp ?? true);
  const [notifyPush, setNotifyPush] = useState(donorProfile?.notifyPush ?? true);
  const [notifyEmergencyOnly, setNotifyEmergencyOnly] = useState(donorProfile?.notifyEmergencyOnly ?? true);

  const [consentNetwork, setConsentNetwork] = useState(donorProfile?.consentNetwork ?? false);
  const [consentLocation, setConsentLocation] = useState(donorProfile?.consentLocation ?? false);
  const [consentAlerts, setConsentAlerts] = useState(donorProfile?.consentAlerts ?? false);

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState('');

  const handleLocalitySelect = (locName: string) => {
    setLocality(locName);
    const match = BENGALURU_LOCALITIES.find((l) => l.name === locName);
    if (match) {
      setPincode(match.pincode);
      setGeoCoords({ lat: match.lat, lng: match.lng });
    }
  };

  const handleUseGeolocation = () => {
    if (!consentLocation) {
      setGeoStatus('Please tick the approximate location processing consent box first.');
      return;
    }
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is unavailable; select your Bengaluru locality instead.');
      return;
    }
    setGeoStatus('Requesting approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoStatus('Location captured and will be coarsened to a ~1.5 km grid before storage.');
      },
      () => {
        setGeoStatus('Location permission declined. Using your selected locality and PIN code instead.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setSuccessMsg('');

    if (!user) {
      setErrors(['Please sign in first to create your secure donor profile.']);
      return;
    }

    const clientErrors: string[] = [];
    if (fullName.trim().length < 2) clientErrors.push('Full name is required.');
    if (!isValidIndianMobile(mobile)) clientErrors.push('Enter a valid 10-digit Indian mobile number.');
    if (!isValidEmail(email)) clientErrors.push('Enter a valid email address.');
    if (!isAdultDob(dob)) clientErrors.push('Voluntary donors must be adults aged 18 to 75 years.');
    if (!isValidIndianPincode(pincode)) clientErrors.push('Enter a valid 6-digit Indian PIN code.');
    if (!consentNetwork || !consentLocation || !consentAlerts) {
      clientErrors.push('All three explicit consent checkboxes are required to join the voluntary network.');
    }

    if (clientErrors.length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      const token = await getIdToken();
      const resp = await fetch('/api/validate/donor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName,
          mobile,
          email,
          dob,
          bloodGroup,
          state: stateName,
          city,
          pincode,
          locality,
          lat: geoCoords?.lat,
          lng: geoCoords?.lng,
          consentNetwork,
          consentLocation,
          consentAlerts,
        }),
      });

      const payload = await resp.json();
      if (!resp.ok || !payload.valid) {
        setErrors(payload.errors || [payload.error || 'Server validation failed.']);
        setSubmitting(false);
        return;
      }

      const s = payload.sanitized;
      const uid = user.uid;
      const isNewDonor = !donorProfile;

      const batch = writeBatch(db);

      // 1. Private donor profile (PII-isolated)
      batch.set(doc(db, 'donor_profiles', uid), {
        uid,
        fullName: s.fullName,
        mobile: s.mobile,
        email: s.email,
        dob: s.dob,
        adultConfirmed: true,
        bloodGroup: s.bloodGroup,
        bloodGroupVerified: donorProfile?.bloodGroupVerified ?? false,
        verifiedByPartnerName: donorProfile?.verifiedByPartnerName ?? '',
        state: s.state,
        city: s.city,
        pincode: s.pincode,
        locality: s.locality,
        approxLat: s.approxLat,
        approxLng: s.approxLng,
        geohash: s.geohash,
        available: donorProfile?.available ?? true,
        notifyInApp,
        notifyPush,
        notifyEmergencyOnly,
        consentNetwork: true,
        consentLocation: true,
        consentAlerts: true,
        donationCount: donorProfile?.donationCount ?? 0,
        lastDonatedDate: donorProfile?.lastDonatedDate ?? '',
        createdAt: donorProfile?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 2. Non-PII matching availability index (preserve lastNotifiedAt on updates)
      const availRef = doc(db, 'donor_availability', uid);
      if (isNewDonor) {
        batch.set(availRef, {
          uid,
          bloodGroup: s.bloodGroup,
          bloodGroupVerified: false,
          city: s.city,
          pincode: s.pincode,
          locality: s.locality,
          approxLat: s.approxLat,
          approxLng: s.approxLng,
          geohash: s.geohash,
          available: true,
          notifyInApp,
          notifyPush,
          lastNotifiedAt: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(availRef, {
          bloodGroup: s.bloodGroup,
          city: s.city,
          pincode: s.pincode,
          locality: s.locality,
          approxLat: s.approxLat,
          approxLng: s.approxLng,
          geohash: s.geohash,
          available: donorProfile?.available ?? true,
          notifyInApp,
          notifyPush,
          updatedAt: serverTimestamp(),
        });
      }

      // 3. Immutable consent audit record
      const consentId = `con_${uid}_${Date.now()}`;
      batch.set(doc(db, 'consents', consentId), {
        consentId,
        uid,
        consentType: 'donor_network',
        granted: true,
        version: 'v1.0',
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      // Update public aggregate counter only on first-time registration
      if (isNewDonor) {
        try {
          await setDoc(
            doc(db, 'public_stats', 'platform'),
            {
              registeredDonors: increment(1),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch {
          // Non-blocking if stats doc not yet initialized by admin
        }
      }

      await refreshProfile();
      setSuccessMsg(
        isNewDonor
          ? 'Your voluntary donor profile is registered. Your blood group is marked Self-Reported (Unverified) until confirmed by a partner blood centre.'
          : 'Your donor profile and preferences have been updated.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `donor_profiles/${user.uid}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
          {donorProfile ? 'Update Voluntary Donor Profile' : 'Register as a Voluntary Blood Donor'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#B1A7A6]">
          Open to adults aged 18+ in Bengaluru and across India. We collect only minimal information required for
          verified emergency coordination — no identity documents or medical records are stored.
        </p>
      </div>

      {!user ? (
        <div className="rounded-xl border border-white/12 bg-[#161A1D] p-8 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#E5383B]" />
          <h2 className="mt-4 font-display text-xl font-semibold text-white">Sign in required to register</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#B1A7A6]">
            Every donor account is tied to an authenticated Firebase session to protect your private details.
          </p>
          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="mt-6 min-h-[46px] rounded-lg bg-[#BA181B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B]"
          >
            Continue with Google
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-8 rounded-xl border border-white/12 bg-[#161A1D] p-6 sm:p-8">
          {errors.length > 0 && (
            <div className="rounded-lg border border-[#E5383B]/50 bg-[#660708]/35 p-4 text-sm text-white">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 text-[#E5383B]" />
                <span>Please correct the following:</span>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#F5F3F4]">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {successMsg && (
            <div className="rounded-lg border border-white/20 bg-[#0B090A] p-4 text-sm text-white">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#E5383B]" />
                <div>
                  <p>{successMsg}</p>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/donor')}
                    className="mt-3 rounded-lg bg-[#BA181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E5383B]"
                  >
                    Go to Donor Dashboard
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Section 1: Identity & Blood Group */}
          <div>
            <h2 className="font-display text-lg font-semibold text-white">01. Personal Details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="donor-name">
                  Full Name *
                </label>
                <input
                  id="donor-name"
                  type="text"
                  required
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="donor-mobile">
                  Indian Mobile Number (+91, 10 digits) *
                </label>
                <input
                  id="donor-mobile"
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="donor-email">
                  Email Address (Optional)
                </label>
                <input
                  id="donor-email"
                  type="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="donor-dob">
                  Date of Birth (Must be 18+ years) *
                </label>
                <input
                  id="donor-dob"
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#D3D3D3]">
                  Self-Reported Blood Group *
                </label>
                <span className="text-xs text-[#B1A7A6]">
                  Status: Self-reported (Unverified until partner confirmation)
                </span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
                {BLOOD_GROUPS.map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setBloodGroup(grp)}
                    className={`font-mono-num min-h-[44px] rounded-lg border text-sm font-bold transition-colors ${
                      bloodGroup === grp
                        ? 'border-[#E5383B] bg-[#BA181B] text-white'
                        : 'border-white/15 bg-[#0B090A] text-[#D3D3D3] hover:text-white'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 2: Approximate Location */}
          <div className="border-t border-white/10 pt-6">
            <h2 className="font-display text-lg font-semibold text-white">02. Approximate Location</h2>
            <p className="mt-1 text-xs text-[#B1A7A6]">
              Exact home coordinates are never stored. Coordinates are automatically coarsened to ~1.5 km precision.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="donor-state">
                  State *
                </label>
                <input
                  id="donor-state"
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="donor-city">
                  City *
                </label>
                <input
                  id="donor-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="donor-locality">
                  Bengaluru Locality / Area *
                </label>
                <select
                  id="donor-locality"
                  value={locality}
                  onChange={(e) => handleLocalitySelect(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                >
                  {BENGALURU_LOCALITIES.map((l) => (
                    <option key={l.pincode} value={l.name}>
                      {l.name} ({l.pincode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D3D3D3]" htmlFor="donor-pin">
                  PIN Code (6 digits) *
                </label>
                <input
                  id="donor-pin"
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="font-mono-num mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B090A] px-3.5 py-2.5 text-sm text-white focus:border-[#E5383B] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleUseGeolocation}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/20 bg-[#0B090A] px-3.5 py-2 text-xs font-medium text-white hover:border-[#E5383B]"
              >
                <Crosshair className="h-4 w-4 text-[#E5383B]" />
                Use Approximate Browser Location
              </button>
              {geoStatus && <span className="text-xs text-[#B1A7A6]">{geoStatus}</span>}
            </div>
          </div>

          {/* Section 3: Notification Preferences & Explicit Consents */}
          <div className="border-t border-white/10 pt-6">
            <h2 className="font-display text-lg font-semibold text-white">03. Alerts &amp; Explicit Consent</h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/12 bg-[#0B090A] p-3 text-xs text-[#D3D3D3]">
                <input
                  type="checkbox"
                  checked={notifyInApp}
                  onChange={(e) => setNotifyInApp(e.target.checked)}
                  className="h-4 w-4 accent-[#BA181B]"
                />
                <span>In-App Alerts</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/12 bg-[#0B090A] p-3 text-xs text-[#D3D3D3]">
                <input
                  type="checkbox"
                  checked={notifyPush}
                  onChange={(e) => setNotifyPush(e.target.checked)}
                  className="h-4 w-4 accent-[#BA181B]"
                />
                <span>Push Notifications (FCM)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/12 bg-[#0B090A] p-3 text-xs text-[#D3D3D3]">
                <input
                  type="checkbox"
                  checked={notifyEmergencyOnly}
                  onChange={(e) => setNotifyEmergencyOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#BA181B]"
                />
                <span>Verified Emergencies Only</span>
              </label>
            </div>

            <div className="mt-5 space-y-3 rounded-lg border border-white/12 bg-[#0B090A] p-4">
              <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[#D3D3D3]">
                <input
                  type="checkbox"
                  required
                  checked={consentNetwork}
                  onChange={(e) => setConsentNetwork(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#BA181B]"
                />
                <span>
                  I confirm I am at least 18 years old and voluntarily join the non-remunerated LifeLink blood donor
                  network. I understand final eligibility and compatibility are always determined by authorised blood
                  centre professionals.
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[#D3D3D3]">
                <input
                  type="checkbox"
                  required
                  checked={consentLocation}
                  onChange={(e) => setConsentLocation(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#BA181B]"
                />
                <span>
                  I consent to LifeLink storing my approximate (~1.5 km coarsened) locality and geohash solely to identify
                  nearby verified blood requests.
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[#D3D3D3]">
                <input
                  type="checkbox"
                  required
                  checked={consentAlerts}
                  onChange={(e) => setConsentAlerts(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#BA181B]"
                />
                <span>
                  I consent to receiving rate-limited verified blood request notifications and know I can pause alerts or
                  request account deletion at any time.
                </span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[44px] rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium text-[#D3D3D3] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-[#BA181B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B] disabled:opacity-50"
            >
              {submitting ? 'Validating & Saving...' : donorProfile ? 'Save Profile Changes' : 'Complete Donor Registration'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
