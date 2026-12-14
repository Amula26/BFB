import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { AboutPage } from './pages/AboutPage';
import { BookingSuccessPage } from './pages/BookingSuccessPage';
import { ConsultingPage } from './pages/ConsultingPage';
import { CoursesPage } from './pages/CoursesPage';
import { HomePage } from './pages/HomePage';
import { BookingProvider } from './state/BookingContext';
import {
  SiteContentProvider,
  useSiteShell,
  useSiteShellState,
} from './state/SiteContentContext';

function RouteScrollThemeAndMetaManager() {
  const { pathname } = useLocation();
  const { shell } = useSiteShellState();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });

    if (!shell) return;
    const { settings, desktopNav } = shell;
    const brand = settings.brandName;
    const matchedNav = desktopNav.find((item) => item.to === pathname);

    if (pathname === '/') {
      document.title = `${brand} — ${settings.heroHeadlineLine1} ${settings.heroHeadlineLine2} ${settings.heroHeadlineLine3Prefix} ${settings.heroHighlightPill}`;
    } else if (pathname === '/booking/success') {
      document.title = `${settings.bookingSuccessTitle} — ${brand}`;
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
  const { settings } = useSiteShell();

  return (
    <>
      <div className="app-shell">
        <a className="skip-link" href="#main">
          {settings.uiCopy.skipToContent || 'Skip to content'}
        </a>

        <Header />

        <main id="main" className="container main-content" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/consulting" element={<ConsultingPage />} />
            <Route path="/booking/success" element={<BookingSuccessPage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <Footer />
      </div>
      <MobileBottomNav />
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
      <SiteContentProvider>
        <RouteScrollThemeAndMetaManager />
        <AppShell />
      </SiteContentProvider>
    </BrowserRouter>
  );
}

export default App;
