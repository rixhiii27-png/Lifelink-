import { useState } from 'react';
import { AlertCircle, CheckCircle2, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppRoute } from '../components/layout/Navbar';

export function LoginPage({ navigate }: { navigate: (to: AppRoute) => void }) {
  const { user, isAdmin, donorProfile, ownedPartner, loginWithGoogle, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete sign-in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-white/12 bg-[#161A1D] p-8">
        <h1 className="font-display text-3xl font-bold text-white">Sign in to LifeLink</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#B1A7A6]">
          Authenticate securely with Firebase Authentication to register as a voluntary donor, submit or track blood
          requests, or access your hospital partner or administrator portal.
        </p>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#E5383B]/45 bg-[#660708]/35 p-3.5 text-sm text-white">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5383B]" />
            <span>{error}</span>
          </div>
        )}

        {user ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-lg border border-white/12 bg-[#0B090A] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <CheckCircle2 className="h-4 w-4 text-[#E5383B]" />
                <span>Signed in as {user.displayName || user.email}</span>
              </div>
              <p className="mt-1 font-mono-num text-xs text-[#B1A7A6]">{user.email}</p>
              <p className="mt-2 text-xs text-[#D3D3D3]">
                Verified Email: {user.emailVerified ? 'Yes' : 'No'} · Role Access:{' '}
                {isAdmin ? 'Administrator' : ownedPartner ? 'Partner Organisation' : donorProfile ? 'Voluntary Donor' : 'Member'}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => navigate(donorProfile ? '/dashboard/donor' : '/register-donor')}
                className="min-h-[44px] rounded-lg bg-[#BA181B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E5383B]"
              >
                {donorProfile ? 'Open Donor Dashboard' : 'Complete Donor Registration'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/requester')}
                className="min-h-[44px] rounded-lg border border-white/20 bg-[#0B090A] px-4 py-2.5 text-sm font-semibold text-white hover:border-white/40"
              >
                Requester Dashboard
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/hospital')}
                className="min-h-[44px] rounded-lg border border-white/20 bg-[#0B090A] px-4 py-2.5 text-sm font-semibold text-white hover:border-white/40"
              >
                Hospital &amp; Blood Centre Portal
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/admin')}
                  className="min-h-[44px] rounded-lg border border-[#E5383B]/50 bg-[#660708]/60 px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#660708]"
                >
                  Open Admin Console
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void logout()}
              className="text-sm text-[#B1A7A6] underline underline-offset-4 hover:text-white"
            >
              Sign out of this account
            </button>
          </div>
        ) : (
          <div className="mt-7 space-y-6">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGoogleSignIn()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#BA181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E5383B] disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Signing in...' : 'Continue with Google (Verified Account)'}</span>
            </button>

            <div className="rounded-lg border border-white/10 bg-[#0B090A] p-4 text-xs leading-relaxed text-[#B1A7A6]">
              <div className="flex items-center gap-2 font-semibold text-[#D3D3D3]">
                <ShieldCheck className="h-4 w-4 text-[#E5383B]" />
                <span>Authentication Provider Status</span>
              </div>
              <p className="mt-2">
                Google Sign-In is provisioned and active immediately with verified email claims for zero-trust Firestore
                access. SMS Phone OTP (India +91) and Email/Password sign-in can additionally be enabled in the Firebase
                Console under Authentication → Sign-in method (documented in README.md).
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
