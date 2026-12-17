import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { formatBookingDate } from '../services/bookingService';
import { useBooking } from '../state/BookingContext';
import { useSiteShell } from '../state/SiteContentContext';
import styles from './BookingSuccessPage.module.css';

export function BookingSuccessPage() {
  const navigate = useNavigate();
  const { settings } = useSiteShell();
  const { confirmation, restoreConfirmationIfNeeded, resetBooking } = useBooking();
  const [checkingReceipt, setCheckingReceipt] = useState(!confirmation);

  const copy = settings.uiCopy;

  useEffect(() => {
    let active = true;
    if (confirmation) {
      setCheckingReceipt(false);
      return;
    }

    void restoreConfirmationIfNeeded().then((restored) => {
      if (!active) return;
      if (!restored) {
        navigate('/consulting', { replace: true });
      } else {
        setCheckingReceipt(false);
      }
    });

    return () => {
      active = false;
    };
  }, [confirmation, navigate, restoreConfirmationIfNeeded]);

  if (checkingReceipt || !confirmation) {
    return null;
  }

  const handleBookAnother = () => {
    resetBooking();
    navigate('/consulting');
  };

  return (
    <div className="page">
      <section className={styles.panel} aria-labelledby="booking-confirmed-title" role="status">
        <div className={styles.mark} aria-hidden="true">
          ✓
        </div>
        <div className="eyebrow">{settings.bookingSuccessEyebrow}</div>
        <h1 id="booking-confirmed-title" className={`page-title ${styles.title}`}>
          {settings.bookingSuccessTitle}
        </h1>
        <p className={`lead ${styles.leadCentered}`}>{settings.bookingSuccessLead}</p>

        <div className={styles.detailsCard}>
          <div className={styles.line}>
            <span>{copy.successRefLabel}</span>
            <strong>{confirmation.referenceCode}</strong>
          </div>
          <div className={styles.line}>
            <span>{copy.successNameLabel}</span>
            <strong>{confirmation.visitorName}</strong>
          </div>
          <div className={styles.line}>
            <span>{copy.successEmailLabel}</span>
            <strong>{confirmation.visitorEmail}</strong>
          </div>
          <div className={styles.line}>
            <span>{copy.successDateLabel}</span>
            <strong>{formatBookingDate(confirmation.bookingDate, false)}</strong>
          </div>
          <div className={styles.line}>
            <span>{copy.successTimeLabel}</span>
            <strong>{confirmation.slotLabel}</strong>
          </div>
          <div className={styles.line}>
            <span>{copy.successTopicLabel}</span>
            <strong>{confirmation.topic}</strong>
          </div>
          <div className={styles.line}>
            <span>{copy.successPaymentLabel}</span>
            <strong>
              {settings.consultingPaymentMethodValue} · {confirmation.feeDisplay}
            </strong>
          </div>
        </div>

        <div className={styles.actions}>
          <Button variant="primary" to="/account">
            View Profile &amp; Bookings
          </Button>
          <Button variant="secondary" onClick={handleBookAnother}>
            {copy.successBookAnotherBtn}
          </Button>
          <Button variant="quiet" to="/">
            {copy.successHomeBtn}
          </Button>
        </div>
      </section>
    </div>
  );
}
