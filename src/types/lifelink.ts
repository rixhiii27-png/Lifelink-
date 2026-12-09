export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export type BloodComponent =
  | 'Whole Blood'
  | 'Packed Red Blood Cells (PRBC)'
  | 'Platelets (RDP / SDP)'
  | 'Fresh Frozen Plasma (FFP)'
  | 'Cryoprecipitate';

export type RequestUrgency = 'Critical (Within 4 hrs)' | 'Urgent (Within 12 hrs)' | 'Scheduled (24-72 hrs)';

export type RequestStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Verification'
  | 'Verified'
  | 'Active'
  | 'Donors Responding'
  | 'Coordination in Progress'
  | 'Fulfilled'
  | 'Cancelled'
  | 'Expired';

export type DonorResponseStatus =
  | 'Pending'
  | 'Interested'
  | 'Contact Requested'
  | 'Connected'
  | 'Not Available'
  | 'Withdrawn';

export type UserRole = 'user' | 'donor' | 'hospital_staff' | 'admin';

export type VerificationStatus = 'Pending' | 'Verified' | 'Rejected' | 'Suspended';

export type LanguageCode = 'en' | 'kn' | 'hi';

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  mobile: string;
  mobileVerified: boolean;
  language: LanguageCode;
  suspended: boolean;
  deletionRequested: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DonorProfile {
  uid: string;
  fullName: string;
  mobile: string;
  email: string;
  dob: string;
  adultConfirmed: boolean;
  bloodGroup: BloodGroup;
  bloodGroupVerified: boolean;
  verifiedByPartnerName: string;
  state: string;
  city: string;
  pincode: string;
  locality: string;
  approxLat: number;
  approxLng: number;
  geohash: string;
  available: boolean;
  notifyInApp: boolean;
  notifyPush: boolean;
  notifyEmergencyOnly: boolean;
  consentNetwork: boolean;
  consentLocation: boolean;
  consentAlerts: boolean;
  donationCount: number;
  lastDonatedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DonorAvailabilityIndex {
  uid: string;
  bloodGroup: BloodGroup;
  bloodGroupVerified: boolean;
  city: string;
  pincode: string;
  locality: string;
  approxLat: number;
  approxLng: number;
  geohash: string;
  available: boolean;
  notifyInApp: boolean;
  notifyPush: boolean;
  lastNotifiedAt: number;
  updatedAt?: unknown;
}

export interface AuditEntry {
  at: string;
  by: string;
  action: string;
  note: string;
}

export interface BloodRequest {
  requestId: string;
  requesterUid: string;
  requesterName: string;
  requesterMobile: string;
  patientBloodGroup: BloodGroup;
  component: BloodComponent;
  unitsRequested: number;
  hospitalName: string;
  hospitalLocation: string;
  city: string;
  pincode: string;
  approxLat: number;
  approxLng: number;
  geohash: string;
  urgency: RequestUrgency;
  requiredBy: string;
  relationship: string;
  hospitalContact: string;
  status: RequestStatus;
  currentWaveKm: number;
  duplicateHash: string;
  verifiedByUid: string;
  verifiedByOrg: string;
  verificationNotes: string;
  donorResponseCount: number;
  expiresAt: string;
  auditHistory: AuditEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DonorMatch {
  matchId: string;
  requestId: string;
  donorUid: string;
  requesterUid: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsRequested: number;
  hospitalName: string;
  hospitalLocation: string;
  city: string;
  pincode: string;
  urgency: RequestUrgency;
  hospitalContact: string;
  approxDistanceKm: number;
  waveKm: number;
  responseStatus: DonorResponseStatus;
  donorNote: string;
  donorShareContactConsent: boolean;
  donorContactMobile: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  notificationId: string;
  recipientUid: string;
  type:
    | 'new_request'
    | 'status_update'
    | 'donor_response'
    | 'verification_complete'
    | 'request_cancelled'
    | 'coordination_update';
  title: string;
  body: string;
  requestId: string;
  read: boolean;
  deliveryChannel: 'in_app' | 'push_and_in_app';
  deliveryStatus: 'delivered' | 'queued_fcm_pending';
  createdAt?: unknown;
}

export interface PartnerOrganisation {
  partnerId: string;
  ownerUid: string;
  name: string;
  orgType: 'Hospital' | 'Blood Centre';
  address: string;
  city: string;
  pincode: string;
  locality: string;
  lat: number;
  lng: number;
  officialContact: string;
  licenceNumber: string;
  verificationStatus: VerificationStatus;
  verifiedByUid: string;
  operatingHours: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConsentRecord {
  consentId: string;
  uid: string;
  consentType: 'donor_network' | 'location_processing' | 'emergency_alerts' | 'contact_sharing';
  granted: boolean;
  version: string;
  createdAt?: unknown;
}

export interface AdminLog {
  logId: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface AbuseReport {
  reportId: string;
  reporterUid: string;
  category: 'Abuse / Suspicious Request' | 'Privacy Concern' | 'Feedback' | 'Donation Camp Inquiry';
  subject: string;
  description: string;
  targetRef: string;
  status: 'Open' | 'Reviewed' | 'Resolved';
  createdAt?: unknown;
}

export interface PlatformStats {
  registeredDonors: number;
  activeRequests: number;
  verifiedPartners: number;
  successfulConnections: number;
  updatedAt?: unknown;
}
