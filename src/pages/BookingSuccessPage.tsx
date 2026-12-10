import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { formatBookingDate } from '../services/bookingService';
import { useBooking } from '../state/BookingContext';
import styles from './BookingSuccessPage.module.css';

export function BookingSuccessPage() {
  const navigate = useNavigate();
  const { bookingId, values, resetBooking } = useBooking();

  useEffect(() => {
    if (!bookingId) {
      navigate('/consulting', { replace: true });
    }
  }, [bookingId, navigate]);

  if (!bookingId) {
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
        <div className="eyebrow">Booking confirmed · Demo</div>
        <h1 id="booking-confirmed-title" className={`page-title ${styles.title}`}>
          Your booking is confirmed.
        </h1>
        <p className={`lead ${styles.leadCentered}`}>
          Your mock booking has been completed successfully. This is a simulated confirmation, not a
          real appointment or payment.
        </p>

        <div className={styles.detailsCard}>
          <div className={styles.line}>
            <span>Booking reference</span>
            <strong>{bookingId}</strong>
          </div>
          <div className={styles.line}>
            <span>Name</span>
            <strong>{values.name}</strong>
          </div>
          <div className={styles.line}>
            <span>Email</span>
            <strong>{values.email}</strong>
          </div>
          <div className={styles.line}>
            <span>Date</span>
            <strong>{formatBookingDate(values.date, false)}</strong>
          </div>
          <div className={styles.line}>
            <span>Time</span>
            <strong>{values.time}</strong>
          </div>
          <div className={styles.line}>
            <span>Topic</span>
            <strong>{values.topic}</strong>
          </div>
          <div className={styles.line}>
            <span>Payment</span>
            <strong>Demo payment · ₹999</strong>
          </div>
        </div>

        <div className={styles.actions}>
          <Button variant="primary" to="/">
            Back to homepage
          </Button>
          <Button variant="secondary" onClick={handleBookAnother}>
            Book another session
          </Button>
        </div>
      </section>
    </div>
  );
}
