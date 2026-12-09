import { useLanguage } from '../../context/LanguageContext';
import type { LanguageCode } from '../../types/lifelink';
import type { AppRoute } from './Navbar';

interface FooterProps {
  navigate: (to: AppRoute) => void;
}

export function Footer({ navigate }: FooterProps) {
  const { t, lang, setLang } = useLanguage();

  return (
    <footer className="border-t border-white/10 bg-[#0B090A] text-[#D3D3D3]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <p className="font-display text-lg font-bold text-white">LifeLink</p>
            <p className="mt-2 text-sm text-[#B1A7A6]">{t.footer.tagline}</p>
            <p className="mt-4 text-xs leading-relaxed text-[#B1A7A6]">{t.footer.emergencyLine}</p>

            <div className="mt-5 flex items-center gap-1.5">
              {(
                [
                  ['en', 'English'],
                  ['kn', 'ಕನ್ನಡ'],
                  ['hi', 'हिन्दी'],
                ] as Array<[LanguageCode, string]>
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    lang === code
                      ? 'border-[#E5383B] bg-[#660708] text-white'
                      : 'border-white/12 bg-[#161A1D] text-[#D3D3D3] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-white">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('/request-blood')} className="hover:text-white">
                  Request Blood
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/register-donor')} className="hover:text-white">
                  Register as Donor
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/blood-banks')} className="hover:text-white">
                  Find Blood Banks
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/track-request')} className="hover:text-white">
                  Track Request Status
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-white">Portals</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('/dashboard/donor')} className="hover:text-white">
                  Donor Dashboard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/dashboard/requester')} className="hover:text-white">
                  Requester Dashboard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/dashboard/hospital')} className="hover:text-white">
                  Hospital &amp; Blood Centre Portal
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/dashboard/admin')} className="hover:text-white">
                  Admin Console
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-white">Trust &amp; Legal</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('/how-it-works')} className="hover:text-white">
                  How It Works
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/about')} className="hover:text-white">
                  About Us &amp; Report Abuse
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/faq')} className="hover:text-white">
                  Frequently Asked Questions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/privacy')} className="hover:text-white">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/terms')} className="hover:text-white">
                  Terms and Conditions
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-white/10 pt-6 text-xs text-[#B1A7A6]">
          <p>{t.medicalBanner}</p>
          <p className="mt-3">{t.footer.rights}</p>
        </div>
      </div>
    </footer>
  );
}
