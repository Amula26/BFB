import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthOverlayModal } from './components/auth/AuthOverlayModal';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { AboutPage } from './pages/AboutPage';
import { AdminBookingsPage } from './pages/AdminBookingsPage';
import { BookingSuccessPage } from './pages/BookingSuccessPage';
import { ConsultationAccountPage } from './pages/ConsultationAccountPage';
import { ConsultingPage } from './pages/ConsultingPage';
import { CoursesPage } from './pages/CoursesPage';
import { HomePage } from './pages/HomePage';
import { AuthProvider } from './state/AuthContext';
import { BookingProvider } from './state/BookingContext';
import {
  SiteContentProvider,
  useSiteShell,
  useSiteShellState,
} from './state/SiteContentContext';

function RouteScrollThemeAndMetaManager() {
  const { pathname } = useLocation();
  const { shell } = useSiteShellState();
  const previousPathRef = useRef(pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    if (previousPathRef.current !== pathname) {
      previousPathRef.current = pathname;
      requestAnimationFrame(() => {
        const mainEl = document.getElementById('main');
        mainEl?.focus({ preventScroll: true });
      });
    }

    if (!shell) return;
    const { settings, desktopNav } = shell;
    const brand = settings.brandName;
    const matchedNav = desktopNav.find((item) => item.to === pathname);

    if (pathname === '/') {
      document.title = `${brand} — ${settings.heroHeadlineLine1} ${settings.heroHeadlineLine2} ${settings.heroHeadlineLine3Prefix} ${settings.heroHighlightPill}`;
    } else if (pathname === '/booking/success') {
      document.title = `${settings.bookingSuccessTitle} — ${brand}`;
    } else if (pathname === '/account') {
      document.title = `Consultation Profile — ${brand}`;
    } else if (pathname.startsWith('/admin')) {
      document.title = `Founder Admin — ${brand}`;
    } else if (matchedNav) {
      document.title = `${matchedNav.label} — ${brand}`;
    } else {
      document.title = brand;
    }
  }, [pathname, shell]);

  useEffect(() => {
    if (!shell) return;
    const { themeTokens, themeColor, siteDescription, faviconAsset, uiCopy } = shell.settings;

    const rootStyle = document.documentElement.style;
    for (const [tokenName, tokenValue] of Object.entries(themeTokens)) {
      rootStyle.setProperty(tokenName, tokenValue);
    }

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta && themeColor) {
      themeMeta.setAttribute('content', themeColor);
    }

    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && siteDescription) {
      descMeta.setAttribute('content', siteDescription);
    }

    if (uiCopy.mediaBaseMode === 'supabase_storage' && faviconAsset?.publicUrl) {
      const faviconLink = document.querySelector('link[rel="icon"]');
      if (faviconLink) {
        faviconLink.setAttribute('href', faviconAsset.publicUrl);
      }
    }
  }, [shell]);

  return null;
}

function ReadyShell() {
  const { pathname } = useLocation();
  const { settings } = useSiteShell();
  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <>
      <div className="app-shell">
        <a className="skip-link" href="#main">
          {settings.uiCopy.skipToContent || 'Skip to content'}
        </a>

        {!isAdminRoute ? <Header /> : null}

        <main
          id="main"
          className={isAdminRoute ? undefined : 'container main-content'}
          tabIndex={-1}
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/consulting" element={<ConsultingPage />} />
            <Route path="/booking/success" element={<BookingSuccessPage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/courses/:courseSlug" element={<CoursesPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/account" element={<ConsultationAccountPage />} />
            <Route path="/login" element={<Navigate to="/account" replace />} />
            <Route path="/admin" element={<AdminBookingsPage initialTab="overview" />} />
            <Route path="/admin/bookings" element={<AdminBookingsPage initialTab="bookings" />} />
            <Route path="/admin/availability" element={<AdminBookingsPage initialTab="availability" />} />
            <Route path="/admin/courses" element={<AdminBookingsPage initialTab="courses" />} />
            <Route path="/admin/pages" element={<AdminBookingsPage initialTab="pages" />} />
            <Route path="/admin/profile" element={<AdminBookingsPage initialTab="account" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {!isAdminRoute ? <Footer /> : null}
      </div>
      <MobileBottomNav />
      <AuthOverlayModal />
    </>
  );
}

function AppShell() {
  const { status, errorMessage, reload } = useSiteShellState();

  if (status === 'loading') {
    return (
      <div
        className="container"
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
        }}
        role="status"
        aria-live="polite"
      >
        <p style={{ color: 'var(--color-muted, #AAAAAA)', fontSize: '15px', margin: 0 }}>
          Loading…
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        className="container"
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
          textAlign: 'center',
        }}
        role="alert"
      >
        <div style={{ maxWidth: '420px' }}>
          <h1 style={{ fontSize: '20px', marginBottom: '12px' }}>Unable to load content</h1>
          <p style={{ color: 'var(--color-muted, #AAAAAA)', fontSize: '14px', marginBottom: '20px' }}>
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={reload}
            style={{
              minHeight: '44px',
              padding: '0 20px',
              borderRadius: '10px',
              border: '1px solid var(--color-line, #303030)',
              backgroundColor: 'var(--color-brand, #E6122A)',
              color: '#ffffff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <BookingProvider>
      <ReadyShell />
    </BookingProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SiteContentProvider>
          <RouteScrollThemeAndMetaManager />
          <AppShell />
        </SiteContentProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
