import { formatBookingDate } from '../../services/bookingService';
import { useBooking } from '../../state/BookingContext';
import { useSiteShell } from '../../state/SiteContentContext';
import styles from './BookingSummary.module.css';

interface BookingSummaryProps {
  date: string;
  time: string;
}

export function BookingSummary({ date, time }: BookingSummaryProps) {
  const { settings } = useSiteShell();
  const { availability } = useBooking();

  const meta = availability?.sessionMeta;
  const copy = settings.uiCopy;

  return (
    <aside className={styles.card} aria-label="Consultation summary">
      <h3 className={styles.title}>{meta?.title ?? ''}</h3>
      <p className={styles.subtitle}>{settings.consultingSummarySubtitle}</p>

      <div className={styles.lines}>
        <div className={styles.line}>
          <span>{copy.summaryDateLabel}</span>
          <strong>{formatBookingDate(date)}</strong>
        </div>
        <div className={styles.line}>
          <span>{copy.summaryTimeLabel}</span>
          <strong>{time || copy.summaryTimeEmpty}</strong>
        </div>
        <div className={styles.line}>
          <span>{copy.summaryFormatLabel}</span>
          <strong>{meta?.format ?? '—'}</strong>
        </div>
        <div className={styles.line}>
          <span>{copy.summaryFeeLabel}</span>
          <strong>
            {meta?.feeDisplay ?? '—'}{' '}
            <small className="muted">{settings.consultingSummaryFeeNote}</small>
          </strong>
        </div>
      </div>

      <p className={styles.note}>{settings.consultingSummaryDisclaimer}</p>
    </aside>
  );
}
