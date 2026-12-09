import React, { Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { Navbar, type AppRoute } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ThreeDLoadingScreen } from './components/ui/ThreeDLoadingScreen';
import { HomePage } from './pages/HomePage';

const LoginPage = React.lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterDonorPage = React.lazy(() =>
  import('./pages/RegisterDonorPage').then((m) => ({ default: m.RegisterDonorPage }))
);
const RequestBloodPage = React.lazy(() =>
  import('./pages/RequestBloodPage').then((m) => ({ default: m.RequestBloodPage }))
);
const BloodBanksPage = React.lazy(() =>
  import('./pages/BloodBanksPage').then((m) => ({ default: m.BloodBanksPage }))
);
const DonorDashboardPage = React.lazy(() =>
  import('./pages/DonorDashboardPage').then((m) => ({ default: m.DonorDashboardPage }))
);
const RequesterDashboardPage = React.lazy(() =>
  import('./pages/RequesterDashboardPage').then((m) => ({ default: m.RequesterDashboardPage }))
);
const HospitalDashboardPage = React.lazy(() =>
  import('./pages/HospitalDashboardPage').then((m) => ({ default: m.HospitalDashboardPage }))
);
const AdminDashboardPage = React.lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AboutUsPage = React.lazy(() =>
  import('./pages/StaticContentPages').then((m) => ({ default: m.AboutUsPage }))
);
const HowItWorksPage = React.lazy(() =>
  import('./pages/StaticContentPages').then((m) => ({ default: m.HowItWorksPage }))
);
const FaqPage = React.lazy(() =>
  import('./pages/StaticContentPages').then((m) => ({ default: m.FaqPage }))
);
const PrivacyPolicyPage = React.lazy(() =>
  import('./pages/StaticContentPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = React.lazy(() =>
  import('./pages/StaticContentPages').then((m) => ({ default: m.TermsPage }))
);

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/register-donor',
  '/login',
  '/request-blood',
  '/blood-banks',
  '/dashboard/donor',
  '/dashboard/requester',
  '/track-request',
  '/dashboard/hospital',
  '/dashboard/admin',
  '/about',
  '/how-it-works',
  '/faq',
  '/privacy',
  '/terms',
];

function resolveInitialRoute(): AppRoute {
  const path = window.location.pathname as AppRoute;
  return VALID_ROUTES.includes(path) ? path : '/';
}

function RouteFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="ll-surface animate-pulse rounded-2xl p-8">
        <div className="h-3 w-32 rounded bg-white/10" />
        <div className="mt-4 h-7 w-64 rounded bg-white/15" />
        <div className="mt-3 h-4 w-2/3 rounded bg-white/8" />
      </div>
    </div>
  );
}

function LifeLinkRouter() {
  const [route, setRoute] = useState<AppRoute>(resolveInitialRoute);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const onPopState = () => setRoute(resolveInitialRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: AppRoute) => {
    if (to !== route) {
      window.history.pushState({}, '', to);
      setRoute(to);
    }
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const renderPage = () => {
    switch (route) {
      case '/':
        return <HomePage navigate={navigate} />;
      case '/register-donor':
        return <RegisterDonorPage navigate={navigate} />;
      case '/login':
        return <LoginPage navigate={navigate} />;
      case '/request-blood':
        return <RequestBloodPage navigate={navigate} />;
      case '/blood-banks':
        return <BloodBanksPage navigate={navigate} />;
      case '/dashboard/donor':
        return <DonorDashboardPage navigate={navigate} />;
      case '/dashboard/requester':
        return <RequesterDashboardPage navigate={navigate} mode="dashboard" />;
      case '/track-request':
        return <RequesterDashboardPage navigate={navigate} mode="track" />;
      case '/dashboard/hospital':
        return <HospitalDashboardPage />;
      case '/dashboard/admin':
        return <AdminDashboardPage />;
      case '/about':
        return <AboutUsPage />;
      case '/how-it-works':
        return <HowItWorksPage navigate={navigate} />;
      case '/faq':
        return <FaqPage />;
      case '/privacy':
        return <PrivacyPolicyPage />;
      case '/terms':
        return <TermsPage />;
      default:
        return <HomePage navigate={navigate} />;
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B090A] text-white">
      <ThreeDLoadingScreen />
      <Navbar route={route} navigate={navigate} />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <Suspense fallback={<RouteFallback />}>{renderPage()}</Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer navigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <LifeLinkRouter />
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
