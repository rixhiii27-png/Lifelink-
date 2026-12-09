# LifeLink — Voluntary Blood Donation & Emergency Donor Network

**Tagline:** *Every connection can make a difference.*  
**Initial Target Region:** Bengaluru, Karnataka, India (architected to scale nationwide).

## Architecture Overview

- **Frontend:** React 19 + TypeScript + Tailwind CSS v4 + Framer Motion (`motion/react`) + Three.js (procedural Evans–Fung biconcave erythrocyte hero & interactive cutaway blood cell explorer) + Leaflet / OpenStreetMap.
- **Backend API (`server.ts`):** Express server providing server-side Indian mobile/PIN/age validation, ~1.5 km coordinate coarsening, geohash generation, duplicate-request hashing, and the **Smart Donor Matching Engine** (`POST /api/matching/evaluate`) enforcing expanding radius waves (`5 km → 10 km → 25 km → 50 km`), deduplication, opt-in checks, and 24-hour rate limiting.
- **Database & Auth:** Firebase Authentication (Google Sign-In provisioned) + Cloud Firestore (`ai-studio-4729ad09-ced8-45da-afaf-6330b04349e4`) secured with audited `firestore.rules` and schema blueprint (`firebase-blueprint.json`).
- **Multilingual:** English (`en`), Kannada (`kn` — ಕನ್ನಡ), and Hindi (`hi` — हिन्दी).

## Service Status & Configuration Matrix

| Capability | Status in Current Preview | Production Setup Action |
|---|---|---|
| 3D Hero & Interactive Blood Cell Explorer | **Active** | Works out of the box (Three.js + WebGL fallback) |
| Firebase Auth (Google Sign-In) | **Active** | Provisioned in project `snappy-shell-zwgw1` |
| Cloud Firestore + Security Rules | **Active** | Rules deployed via `firestore.rules` |
| Backend Smart Wave Matching Engine | **Active** (`server.ts`) | Deploy `functions/src/index.ts` on Firebase Blaze for background Cloud Function triggers |
| In-App Notifications & History | **Active** | Stored in `/notifications` per recipient |
| Leaflet Bengaluru Blood Banks Map | **Active** | OpenStreetMap tiles + Firestore verified partners |
| Firebase Auth Phone OTP (+91) / Email | **Pending Console Setup** | Enable Phone & Email providers in Firebase Console → Authentication → Sign-in method |
| Firebase Cloud Messaging (Web Push) | **Pending VAPID Key** | Set `VITE_FIREBASE_VAPID_KEY` in `.env` and add `public/firebase-messaging-sw.js` |
| Firebase App Check (reCAPTCHA v3) | **Pending Site Key** | Set `VITE_FIREBASE_RECAPTCHA_SITE_KEY` and enforce in Firebase Console → App Check |

## Deployment Instructions (Vercel + Firebase)

1. **Environment Variables:** Copy `.env.example` to `.env` (or configure in Vercel Project Settings) and supply `VITE_FIREBASE_*` keys. Never commit secrets.
2. **Deploy Firestore Rules & Indexes:**
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
3. **Deploy Cloud Functions (Firebase Blaze Plan):**
   ```bash
   cd functions && npm install && firebase deploy --only functions
   ```
4. **Build & Run Production App:**
   ```bash
   npm run build
   npm start
   ```

## Medical Safety & Privacy Principles

- LifeLink identifies **potential voluntary donors only**; it never determines clinical compatibility or donor eligibility.
- Unverified blood requests never trigger donor notifications.
- Donor PII (`/donor_profiles`, `/users`) is strictly isolated to the account owner and verified administrators.
- Exact home coordinates are never stored or displayed on maps; coordinates are coarsened to ~1.5 km precision.
- Lock-screen notification payloads never contain sensitive patient data or private donor contact details.
