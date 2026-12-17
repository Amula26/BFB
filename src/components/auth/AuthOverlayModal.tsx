import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../state/AuthContext';
import { useSiteShell } from '../../state/SiteContentContext';
import { SectionFeedback } from '../ui/SectionFeedback';
import { AccountSettingsPanel } from './AccountSettingsPanel';
import { BookingManagerPanel } from './BookingManagerPanel';
import { EmailOtpForm } from './EmailOtpForm';
import styles from './AuthOverlayModal.module.css';

function SignedInConsultationDashboard({ onClose }: { onClose: () => void }) {
  const { settings } = useSiteShell();
  const copy = settings.uiCopy;
  const {
    dashboard,
    dashboardLoading,
    dashboardError,
    refreshDashboard,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'bookings' | 'account'>('bookings');

  if (dashboardLoading && !dashboard) {
    return <SectionFeedback mode="loading" message={copy.loadingApp} />;
  }

  if (dashboardError && !dashboard) {
    return (
      <SectionFeedback
        mode="error"
        message={dashboardError}
        retryLabel={copy.errorRetry}
        onRetry={() => void refreshDashboard()}
      />
    );
  }

  if (!dashboard) return null;

  const bookings = dashboard.bookings;

  return (
    <div>
      <div className={styles.tabBar} role="tablist" aria-label="Consultation profile sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bookings'}
          className={`${styles.tabBtn} ${activeTab === 'bookings' ? styles.tabBtnActive : ''}`}
          onClick={() => {
            setActiveTab('bookings');
            void refreshDashboard();
          }}
        >
          Bookings ({bookings.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'account'}
          className={`${styles.tabBtn} ${activeTab === 'account' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('account')}
        >
          Profile
        </button>
      </div>

      {activeTab === 'bookings' ? (
        <BookingManagerPanel
          bookings={bookings}
          notifications={dashboard.notifications ?? []}
          unreadNotificationCount={dashboard.unreadNotificationCount ?? 0}
          cutoffHours={dashboard.bookingPolicy.cancellationCutoffHours}
          maxReschedules={dashboard.bookingPolicy.maxReschedulesPerBooking}
          onCloseOverlay={onClose}
        />
      ) : null}

      {activeTab === 'account' ? (
        <AccountSettingsPanel profile={dashboard.profile} />
      ) : null}
    </div>
  );
}

export function AuthOverlayModal() {
  const { settings } = useSiteShell();
  const copy = settings.uiCopy;
  const {
    user,
    isAuthenticated,
    dashboard,
    sessionExpiredNotice,
    loginModalOpen,
    loginModalPrefillEmail,
    closeLoginModal,
    signOut,
  } = useAuth();

  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const dialogRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!loginModalOpen) {
      setOtpStep('email');
      if (previousFocusRef.current) {
        previousFocusRef.current.focus({ preventScroll: true });
        previousFocusRef.current = null;
      }
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      const container = dialogRef.current;
      if (!container) return;
      const focusable = container.querySelector<HTMLElement>(
        'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      focusable?.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeLoginModal();
        return;
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [loginModalOpen, closeLoginModal]);

  if (!loginModalOpen) {
    return null;
  }

  const modalTitle = isAuthenticated
    ? 'Consultation Profile'
    : otpStep === 'code'
      ? 'Enter 6-digit verification code'
      : 'Sign in to Profile';

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeLoginModal();
        }
      }}
    >
      <section
        ref={dialogRef}
        className={`${styles.dialog} ${isAuthenticated ? styles.dialogDashboard : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-overlay-title"
      >
        <div className={styles.header}>
          <div className={styles.headerMeta}>
            <h2 id="auth-overlay-title" className={styles.title}>
              {modalTitle}
            </h2>
            {isAuthenticated ? (
              <span className={styles.userEmail}>
                {dashboard?.profile.email || user?.email}
              </span>
            ) : null}
          </div>

          <div className={styles.headerActions}>
            {isAuthenticated ? (
              <button
                type="button"
                className={styles.signOutBtn}
                onClick={() => {
                  void signOut();
                  setOtpStep('email');
                }}
              >
                {copy.accountSignOutBtn || 'Sign out'}
              </button>
            ) : null}

            <button
              type="button"
              className={styles.closeBtn}
              aria-label="Close overlay"
              onClick={closeLoginModal}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className={styles.body}>
          {!isAuthenticated ? (
            <>
              {sessionExpiredNotice ? (
                <div
                  role="status"
                  style={{
                    marginBottom: '12px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--color-amber-soft)',
                    border: '1px solid var(--color-amber-border)',
                    color: 'var(--color-amber)',
                    fontSize: '13px',
                  }}
                >
                  {sessionExpiredNotice}
                </div>
              ) : null}
              <EmailOtpForm
                initialEmail={loginModalPrefillEmail}
                shouldCreateUser={false}
                lead="For clients who have booked a 1-on-1 consultation. Enter your booking email ID to receive a 6-digit verification code."
                onStepChange={setOtpStep}
              />
            </>
          ) : (
            <SignedInConsultationDashboard onClose={closeLoginModal} />
          )}
        </div>
      </section>
    </div>
  );
}
