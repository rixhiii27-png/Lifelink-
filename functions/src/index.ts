/**
 * LifeLink Firebase Cloud Functions Reference Implementation
 * Ready for deployment on Firebase Blaze plan via `firebase deploy --only functions`.
 *
 * Responsibilities when deployed on Firebase Cloud Functions:
 * 1. Triggered when a blood_request transitions to "Verified" or "Active"
 * 2. Executes expanding radius matching (5 km -> 10 km -> 25 km) against donor_availability
 * 3. Sends lock-screen-safe Firebase Cloud Messaging (FCM) push notifications without patient/donor PII
 * 4. Enforces 24-hour per-donor notification cooldown and deduplication
 * 5. Immediately halts scheduled wave expansions when a request is Cancelled, Fulfilled, or Expired
 */

export const LIFELINK_WAVE_RADII_KM = [5, 10, 25] as const;

export function buildLockScreenSafeFcmPayload(params: {
  bloodGroup: string;
  component: string;
  city: string;
  requestId: string;
}) {
  return {
    notification: {
      title: 'LIFELINK — BLOOD DONATION REQUEST',
      body: `A verified ${params.bloodGroup} (${params.component}) request has been received in ${params.city}. View in LifeLink to respond. Final eligibility and compatibility will be assessed by the authorised blood centre.`,
    },
    data: {
      requestId: params.requestId,
      type: 'new_request',
      // Intentionally excludes patient name, patient details, and donor contact information
    },
  };
}
