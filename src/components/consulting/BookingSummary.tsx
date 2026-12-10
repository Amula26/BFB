import { CONSULTING_SESSION_META } from '../../data/consulting';
import { formatBookingDate } from '../../services/bookingService';
import styles from './BookingSummary.module.css';

interface BookingSummaryProps {
  date: string;
  time: string;
}

export function BookingSummary({ date, time }: BookingSummaryProps) {
  return (
    <aside className={styles.card} aria-label="Consultation summary">
      <h3 className={styles.title}>{CONSULTING_SESSION_META.title}</h3>
      <p className={styles.subtitle}>{CONSULTING_SESSION_META.subtitle}</p>

      <div className={styles.lines}>
        <div className={styles.line}>
          <span>Date</span>
          <strong>{formatBookingDate(date)}</strong>
        </div>
        <div className={styles.line}>
          <span>Time</span>
          <strong>{time || 'Not selected'}</strong>
        </div>
        <div className={styles.line}>
          <span>Format</span>
          <strong>{CONSULTING_SESSION_META.format}</strong>
        </div>
        <div className={styles.line}>
          <span>Fee</span>
          <strong>
            {CONSULTING_SESSION_META.feeDisplay}{' '}
            <small className="muted">{CONSULTING_SESSION_META.feeNote}</small>
          </strong>
        </div>
      </div>

      <p className={styles.note}>{CONSULTING_SESSION_META.disclaimer}</p>
    </aside>
  );
}
