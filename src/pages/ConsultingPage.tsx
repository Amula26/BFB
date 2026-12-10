import { BookingFlow } from '../components/consulting/BookingFlow';
import { BookingSummary } from '../components/consulting/BookingSummary';
import { useBooking } from '../state/BookingContext';
import styles from './ConsultingPage.module.css';

export function ConsultingPage() {
  const { values } = useBooking();

  return (
    <div className="page">
      <div className="page-intro">
        <h1 className="page-title">Book a consultation.</h1>
        <p className="lead">
          Choose an available time, share your preparation notes and complete the booking in one
          simple flow.
        </p>
      </div>

      <div className={styles.layout}>
        <BookingFlow />
        <BookingSummary date={values.date} time={values.time} />
      </div>
    </div>
  );
}
