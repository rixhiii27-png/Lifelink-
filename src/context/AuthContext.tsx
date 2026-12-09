import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase/config';
import type { DonorProfile, PartnerOrganisation, UserAccount } from '../types/lifelink';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  userAccount: UserAccount | null;
  donorProfile: DonorProfile | null;
  ownedPartner: PartnerOrganisation | null;
  isAdmin: boolean;
  unreadNotifications: number;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [donorProfile, setDonorProfile] = useState<DonorProfile | null>(null);
  const [ownedPartner, setOwnedPartner] = useState<PartnerOrganisation | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const syncUserRecords = async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const isBootstrappedAdmin =
      Boolean(firebaseUser.emailVerified) &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    try {
      // Check /admins/{uid}
      let adminDocExists = false;
      try {
        const adminSnap = await getDoc(doc(db, 'admins', uid));
        adminDocExists = adminSnap.exists();
      } catch {
        adminDocExists = false;
      }

      const resolvedAdmin = isBootstrappedAdmin || adminDocExists;
      setIsAdmin(resolvedAdmin);

      // Ensure users/{uid} exists
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        const newAccount = {
          uid,
          displayName: (firebaseUser.displayName || 'LifeLink Member').slice(0, 100),
          email: (firebaseUser.email || '').slice(0, 160),
          role: 'user' as const,
          mobile: '',
          mobileVerified: false,
          language: 'en' as const,
          suspended: false,
          deletionRequested: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newAccount);
        setUserAccount(newAccount);
      } else {
        setUserAccount(userSnap.data() as UserAccount);
      }

      // Fetch donor profile if registered
      const donorSnap = await getDoc(doc(db, 'donor_profiles', uid));
      setDonorProfile(donorSnap.exists() ? (donorSnap.data() as DonorProfile) : null);

      // Fetch partner org owned by user if any
      const partnerSnap = await getDoc(doc(db, 'partners', `partner_${uid}`));
      setOwnedPartner(partnerSnap.exists() ? (partnerSnap.data() as PartnerOrganisation) : null);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await syncUserRecords(firebaseUser);
        } catch (e) {
          console.error('Error syncing user profile:', e);
        }
      } else {
        setUserAccount(null);
        setDonorProfile(null);
        setOwnedPartner(null);
        setIsAdmin(false);
        setUnreadNotifications(0);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Subscribe to unread notifications for signed-in user
  useEffect(() => {
    if (!authReady || !user?.uid) {
      setUnreadNotifications(0);
      return;
    }
    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      where('read', '==', false),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setUnreadNotifications(snap.size);
      },
      (err) => {
        console.warn('Notifications listener error:', err.message);
      }
    );
    return unsub;
  }, [authReady, user?.uid]);

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      await syncUserRecords(auth.currentUser);
    }
  };

  const getIdToken = async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        userAccount,
        donorProfile,
        ownedPartner,
        isAdmin,
        unreadNotifications,
        loginWithGoogle,
        logout,
        refreshProfile,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
