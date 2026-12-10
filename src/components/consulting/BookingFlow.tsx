import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BOOKING_STEPS, CONSULTING_TOPICS } from '../../data/consulting';
import {
  getAvailableDateBounds,
  validateBookingDetails,
  type BookingDetailsErrors,
  type BookingStage,
} from '../../services/bookingService';
import { useBooking } from '../../state/BookingContext';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { Stepper } from '../ui/Stepper';
import { TimeSlotSelector } from './TimeSlotSelector';
import styles from './BookingFlow.module.css';

export function BookingFlow() {
  const navigate = useNavigate();
  const flowCardRef = useRef<HTMLElement>(null);
  const { stage, values, setStage, updateValues, completeDemoBooking } = useBooking();
  const [detailsErrors, setDetailsErrors] = useState<BookingDetailsErrors>({});
  const [agreeChecked, setAgreeChecked] = useState(false);
  const [agreeError, setAgreeError] = useState('');

  const dateBounds = useMemo(() => getAvailableDateBounds(10), []);

  const goToStage = (nextStage: BookingStage) => {
    setStage(nextStage);
    requestAnimationFrame(() => {
      const el = flowCardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < 84 || rect.top > window.innerHeight * 0.6) {
        el.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    });
  };

  const handleDateChange = (nextDate: string) => {
    updateValues({ date: nextDate, time: '' });
  };

  const handleStep1Continue = () => {
    if (!values.date || !values.time) return;
    goToStage(2);
  };

  const handleStep2Submit = (event: FormEvent) => {
    event.preventDefault();
    const errors = validateBookingDetails(values);
    setDetailsErrors(errors);
    if (Object.keys(errors).length > 0) {
      const firstInvalid = Object.keys(errors)[0];
      const fieldIdMap: Record<string, string> = {
        name: 'bookName',
        email: 'bookEmail',
        topic: 'bookTopic',
        reference: 'bookReference',
      };
      const el = document.getElementById(fieldIdMap[firstInvalid]);
      el?.focus();
      return;
    }
    updateValues({
      name: values.name.trim(),
      email: values.email.trim(),
      challenge: values.challenge.trim(),
      goal: values.goal.trim(),
      reference: values.reference.trim(),
    });
    goToStage(3);
  };

  const handleStep3Complete = () => {
    if (!agreeChecked) {
      setAgreeError('Please confirm that you understand this is a prototype simulation.');
      document.getElementById('bookingAgree')?.focus();
      return;
    }
    setAgreeError('');
    completeDemoBooking();
    navigate('/booking/success');
  };

  return (
    <section
      ref={flowCardRef}
      className={styles.flowCard}
      aria-label="Consultation booking steps"
    >
      <Stepper steps={BOOKING_STEPS} currentStep={stage} />

      {stage === 1 ? (
        <div>
          <h3 className={styles.stepTitle}>Select an available date</h3>

          <FormField
            id="bookingDate"
            label="Preferred date"
            helpText="Mock availability for prototype testing. Times are illustrative, not live calendar slots."
          >
            {(props) => (
              <input
                {...props}
                type="date"
                min={dateBounds.min}
                max={dateBounds.max}
                value={values.date}
                onChange={(e) => handleDateChange(e.target.value)}
              />
            )}
          </FormField>

          <TimeSlotSelector
            selectedSlot={values.time}
            disabled={!values.date}
            onSelect={(slot) => updateValues({ time: slot })}
          />

          <Button
            variant="primary"
            fullWidth
            disabled={!values.date || !values.time}
            onClick={handleStep1Continue}
          >
            Continue to details →
          </Button>
        </div>
      ) : null}

      {stage === 2 ? (
        <form onSubmit={handleStep2Submit} noValidate>
          <h3 className={styles.stepTitle}>Your details</h3>
          <p className={styles.stepIntro}>
            Tell us who is booking and what you would like to discuss.
          </p>

          <FormField id="bookName" label="Full name" error={detailsErrors.name}>
            {(props) => (
              <input
                {...props}
                type="text"
                autoComplete="name"
                placeholder="Your name"
                required
                value={values.name}
                onChange={(e) => {
                  updateValues({ name: e.target.value });
                  if (detailsErrors.name) {
                    setDetailsErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
              />
            )}
          </FormField>

          <FormField id="bookEmail" label="Email address" error={detailsErrors.email}>
            {(props) => (
              <input
                {...props}
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                value={values.email}
                onChange={(e) => {
                  updateValues({ email: e.target.value });
                  if (detailsErrors.email) {
                    setDetailsErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
              />
            )}
          </FormField>

          <FormField
            id="bookTopic"
            label="What would you like to discuss?"
            error={detailsErrors.topic}
          >
            {(props) => (
              <select
                {...props}
                required
                value={values.topic}
                onChange={(e) => {
                  updateValues({ topic: e.target.value });
                  if (detailsErrors.topic) {
                    setDetailsErrors((prev) => ({ ...prev, topic: undefined }));
                  }
                }}
              >
                <option value="">Select a topic</option>
                {CONSULTING_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            )}
          </FormField>

          <FormField
            id="bookChallenge"
            label="Briefly describe your current challenge"
            optional
            isTextarea
          >
            {(props) => (
              <textarea
                {...props}
                placeholder="What are you working on?"
                value={values.challenge}
                onChange={(e) => updateValues({ challenge: e.target.value })}
              />
            )}
          </FormField>

          <FormField
            id="bookGoal"
            label="What would you like to achieve in this session?"
            optional
            isTextarea
          >
            {(props) => (
              <textarea
                {...props}
                placeholder="What would make this conversation useful?"
                value={values.goal}
                onChange={(e) => updateValues({ goal: e.target.value })}
              />
            )}
          </FormField>

          <FormField
            id="bookReference"
            label="Reference link"
            optional
            error={detailsErrors.reference}
          >
            {(props) => (
              <input
                {...props}
                type="url"
                placeholder="https://"
                value={values.reference}
                onChange={(e) => {
                  updateValues({ reference: e.target.value });
                  if (detailsErrors.reference) {
                    setDetailsErrors((prev) => ({ ...prev, reference: undefined }));
                  }
                }}
              />
            )}
          </FormField>

          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => goToStage(1)}>
              ← Back
            </Button>
            <Button variant="primary" type="submit">
              Continue to payment →
            </Button>
          </div>
        </form>
      ) : null}

      {stage === 3 ? (
        <div>
          <h3 className={styles.stepTitle}>Review and payment</h3>

          <div className={styles.summaryList}>
            <div className={styles.summaryLine}>
              <span>Consultation fee</span>
              <strong>₹999</strong>
            </div>
            <div className={styles.summaryLine}>
              <span>Payment method</span>
              <strong>Demo checkout</strong>
            </div>
          </div>

          <div className={styles.demoBanner} role="note">
            Demo payment only. Clicking “Complete demo booking” simulates a successful payment and
            creates a local confirmation reference. No money is collected.
          </div>

          <label className={styles.agreeLabel} htmlFor="bookingAgree">
            <input
              id="bookingAgree"
              type="checkbox"
              className={styles.agreeCheckbox}
              checked={agreeChecked}
              aria-invalid={Boolean(agreeError)}
              aria-describedby={agreeError ? 'bookingAgree-error' : undefined}
              onChange={(e) => {
                setAgreeChecked(e.target.checked);
                if (e.target.checked) setAgreeError('');
              }}
            />
            <span>
              I have reviewed my booking details and understand this is a prototype simulation.
            </span>
          </label>

          {agreeError ? (
            <span id="bookingAgree-error" className={styles.agreeError} role="alert">
              {agreeError}
            </span>
          ) : null}

          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => goToStage(2)}>
              ← Back
            </Button>
            <Button variant="primary" onClick={handleStep3Complete}>
              Complete demo booking · ₹999
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
