import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { EdgeFunctionError } from '../../lib/supabaseClient';
import {
  validateBookingDetails,
  type AvailabilitySlot,
  type BookingDetailsErrors,
  type BookingStage,
} from '../../services/bookingService';
import { useBooking } from '../../state/BookingContext';
import { useConsultingContent, useSiteShell } from '../../state/SiteContentContext';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { SectionFeedback } from '../ui/SectionFeedback';
import { Stepper } from '../ui/Stepper';
import { TimeSlotSelector } from './TimeSlotSelector';
import styles from './BookingFlow.module.css';

export function BookingFlow() {
  const navigate = useNavigate();
  const flowCardRef = useRef<HTMLElement>(null);
  const { settings } = useSiteShell();
  const { data: consultingData, status: consultingStatus, error: consultingError, reload } =
    useConsultingContent();
  const {
    stage,
    values,
    availability,
    availabilityStatus,
    availabilityError,
    submitting,
    submitError,
    setStage,
    updateValues,
    refreshAvailability,
    submitBooking,
    clearSubmitError,
  } = useBooking();

  const [detailsErrors, setDetailsErrors] = useState<BookingDetailsErrors>({});
  const [agreeChecked, setAgreeChecked] = useState(false);
  const [agreeError, setAgreeError] = useState('');

  const copy = settings.uiCopy;
  const dateBounds = availability?.dateBounds;
  const sessionMeta = availability?.sessionMeta;

  const slotsForSelectedDate: AvailabilitySlot[] = useMemo(() => {
    if (!availability) return [];
    if (values.date && availability.slotsByDate[values.date]) {
      return availability.slotsByDate[values.date];
    }
    const firstDateKey = availability.availableDates[0]?.date;
    return firstDateKey ? availability.slotsByDate[firstDateKey] ?? [] : [];
  }, [availability, values.date]);

  if (consultingStatus === 'loading' || consultingStatus === 'idle') {
    return (
      <section className={styles.flowCard} aria-label="Consultation booking steps">
        <SectionFeedback mode="loading" message={copy.loadingApp} />
      </section>
    );
  }

  if (consultingStatus === 'error' || !consultingData) {
    return (
      <section className={styles.flowCard} aria-label="Consultation booking steps">
        <SectionFeedback
          mode="error"
          message={consultingError || copy.errorHeading}
          retryLabel={copy.errorRetry}
          onRetry={reload}
        />
      </section>
    );
  }

  const goToStage = (nextStage: BookingStage) => {
    clearSubmitError();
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

  const handleStep3Complete = async () => {
    if (!agreeChecked) {
      setAgreeError(copy.bookingAgreeRequiredError);
      document.getElementById('bookingAgree')?.focus();
      return;
    }
    setAgreeError('');

    try {
      await submitBooking();
      navigate('/booking/success');
    } catch (err) {
      if (
        err instanceof EdgeFunctionError &&
        (err.code === 'SLOT_ALREADY_TAKEN' || err.code === 'SLOT_NOT_AVAILABLE')
      ) {
        updateValues({ time: '' });
      }
    }
  };

  return (
    <section
      ref={flowCardRef}
      className={styles.flowCard}
      aria-label="Consultation booking steps"
    >
      <Stepper steps={consultingData.bookingSteps} currentStep={stage} />

      {availabilityStatus === 'error' ? (
        <div className={styles.demoBanner} role="alert">
          <p style={{ margin: '0 0 12px' }}>
            {availabilityError || copy.bookingAvailabilityErrorFallback}
          </p>
          <Button variant="secondary" onClick={() => void refreshAvailability()}>
            {copy.bookingRetryAvailabilityBtn}
          </Button>
        </div>
      ) : null}

      {stage === 1 ? (
        <div>
          <h3 className={styles.stepTitle}>{settings.consultingStep1Title}</h3>

          <FormField
            id="bookingDate"
            label={settings.consultingDateLabel}
            helpText={settings.consultingDateHelp}
          >
            {(props) => (
              <input
                {...props}
                type="date"
                min={dateBounds?.min}
                max={dateBounds?.max}
                disabled={availabilityStatus === 'loading' || !dateBounds}
                value={values.date}
                onChange={(e) => handleDateChange(e.target.value)}
              />
            )}
          </FormField>

          <TimeSlotSelector
            heading={settings.consultingSlotsHeading}
            hintText={settings.consultingSlotsHint}
            slots={slotsForSelectedDate}
            selectedSlot={values.time}
            loading={availabilityStatus === 'loading'}
            disabled={!values.date || availabilityStatus !== 'ready'}
            uiCopy={copy}
            onSelect={(slot) => updateValues({ time: slot })}
          />

          <Button
            variant="primary"
            fullWidth
            disabled={!values.date || !values.time || availabilityStatus !== 'ready'}
            onClick={handleStep1Continue}
          >
            {settings.consultingStep1Cta}
          </Button>
        </div>
      ) : null}

      {stage === 2 ? (
        <form onSubmit={handleStep2Submit} noValidate>
          <h3 className={styles.stepTitle}>{settings.consultingStep2Title}</h3>
          <p className={styles.stepIntro}>{settings.consultingStep2Intro}</p>

          <FormField
            id="bookName"
            label={copy.bookingNameLabel}
            optionalTag={copy.fieldOptionalTag}
            error={detailsErrors.name}
          >
            {(props) => (
              <input
                {...props}
                type="text"
                autoComplete="name"
                placeholder={copy.bookingNamePlaceholder}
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

          <FormField
            id="bookEmail"
            label={copy.bookingEmailLabel}
            optionalTag={copy.fieldOptionalTag}
            error={detailsErrors.email}
          >
            {(props) => (
              <input
                {...props}
                type="email"
                autoComplete="email"
                placeholder={copy.bookingEmailPlaceholder}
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
            label={copy.bookingTopicLabel}
            optionalTag={copy.fieldOptionalTag}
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
                <option value="">{copy.bookingTopicPlaceholder}</option>
                {consultingData.consultingTopics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            )}
          </FormField>

          <FormField
            id="bookChallenge"
            label={copy.bookingChallengeLabel}
            optional
            optionalTag={copy.fieldOptionalTag}
            isTextarea
          >
            {(props) => (
              <textarea
                {...props}
                placeholder={copy.bookingChallengePlaceholder}
                value={values.challenge}
                onChange={(e) => updateValues({ challenge: e.target.value })}
              />
            )}
          </FormField>

          <FormField
            id="bookGoal"
            label={copy.bookingGoalLabel}
            optional
            optionalTag={copy.fieldOptionalTag}
            isTextarea
          >
            {(props) => (
              <textarea
                {...props}
                placeholder={copy.bookingGoalPlaceholder}
                value={values.goal}
                onChange={(e) => updateValues({ goal: e.target.value })}
              />
            )}
          </FormField>

          <FormField
            id="bookReference"
            label={copy.bookingReferenceLabel}
            optional
            optionalTag={copy.fieldOptionalTag}
            error={detailsErrors.reference}
          >
            {(props) => (
              <input
                {...props}
                type="url"
                placeholder={copy.bookingReferencePlaceholder}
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
              {copy.bookingBackBtn}
            </Button>
            <Button variant="primary" type="submit">
              {copy.bookingToPaymentBtn}
            </Button>
          </div>
        </form>
      ) : null}

      {stage === 3 ? (
        <div>
          <h3 className={styles.stepTitle}>{settings.consultingStep3Title}</h3>

          <div className={styles.summaryList}>
            <div className={styles.summaryLine}>
              <span>{settings.consultingFeeLabel}</span>
              <strong>{sessionMeta?.feeDisplay ?? '—'}</strong>
            </div>
            <div className={styles.summaryLine}>
              <span>{settings.consultingPaymentMethodLabel}</span>
              <strong>{settings.consultingPaymentMethodValue}</strong>
            </div>
          </div>

          <div className={styles.demoBanner} role="note">
            {settings.consultingDemoBanner}
          </div>

          {submitError ? (
            <div className={styles.agreeError} role="alert" style={{ marginBottom: '12px' }}>
              {submitError}
            </div>
          ) : null}

          <label className={styles.agreeLabel} htmlFor="bookingAgree">
            <input
              id="bookingAgree"
              type="checkbox"
              className={styles.agreeCheckbox}
              checked={agreeChecked}
              disabled={submitting}
              aria-invalid={Boolean(agreeError)}
              aria-describedby={agreeError ? 'bookingAgree-error' : undefined}
              onChange={(e) => {
                setAgreeChecked(e.target.checked);
                if (e.target.checked) setAgreeError('');
              }}
            />
            <span>{settings.consultingAgreeLabel}</span>
          </label>

          {agreeError ? (
            <span id="bookingAgree-error" className={styles.agreeError} role="alert">
              {agreeError}
            </span>
          ) : null}

          <div className={styles.actions}>
            <Button variant="secondary" disabled={submitting} onClick={() => goToStage(2)}>
              {copy.bookingBackBtn}
            </Button>
            <Button variant="primary" disabled={submitting} onClick={() => void handleStep3Complete()}>
              {submitting
                ? copy.bookingConfirmingBtn
                : `${settings.consultingConfirmCtaPrefix} · ${sessionMeta?.feeDisplay ?? ''}`}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
