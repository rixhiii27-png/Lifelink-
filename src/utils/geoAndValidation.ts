import type { BloodGroup } from '../types/lifelink';

export interface BengaluruLocality {
  name: string;
  pincode: string;
  lat: number;
  lng: number;
}

export const BENGALURU_LOCALITIES: BengaluruLocality[] = [
  { name: 'Indiranagar', pincode: '560038', lat: 12.9784, lng: 77.6408 },
  { name: 'Koramangala', pincode: '560034', lat: 12.9352, lng: 77.6245 },
  { name: 'Jayanagar', pincode: '560041', lat: 12.9299, lng: 77.5824 },
  { name: 'Whitefield', pincode: '560066', lat: 12.9698, lng: 77.7500 },
  { name: 'Malleshwaram', pincode: '560003', lat: 13.0068, lng: 77.5693 },
  { name: 'HSR Layout', pincode: '560102', lat: 12.9116, lng: 77.6389 },
  { name: 'Rajajinagar', pincode: '560010', lat: 12.9982, lng: 77.5530 },
  { name: 'Hebbal', pincode: '560024', lat: 13.0358, lng: 77.5970 },
  { name: 'Electronic City', pincode: '560100', lat: 12.8452, lng: 77.6602 },
  { name: 'Yelahanka', pincode: '560064', lat: 13.1007, lng: 77.5963 },
  { name: 'Bannerghatta Road', pincode: '560076', lat: 12.8933, lng: 77.5978 },
  { name: 'Shivajinagar / Central Bengaluru', pincode: '560001', lat: 12.9857, lng: 77.6057 },
  { name: 'Basavanagudi', pincode: '560004', lat: 12.9406, lng: 77.5738 },
  { name: 'Marathahalli', pincode: '560037', lat: 12.9591, lng: 77.6974 },
  { name: 'Banashankari', pincode: '560070', lat: 12.9255, lng: 77.5468 },
];

export const BLOOD_GROUPS: BloodGroup[] = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

export const BLOOD_COMPONENTS = [
  'Whole Blood',
  'Packed Red Blood Cells (PRBC)',
  'Platelets (RDP / SDP)',
  'Fresh Frozen Plasma (FFP)',
  'Cryoprecipitate',
] as const;

export const REQUEST_URGENCIES = [
  'Critical (Within 4 hrs)',
  'Urgent (Within 12 hrs)',
  'Scheduled (24-72 hrs)',
] as const;

export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
export const INDIAN_PINCODE_REGEX = /^[1-9]\d{5}$/;
export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{4,128}$/;

export function sanitizeText(input: string, maxLength = 200): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function isValidIndianMobile(mobile: string): boolean {
  return INDIAN_MOBILE_REGEX.test(mobile.replace(/\s+/g, ''));
}

export function isValidIndianPincode(pincode: string): boolean {
  return INDIAN_PINCODE_REGEX.test(pincode.trim());
}

export function isValidEmail(email: string): boolean {
  if (!email.trim()) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.trim().length <= 160;
}

export function isAdultDob(dobStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return false;
  const dob = new Date(`${dobStr}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age--;
  }
  return age >= 18 && age <= 75;
}

/**
 * Coarsen coordinates to a ~1.5km grid (~0.015 deg) so exact home coordinates
 * are NEVER persisted or exposed anywhere in the platform.
 */
export function coarsenCoordinates(lat: number, lng: number): { approxLat: number; approxLng: number } {
  const step = 0.015;
  const approxLat = Math.round(lat / step) * step;
  const approxLng = Math.round(lng / step) * step;
  return {
    approxLat: Number(approxLat.toFixed(4)),
    approxLng: Number(approxLng.toFixed(4)),
  };
}

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function encodeGeohash(lat: number, lng: number, precision = 6): string {
  let idx = 0;
  let bit = 0;
  let evenBit = true;
  let geohash = '';
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;

  while (geohash.length < precision) {
    if (evenBit) {
      const lngMid = (lngMin + lngMax) / 2;
      if (lng >= lngMid) {
        idx = idx * 2 + 1;
        lngMin = lngMid;
      } else {
        idx = idx * 2;
        lngMax = lngMid;
      }
    } else {
      const latMid = (latMin + latMax) / 2;
      if (lat >= latMid) {
        idx = idx * 2 + 1;
        latMin = latMid;
      } else {
        idx = idx * 2;
        latMax = latMid;
      }
    }
    evenBit = !evenBit;
    if (++bit === 5) {
      geohash += BASE32.charAt(idx);
      bit = 0;
      idx = 0;
    }
  }
  return geohash;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

export function computeDuplicateHash(params: {
  requesterUid: string;
  patientBloodGroup: string;
  component: string;
  hospitalName: string;
  pincode: string;
}): string {
  const raw = `${params.requesterUid}|${params.patientBloodGroup}|${params.component}|${params.hospitalName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')}|${params.pincode}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `req_${(hash >>> 0).toString(16)}`;
}

export function lookupBengaluruLocality(pincode: string, localityName?: string): BengaluruLocality {
  const byPin = BENGALURU_LOCALITIES.find((l) => l.pincode === pincode.trim());
  if (byPin) return byPin;
  if (localityName) {
    const lower = localityName.toLowerCase();
    const byName = BENGALURU_LOCALITIES.find((l) => l.name.toLowerCase().includes(lower));
    if (byName) return byName;
  }
  return BENGALURU_LOCALITIES[11]; // Central Bengaluru fallback
}
