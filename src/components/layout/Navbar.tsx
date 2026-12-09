import { useState } from 'react';
import { Bell, Menu, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import type { LanguageCode } from '../../types/lifelink';

export type AppRoute =
  | '/'
  | '/register-donor'
  | '/login'
  | '/request-blood'
  | '/blood-banks'
  | '/dashboard/donor'
  | '/dashboard/requester'
  | '/track-request'
  | '/dashboard/hospital'
  | '/dashboard/admin'
  | '/about'
  | '/how-it-works'
  | '/faq'
  | '/privacy'
  | '/terms';

interface NavbarProps {
  route: AppRoute;
  navigate: (to: AppRoute) => void;
}

export function Navbar({ route, navigate }: NavbarProps) {
  const { user, isAdmin, donorProfile, ownedPartner, unreadNotifications, logout } = useAuth();
  const { t, lang, setLang } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryDashboardRoute: AppRoute = isAdmin
    ? '/dashboard/admin'
    : ownedPartner
      ? '/dashboard/hospital'
      : donorProfile
        ? '/dashboard/donor'
        : '/dashboard/requester';

  const handleNav = (to: AppRoute) => {
    setMobileOpen(false);
    navigate(to);
  };

  const navLinkClass = (target: AppRoute) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b ${
      route === target
        ? 'text-white border-[#E5383B]'
        : 'text-[#D3D3D3] border-transparent hover:text-white hover:border-white/30'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B090A]/96">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="inline-flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5383B]"
          aria-label="LifeLink Home"
        >
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="7" fill="#660708" />
            <path
              d="M14 5.5C14 5.5 8 12.2 8 16.4C8 19.7 10.7 22.5 14 22.5C17.3 22.5 20 19.7 20 16.4C20 12.2 14 5.5 14 5.5Z"
              fill="#E5383B"
            />
            <path
              d="M11 16.5H13.2L14.2 14.3L15.4 18.2L16.3 16.5H17.6"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight text-white">LifeLink</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary Navigation">
          <button type="button" onClick={() => handleNav('/')} className={navLinkClass('/')}>
            {t.nav.home}
          </button>
          <button
            type="button"
            onClick={() => handleNav('/how-it-works')}
            className={navLinkClass('/how-it-works')}
          >
            {t.nav.howItWorks}
          </button>
          <button
            type="button"
            onClick={() => handleNav('/blood-banks')}
            className={navLinkClass('/blood-banks')}
          >
            {t.nav.bloodBanks}
          </button>
          <button
            type="button"
            onClick={() => handleNav('/register-donor')}
            className={navLinkClass('/register-donor')}
          >
            {t.nav.becomeDonor}
          </button>
          <button
            type="button"
            onClick={() => handleNav('/track-request')}
            className={navLinkClass('/track-request')}
          >
            {t.nav.trackRequest}
          </button>
          {user ? (
            <button
              type="button"
              onClick={() => handleNav(primaryDashboardRoute)}
              className={`${navLinkClass(primaryDashboardRoute)} inline-flex items-center gap-1.5`}
            >
              <span>{t.nav.dashboard}</span>
              {unreadNotifications > 0 && (
                <span className="font-mono-num text-xs text-[#E5383B]">({unreadNotifications})</span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('/login')}
              className={navLinkClass('/login')}
            >
              {t.nav.login}
            </button>
          )}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => handleNav('/request-blood')}
            className="ll-btn-primary inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl px-4.5 py-2 text-sm font-semibold text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {t.nav.requestBlood}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#161A1D] text-white lg:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#161A1D] px-4 pb-6 pt-4 lg:hidden">
          <div className="flex flex-col gap-1">
            {(
              [
                ['/', t.nav.home],
                ['/how-it-works', t.nav.howItWorks],
                ['/blood-banks', t.nav.bloodBanks],
                ['/register-donor', t.nav.becomeDonor],
                ['/track-request', t.nav.trackRequest],
                ['/about', 'About Us'],
                ['/faq', 'FAQ'],
              ] as Array<[AppRoute, string]>
            ).map(([path, label]) => (
              <button
                key={path}
                type="button"
                onClick={() => handleNav(path)}
                className={`flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium ${
                  route === path ? 'bg-[#660708]/60 text-white' : 'text-[#D3D3D3] hover:bg-white/5'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4 border-t border-white/10 pt-4">
            {user ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleNav('/dashboard/donor')}
                  className="flex min-h-[44px] items-center justify-between rounded-lg bg-[#0B090A] px-3 text-sm font-medium text-white"
                >
                  <span>Donor Dashboard</span>
                  {unreadNotifications > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#E5383B]">
                      <Bell className="h-3.5 w-3.5" /> {unreadNotifications}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/dashboard/requester')}
                  className="flex min-h-[44px] items-center rounded-lg bg-[#0B090A] px-3 text-sm font-medium text-white"
                >
                  Requester Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/dashboard/hospital')}
                  className="flex min-h-[44px] items-center rounded-lg bg-[#0B090A] px-3 text-sm font-medium text-white"
                >
                  Hospital &amp; Blood Centre Portal
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleNav('/dashboard/admin')}
                    className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#660708] px-3 text-sm font-semibold text-white"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    Admin Verification Console
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    handleNav('/');
                  }}
                  className="flex min-h-[44px] items-center rounded-lg border border-white/15 px-3 text-sm text-[#B1A7A6]"
                >
                  {t.nav.logout}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('/login')}
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/20 bg-[#0B090A] text-sm font-semibold text-white"
              >
                {t.nav.login}
              </button>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-xs text-[#B1A7A6]">Language</span>
              <div className="flex items-center gap-1">
                {(
                  [
                    ['en', 'EN'],
                    ['kn', 'ಕನ್ನಡ'],
                    ['hi', 'हिन्दी'],
                  ] as Array<[LanguageCode, string]>
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                      lang === code ? 'bg-[#BA181B] text-white' : 'bg-[#0B090A] text-[#D3D3D3]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
