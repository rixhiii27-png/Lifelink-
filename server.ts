import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  REQUEST_URGENCIES,
  coarsenCoordinates,
  computeDuplicateHash,
  encodeGeohash,
  haversineDistanceKm,
  isAdultDob,
  isValidEmail,
  isValidIndianMobile,
  isValidIndianPincode,
  lookupBengaluruLocality,
  sanitizeText,
} from './src/utils/geoAndValidation.ts';
import type {
  BloodGroup,
  BloodRequest,
  DonorAvailabilityIndex,
} from './src/types/lifelink.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MATCH_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24-hour rate limit per donor
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

function resolveFirebaseProjectId(): string {
  if (process.env.VITE_FIREBASE_PROJECT_ID) {
    return process.env.VITE_FIREBASE_PROJECT_ID;
  }
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    return raw.projectId || '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();

let cachedGoogleCerts: Record<string, string> = {};
let certsExpiresAtMs = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAtMs && Object.keys(cachedGoogleCerts).length > 0) {
    return cachedGoogleCerts;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase public signing certificates (HTTP ${resp.status}).`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedGoogleCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAtMs = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return cachedGoogleCerts;
}

interface VerifiedFirebaseTokenPayload {
  sub: string;
  email?: string;
  email_verified?: boolean;
  aud?: string;
  iss?: string;
  exp?: number;
  iat?: number;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseTokenPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedPayload, encodedSignature] = parts;

    const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const signingInput = Buffer.from(`${encodedHeader}.${encodedPayload}`, 'utf8');
    const signature = Buffer.from(encodedSignature, 'base64url');
    const isSignatureValid = crypto.verify('RSA-SHA256', signingInput, pem, signature);
    if (!isSignatureValid) return null;

    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as VerifiedFirebaseTokenPayload;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || typeof payload.sub !== 'string') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat === 'number' && payload.iat > nowSec + 300) return null;
    if (FIREBASE_PROJECT_ID) {
      if (payload.aud !== FIREBASE_PROJECT_ID) return null;
      if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    }

    return payload;
  } catch {
    return null;
  }
}

async function requireBearerToken(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = await verifyFirebaseIdToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired Firebase authentication token.' });
    return;
  }
  (req as express.Request & { authUid?: string; authEmail?: string }).authUid = payload.sub;
  (req as express.Request & { authUid?: string; authEmail?: string }).authEmail = payload.email;
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Safe baseline HTTP security headers (iframe-compatible)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    next();
  });

  // Health & deployment configuration inspection (no secrets exposed)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'lifelink-backend',
      timestamp: new Date().toISOString(),
      regionTarget: 'Bengaluru, Karnataka, India',
      integrations: {
        firestore: FIREBASE_PROJECT_ID ? 'configured' : 'missing_project_id',
        fcmPush: process.env.VITE_FIREBASE_VAPID_KEY ? 'configured' : 'pending_vapid_configuration',
        appCheck: process.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY
          ? 'configured'
          : 'pending_recaptcha_configuration',
      },
    });
  });

  // Server-side Donor Registration Validation & Coordinate Coarsening
  app.post('/api/validate/donor', requireBearerToken, (req, res) => {
    const body = req.body ?? {};
    const errors: string[] = [];

    const fullName = sanitizeText(String(body.fullName ?? ''), 100);
    const mobile = String(body.mobile ?? '').replace(/\s+/g, '');
    const email = sanitizeText(String(body.email ?? ''), 160);
    const dob = String(body.dob ?? '').trim();
    const bloodGroup = String(body.bloodGroup ?? '') as BloodGroup;
    const state = sanitizeText(String(body.state ?? 'Karnataka'), 60);
    const city = sanitizeText(String(body.city ?? 'Bengaluru'), 60);
    const pincode = String(body.pincode ?? '').trim();
    const locality = sanitizeText(String(body.locality ?? ''), 80);

    if (fullName.length < 2) errors.push('Full name must be at least 2 characters.');
    if (!isValidIndianMobile(mobile)) errors.push('Enter a valid 10-digit Indian mobile number starting with 6-9.');
    if (!isValidEmail(email)) errors.push('Enter a valid email address.');
    if (!isAdultDob(dob)) errors.push('Voluntary donors must be adults aged 18 to 75 years.');
    if (!BLOOD_GROUPS.includes(bloodGroup)) errors.push('Select a valid ABO/Rh blood group.');
    if (!isValidIndianPincode(pincode)) errors.push('Enter a valid 6-digit Indian PIN code.');
    if (!locality) errors.push('Specify a locality or neighbourhood.');
    if (!body.consentNetwork || !body.consentLocation || !body.consentAlerts) {
      errors.push('Explicit consent is required for network participation, approximate location processing, and alerts.');
    }

    if (errors.length > 0) {
      res.status(400).json({ valid: false, errors });
      return;
    }

    const fallbackLoc = lookupBengaluruLocality(pincode, locality);
    const rawLat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : fallbackLoc.lat;
    const rawLng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : fallbackLoc.lng;
    const { approxLat, approxLng } = coarsenCoordinates(rawLat, rawLng);
    const geohash = encodeGeohash(approxLat, approxLng, 6);

    res.json({
      valid: true,
      sanitized: {
        fullName,
        mobile,
        email,
        dob,
        adultConfirmed: true,
        bloodGroup,
        bloodGroupVerified: false, // Self-reported is ALWAYS unverified until partner-verified
        state,
        city,
        pincode,
        locality,
        approxLat,
        approxLng,
        geohash,
      },
    });
  });

  // Server-side Emergency Blood Request Validation & Duplicate Signature
  app.post('/api/validate/request', requireBearerToken, (req, res) => {
    const authReq = req as express.Request & { authUid?: string };
    const body = req.body ?? {};
    const errors: string[] = [];

    const requesterName = sanitizeText(String(body.requesterName ?? ''), 100);
    const requesterMobile = String(body.requesterMobile ?? '').replace(/\s+/g, '');
    const patientBloodGroup = String(body.patientBloodGroup ?? '') as BloodGroup;
    const component = String(body.component ?? '');
    const unitsRequested = Number(body.unitsRequested ?? 0);
    const hospitalName = sanitizeText(String(body.hospitalName ?? ''), 140);
    const hospitalLocation = sanitizeText(String(body.hospitalLocation ?? ''), 180);
    const city = sanitizeText(String(body.city ?? 'Bengaluru'), 60);
    const pincode = String(body.pincode ?? '').trim();
    const urgency = String(body.urgency ?? '');
    const requiredBy = String(body.requiredBy ?? '').trim();
    const relationship = sanitizeText(String(body.relationship ?? ''), 80);
    const hospitalContact = sanitizeText(String(body.hospitalContact ?? ''), 80);

    if (requesterName.length < 2) errors.push('Requester name is required.');
    if (!isValidIndianMobile(requesterMobile)) errors.push('Valid 10-digit Indian mobile number is required.');
    if (!BLOOD_GROUPS.includes(patientBloodGroup)) errors.push('Valid patient blood group is required.');
    if (!(BLOOD_COMPONENTS as readonly string[]).includes(component)) errors.push('Select a valid blood component.');
    if (!Number.isInteger(unitsRequested) || unitsRequested < 1 || unitsRequested > 10) {
      errors.push('Units requested must be a whole number between 1 and 10.');
    }
    if (hospitalName.length < 3) errors.push('Hospital or blood centre name is required.');
    if (hospitalLocation.length < 3) errors.push('Hospital locality/address is required.');
    if (!isValidIndianPincode(pincode)) errors.push('Valid 6-digit PIN code is required.');
    if (!(REQUEST_URGENCIES as readonly string[]).includes(urgency)) errors.push('Select urgency level.');
    if (!requiredBy) errors.push('Required date and time is required.');
    if (relationship.length < 2) errors.push('Relationship to patient is required.');
    if (hospitalContact.length < 6) errors.push('Hospital or blood-centre contact details are required.');

    if (errors.length > 0) {
      res.status(400).json({ valid: false, errors });
      return;
    }

    const fallbackLoc = lookupBengaluruLocality(pincode, hospitalLocation);
    const rawLat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : fallbackLoc.lat;
    const rawLng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : fallbackLoc.lng;
    const { approxLat, approxLng } = coarsenCoordinates(rawLat, rawLng);
    const geohash = encodeGeohash(approxLat, approxLng, 6);

    const duplicateHash = computeDuplicateHash({
      requesterUid: authReq.authUid || 'unknown',
      patientBloodGroup,
      component,
      hospitalName,
      pincode,
    });

    const expiryHours = urgency.startsWith('Critical') ? 12 : urgency.startsWith('Urgent') ? 24 : 72;
    const expiresAt = new Date(Date.now() + expiryHours * 3600 * 1000).toISOString();

    res.json({
      valid: true,
      sanitized: {
        requesterName,
        requesterMobile,
        patientBloodGroup,
        component,
        unitsRequested,
        hospitalName,
        hospitalLocation,
        city,
        pincode,
        approxLat,
        approxLng,
        geohash,
        urgency,
        requiredBy,
        relationship,
        hospitalContact,
        duplicateHash,
        expiresAt,
      },
    });
  });

  /**
   * Smart Donor Matching Engine (Backend-Authoritative Computation)
   * Identifies POTENTIAL VOLUNTARY DONORS only — NEVER declares medical compatibility or eligibility.
   * Executes wave-based approximate distance filtering (5km -> 10km -> 25km -> 50km),
   * deduplication, notification opt-in enforcement, and 24h rate-limiting.
   */
  app.post('/api/matching/evaluate', requireBearerToken, (req, res) => {
    const body = req.body ?? {};
    const requestDoc = body.request as Partial<BloodRequest> | undefined;
    const candidates = Array.isArray(body.candidates) ? (body.candidates as DonorAvailabilityIndex[]) : [];
    const alreadyNotifiedDonorIds = new Set<string>(
      Array.isArray(body.alreadyNotifiedDonorIds) ? body.alreadyNotifiedDonorIds.map(String) : []
    );
    const waveKm = [5, 10, 25, 50].includes(Number(body.waveKm)) ? Number(body.waveKm) : 5;

    if (!requestDoc || !requestDoc.requestId || !requestDoc.patientBloodGroup) {
      res.status(400).json({ error: 'Valid verified blood request payload is required.' });
      return;
    }

    const allowedStatuses = ['Verified', 'Active', 'Donors Responding', 'Coordination in Progress'];
    if (!requestDoc.status || !allowedStatuses.includes(requestDoc.status)) {
      res.status(400).json({
        error: `Matching halted: request status "${requestDoc.status ?? 'unknown'}" is not verified/active. Unverified, cancelled, fulfilled, or expired requests never dispatch alerts.`,
      });
      return;
    }

    if (requestDoc.expiresAt && new Date(requestDoc.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'Matching halted: blood request has expired.' });
      return;
    }

    const nowMs = Date.now();
    const skippedReasons = {
      unavailable: 0,
      optedOut: 0,
      alreadyNotified: 0,
      rateLimited: 0,
      bloodGroupMismatch: 0,
      outsideWaveRadius: 0,
      selfRequester: 0,
    };

    const matched: Array<{
      donorUid: string;
      approxDistanceKm: number;
      waveKm: number;
      bloodGroupVerified: boolean;
      deliveryChannel: 'in_app' | 'push_and_in_app';
      notificationTitle: string;
      notificationBody: string;
    }> = [];

    for (const c of candidates) {
      if (!c || !c.uid) continue;
      if (c.uid === requestDoc.requesterUid) {
        skippedReasons.selfRequester++;
        continue;
      }
      if (!c.available) {
        skippedReasons.unavailable++;
        continue;
      }
      if (!c.notifyInApp && !c.notifyPush) {
        skippedReasons.optedOut++;
        continue;
      }
      if (alreadyNotifiedDonorIds.has(c.uid)) {
        skippedReasons.alreadyNotified++;
        continue;
      }
      if (typeof c.lastNotifiedAt === 'number' && c.lastNotifiedAt > 0 && nowMs - c.lastNotifiedAt < MATCH_COOLDOWN_MS) {
        skippedReasons.rateLimited++;
        continue;
      }

      // Exact group matching to identify potential donors only; never assume cross-group compatibility
      if (c.bloodGroup !== requestDoc.patientBloodGroup) {
        skippedReasons.bloodGroupMismatch++;
        continue;
      }

      const distKm = haversineDistanceKm(
        Number(requestDoc.approxLat ?? 12.9716),
        Number(requestDoc.approxLng ?? 77.5946),
        Number(c.approxLat ?? 12.9716),
        Number(c.approxLng ?? 77.5946)
      );

      if (distKm > waveKm) {
        skippedReasons.outsideWaveRadius++;
        continue;
      }

      // Lock-screen safe notification payload: NO patient PII, NO donor PII
      const notificationTitle = 'LIFELINK — BLOOD DONATION REQUEST';
      const notificationBody = [
        'A verified blood request has been received in your selected area.',
        `Blood group: ${requestDoc.patientBloodGroup} (${requestDoc.component ?? 'Blood component'})`,
        `Location: ${requestDoc.city ?? 'Bengaluru'}`,
        `Hospital: ${requestDoc.verifiedByOrg ? 'Verified hospital / blood centre' : requestDoc.hospitalName ?? 'Verified centre'}`,
        'If you are willing and available, view the request and respond. Final eligibility and compatibility will be assessed by the authorised blood centre.',
      ].join('\n');

      matched.push({
        donorUid: c.uid,
        approxDistanceKm: distKm,
        waveKm,
        bloodGroupVerified: Boolean(c.bloodGroupVerified),
        deliveryChannel: c.notifyPush ? 'push_and_in_app' : 'in_app',
        notificationTitle,
        notificationBody,
      });
    }

    // Prioritize closer approximate distance, then partner-verified blood groups
    matched.sort((a, b) => {
      if (a.approxDistanceKm !== b.approxDistanceKm) return a.approxDistanceKm - b.approxDistanceKm;
      return Number(b.bloodGroupVerified) - Number(a.bloodGroupVerified);
    });

    // Cap wave fanout for safety & quota control
    const waveCapped = matched.slice(0, 50);

    res.json({
      requestId: requestDoc.requestId,
      waveKm,
      evaluatedCount: candidates.length,
      potentialMatchesCount: waveCapped.length,
      skippedReasons,
      medicalSafetyNotice:
        'Potential voluntary donors identified by approximate location and stated blood group only. LifeLink does not determine medical compatibility or donor eligibility. All clinical screening and cross-matching must be performed by an authorised blood centre.',
      matches: waveCapped,
    });
  });

  // Return JSON 404 for unknown API paths rather than serving SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        index: false,
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LifeLink server running on http://0.0.0.0:${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LifeLink server:', err);
  process.exit(1);
});
