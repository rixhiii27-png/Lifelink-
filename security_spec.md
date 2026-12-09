# LifeLink Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: Users can only create or update their own `/users/{uid}`, `/donor_profiles/{uid}`, and `/donor_availability/{uid}` documents where `uid == request.auth.uid` and `request.auth.token.email_verified == true`.
2. **No Self-Assigned Roles or Verification**:
   - Creating `/users/{uid}` must set `role == 'user'`, `suspended == false`, and `deletionRequested == false`.
   - Creating `/donor_profiles/{uid}` must set `bloodGroupVerified == false`.
   - Creating `/partners/{partnerId}` must set `verificationStatus == 'Pending'` and `verifiedByUid == ''`.
   - Creating `/blood_requests/{requestId}` must set `status == 'Submitted'`, `currentWaveKm == 0`, and `verifiedByUid == ''`.
3. **PII Isolation**:
   - `/donor_profiles` and `/users` cannot be read or listed by other users. Only the owner or an administrator (`isAdmin()`) can access them.
   - `/donor_availability` is readable only by the owner or `isAdmin()` (never public or requester-readable).
   - `/donor_matches` is readable only by the matched `donorUid`, the `requesterUid`, a verified partner, or `isAdmin()`.
   - `/notifications` is readable only by `recipientUid` or `isAdmin()`.
4. **Terminal State Locking**: Once a blood request enters `Fulfilled`, `Cancelled`, or `Expired`, non-admin users cannot reopen or mutate it.
5. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: `setDoc(/users/{uid}, { ..., role: "admin" })`
2. **Ghost Field Shadow Write**: `setDoc(/donor_profiles/{uid}, { ..., isVerified: true, extraField: "x" })`
3. **Self-Verify Blood Group**: `setDoc(/donor_profiles/{uid}, { ..., bloodGroupVerified: true })`
4. **PII Scraping (Other Donor Get)**: Authenticated User B calls `getDoc(/donor_profiles/{userA})`
5. **Blanket Donor List**: Authenticated User B calls `getDocs(/donor_profiles)`
6. **Unverified Partner Self-Approval**: Partner owner calls `updateDoc(/partners/partner_{uid}, { verificationStatus: "Verified" })`
7. **Unverified Request Activation**: Requester calls `setDoc(/blood_requests/req1, { ..., status: "Active" })`
8. **Terminal Request Reopen**: Requester calls `updateDoc(/blood_requests/cancelledReq, { status: "Active" })`
9. **Unauthorized Match Creation**: Non-admin donor calls `setDoc(/donor_matches/m1, { ... })`
10. **Forged Timestamp Injection**: User submits `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`
11. **ID Poisoning**: User attempts `setDoc(/blood_requests/<200-char-junk-id>, ...)`
12. **Admin Email Spoof (Unverified Email)**: Caller with `email: "rixhiii27@gmail.com"` and `email_verified: false` attempts admin read on `/admin_logs`.
