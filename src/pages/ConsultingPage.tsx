import { useEffect } from 'react';
import { BookingFlow } from '../components/consulting/BookingFlow';
import { BookingSummary } from '../components/consulting/BookingSummary';
import { useBooking } from '../state/BookingContext';
import { useSiteShell } from '../state/SiteContentContext';
import styles from './ConsultingPage.module.css';

export function ConsultingPage() {
  const { settings } = useSiteShell();
  const { values, ensureAvailabilityLoaded } = useBooking();

  useEffect(() => {
    ensureAvailabilityLoaded();
  }, [ensureAvailabilityLoaded]);

  return (
    <div className="page">
      <div className="page-intro">
        <h1 className="page-title">{settings.consultingPageTitle}</h1>
        <p className="lead">{settings.consultingPageLead}</p>
      </div>

      <div className={styles.layout}>
        <BookingFlow />
        <BookingSummary date={values.date} time={values.time} />
      </div>
    </div>
  );
}
