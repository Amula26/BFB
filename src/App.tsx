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

const PAGE_TITLES: Record<string, string> = {
  '/': 'Build From BASE — Learn the foundations. Build with clarity.',
  '/consulting': 'Consulting — Build From BASE',
  '/booking/success': 'Booking Confirmed (Demo) — Build From BASE',
  '/courses': 'Free Course — Build From BASE',
  '/about': 'About Me — Build From BASE',
};

function RouteScrollAndTitleManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.title = PAGE_TITLES[pathname] ?? PAGE_TITLES['/'];
  }, [pathname]);

  return null;
}

function AppShell() {
  return (
    <>
      <div className="app-shell">
        <a className="skip-link" href="#main">
          Skip to content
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

export function App() {
  return (
    <BrowserRouter>
      <BookingProvider>
        <RouteScrollAndTitleManager />
        <AppShell />
      </BookingProvider>
    </BrowserRouter>
  );
}

export default App;
