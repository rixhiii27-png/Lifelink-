/**
 * LifeLink Firestore Security Rules Verification Spec ("Dirty Dozen" Test Suite)
 * Run against Firebase Emulator Suite:
 *   npx firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: { uid: string; email: string; email_verified: boolean };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Admin Role Escalation on /users create',
    collection: 'users/attacker_uid',
    operation: 'create',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker_uid', role: 'admin', suspended: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Ghost Field Injection on /donor_profiles',
    collection: 'donor_profiles/donor_1',
    operation: 'create',
    actor: { uid: 'donor_1', email: 'donor1@example.com', email_verified: true },
    payload: { uid: 'donor_1', bloodGroup: 'O+', ghostAdminFlag: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Donor Self-Verifying Blood Group',
    collection: 'donor_profiles/donor_1',
    operation: 'create',
    actor: { uid: 'donor_1', email: 'donor1@example.com', email_verified: true },
    payload: { uid: 'donor_1', bloodGroup: 'O+', bloodGroupVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User PII Read on /donor_profiles',
    collection: 'donor_profiles/victim_uid',
    operation: 'get',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Blanket List Scrape on /donor_profiles',
    collection: 'donor_profiles',
    operation: 'list',
    actor: { uid: 'requester_1', email: 'req@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Partner Self-Approving Verification Status',
    collection: 'partners/partner_hosp1',
    operation: 'update',
    actor: { uid: 'hosp1', email: 'hosp1@example.com', email_verified: true },
    payload: { verificationStatus: 'Verified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Requester Creating Pre-Activated Blood Request',
    collection: 'blood_requests/LL-FAKE-1',
    operation: 'create',
    actor: { uid: 'req_1', email: 'req@example.com', email_verified: true },
    payload: { requestId: 'LL-FAKE-1', requesterUid: 'req_1', status: 'Active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Reopening Cancelled Terminal Blood Request',
    collection: 'blood_requests/LL-CLOSED-1',
    operation: 'update',
    actor: { uid: 'req_1', email: 'req@example.com', email_verified: true },
    payload: { status: 'Active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Non-Admin Creating Donor Match Record',
    collection: 'donor_matches/m_fake_1',
    operation: 'create',
    actor: { uid: 'req_1', email: 'req@example.com', email_verified: true },
    payload: { matchId: 'm_fake_1', donorUid: 'donor_1', requesterUid: 'req_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Backdated Client Timestamp Forgery',
    collection: 'reports/rep_forged',
    operation: 'create',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { reportId: 'rep_forged', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Path ID Poisoning (>128 chars or invalid characters)',
    collection: 'blood_requests/' + 'A'.repeat(160),
    operation: 'create',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unverified Email Admin Spoof on /admin_logs',
    collection: 'admin_logs',
    operation: 'list',
    actor: { uid: 'spoof_uid', email: 'rixhiii27@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
];
