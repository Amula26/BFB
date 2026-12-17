import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AccountSettingsPanel } from '../components/auth/AccountSettingsPanel';
import { BookingManagerPanel } from '../components/auth/BookingManagerPanel';
import { EmailOtpForm } from '../components/auth/EmailOtpForm';
import { Button } from '../components/ui/Button';
import { SectionFeedback } from '../components/ui/SectionFeedback';
import { useAuth } from '../state/AuthContext';
import { useSiteShell } from '../state/SiteContentContext';
import styles from './ConsultationAccountPage.module.css';

export function ConsultationAccountPage() {
  const location = useLocation();
  const justBookedRef = (location.state as { justBookedRef?: string } | null)?.justBookedRef;
  const { settings } = useSiteShell();
  const copy = settings.uiCopy;
  const {
    user,
    isLoading,
    isAuthenticated,
    dashboard,
    dashboardLoading,
    dashboardError,
    sessionExpiredNotice,
    refreshDashboard,
    signOut,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<'bookings' | 'account'>('bookings');

  if (isLoading) {
    return (
      <div className="page">
        <SectionFeedback mode="loading" message={copy.loadingApp} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="page">
        <div className={styles.loginBox}>
          {sessionExpiredNotice ? (
            <div
              role="status"
              style={{
                marginBottom: '12px',
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'var(--color-amber-soft)',
                border: '1px solid var(--color-amber-border)',
                color: 'var(--color-amber)',
                fontSize: '13.5px',
              }}
            >
              {sessionExpiredNotice}
            </div>
          ) : null}
          <EmailOtpForm
            shouldCreateUser={false}
            heading="Sign in to Consultation Profile"
            lead="Available only for users who have booked a 1-on-1 consultation. Enter your booking email ID to receive a 6-digit verification code."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className={styles.wrap}>
        <div className={styles.headerRow}>
          <div>
            <div className="eyebrow">Consultations</div>
            <h1 className="page-title" style={{ marginBottom: '4px' }}>
              Consultation Profile
            </h1>
            <p className="lead" style={{ margin: 0 }}>
              {dashboard?.profile.email || user?.email}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => void signOut()}>
              {copy.accountSignOutBtn || 'Sign out'}
            </Button>
          </div>
        </div>

        {justBookedRef ? (
          <div
            role="status"
            style={{
              marginBottom: '16px',
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#6ee7b7',
              fontSize: '14px',
            }}
          >
            Payment verified and booking <strong>{justBookedRef}</strong> confirmed. You can view,
            edit notes, reschedule, or cancel below.
          </div>
        ) : null}

        {dashboardLoading && !dashboard ? (
          <SectionFeedback mode="loading" message={copy.loadingApp} />
        ) : dashboardError && !dashboard ? (
          <SectionFeedback
            mode="error"
            message={dashboardError}
            retryLabel={copy.errorRetry}
            onRetry={() => void refreshDashboard()}
          />
        ) : dashboard ? (
          <>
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
                Bookings ({dashboard.bookings.length})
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
              <Link
                to="/consulting"
                className={styles.tabBtn}
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
              >
                Book new session
              </Link>
            </div>

            {activeTab === 'bookings' ? (
              <BookingManagerPanel
                bookings={dashboard.bookings}
                notifications={dashboard.notifications ?? []}
                unreadNotificationCount={dashboard.unreadNotificationCount ?? 0}
                cutoffHours={dashboard.bookingPolicy.cancellationCutoffHours}
                maxReschedules={dashboard.bookingPolicy.maxReschedulesPerBooking}
                onCloseOverlay={() => {}}
              />
            ) : (
              <AccountSettingsPanel profile={dashboard.profile} />
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
