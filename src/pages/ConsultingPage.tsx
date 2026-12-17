import { useEffect, useMemo, useState } from 'react';
import { BookingFlow } from '../components/consulting/BookingFlow';
import { Button } from '../components/ui/Button';
import { formatBookingDate } from '../services/bookingService';
import { useAuth } from '../state/AuthContext';
import { useBooking } from '../state/BookingContext';
import { useSiteShell } from '../state/SiteContentContext';
import styles from './ConsultingPage.module.css';

export function ConsultingPage() {
  const { settings } = useSiteShell();
  const { availability, availabilityStatus, ensureAvailabilityLoaded } = useBooking();
  const { isAuthenticated, user, openLoginModal } = useAuth();
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  useEffect(() => {
    ensureAvailabilityLoaded();
  }, [ensureAvailabilityLoaded]);

  useEffect(() => {
    if (!bookingModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setBookingModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bookingModalOpen]);

  const meta = availability?.sessionMeta;
  const nextOpenDay = useMemo(
    () => (availability?.availableDates ?? []).find((d) => d.availableCount > 0) ?? null,
    [availability]
  );

  return (
    <div className="page">
      <div className={styles.wrapper}>
        <div className="page-intro">
          <h1 className="page-title">{settings.consultingPageTitle}</h1>
          <p className="lead">{settings.consultingPageLead}</p>
        </div>

        <section className={styles.sessionCard} aria-label="1-on-1 Consultation details">
          <div className={styles.cardTop}>
            <span className="eyebrow">1-on-1 Advisory</span>
            <span className={styles.feeTag}>
              {meta?.feeDisplay ?? '₹999'}{' '}
              <small className={styles.feeNote}>{settings.consultingSummaryFeeNote}</small>
            </span>
          </div>

          <h2 className={styles.cardTitle}>
            {meta?.title || 'Book a focused consultation'}
          </h2>
          <p className={styles.cardDesc}>{settings.consultingSummarySubtitle}</p>

          <div className={styles.factsGrid}>
            <div className={styles.factItem}>
              <span className={styles.factLabel}>{settings.uiCopy.summaryFormatLabel}</span>
              <strong>{meta?.format ?? 'Online video session'}</strong>
            </div>
            <div className={styles.factItem}>
              <span className={styles.factLabel}>Next available slot</span>
              <strong>
                {availabilityStatus === 'loading'
                  ? 'Checking schedule...'
                  : nextOpenDay
                    ? `${formatBookingDate(nextOpenDay.date, false)} (${nextOpenDay.availableCount} open)`
                    : 'View calendar'}
              </strong>
            </div>
          </div>

          <div className={styles.ctaRow}>
            <Button variant="primary" onClick={() => setBookingModalOpen(true)}>
              Book a consultation
            </Button>
            <Button variant="secondary" onClick={() => openLoginModal()}>
              {isAuthenticated ? `My Profile (${user?.email})` : 'Profile & Bookings'}
            </Button>
          </div>
        </section>

        <p className={styles.disclaimer}>{settings.consultingSummaryDisclaimer}</p>
      </div>

      {bookingModalOpen ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setBookingModalOpen(false);
          }}
        >
          <div
            className={styles.modalDialog}
            role="dialog"
            aria-modal="true"
            aria-label="Book a consultation"
          >
            <div className={styles.modalHeader}>
              <div>
                <div className="eyebrow">1-on-1 Session</div>
                <h2 className={styles.modalTitle}>
                  {meta?.title || 'Book a consultation'}
                </h2>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setBookingModalOpen(false)}
                aria-label="Close booking dialog"
              >
                ✕
              </button>
            </div>

            <BookingFlow
              embeddedInModal
              onClose={() => setBookingModalOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
