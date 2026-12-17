import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import {
  clearConfirmationReceipt,
  createAndVerifyConsultationBooking,
  fetchAvailability,
  fetchBookingConfirmation,
  loadConfirmationReceipt,
  type AvailabilityResponse,
  type BookingConfirmation,
  type BookingFormValues,
  type BookingStage,
  type CreateAndVerifyResult,
} from '../services/bookingService';
import { useAuth } from './AuthContext';

const INITIAL_BOOKING_VALUES: BookingFormValues = {
  date: '',
  time: '',
  name: '',
  email: '',
  topic: '',
  challenge: '',
  goal: '',
  reference: '',
  payment: 'card',
};

interface BookingContextValue {
  stage: BookingStage;
  values: BookingFormValues;
  confirmation: BookingConfirmation | null;
  availability: AvailabilityResponse | null;
  availabilityStatus: 'idle' | 'loading' | 'ready' | 'error';
  availabilityError: string | null;
  submitting: boolean;
  submitError: string | null;
  setStage: (stage: BookingStage) => void;
  updateValues: (patch: Partial<BookingFormValues>) => void;
  ensureAvailabilityLoaded: () => void;
  refreshAvailability: () => Promise<void>;
  submitBooking: () => Promise<CreateAndVerifyResult>;
  restoreConfirmationIfNeeded: () => Promise<BookingConfirmation | null>;
  clearSubmitError: () => void;
  resetBooking: () => void;
}

const BookingContext = createContext<BookingContextValue | null>(null);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<BookingStage>(1);
  const [values, setValues] = useState<BookingFormValues>(INITIAL_BOOKING_VALUES);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [availabilityStatus, setAvailabilityStatus] = useState<
    'idle' | 'loading' | 'ready' | 'error'
  >('idle');
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { session, refreshDashboard } = useAuth();

  const refreshAvailability = useCallback(async () => {
    setAvailabilityStatus('loading');
    setAvailabilityError(null);
    try {
      const data = await fetchAvailability();
      setAvailability(data);
      setAvailabilityStatus('ready');
    } catch (err) {
      setAvailabilityError(
        err instanceof Error ? err.message : 'Unable to load consultation availability.'
      );
      setAvailabilityStatus('error');
    }
  }, []);

  const ensureAvailabilityLoaded = useCallback(() => {
    if (availabilityStatus === 'idle') {
      void refreshAvailability();
    }
  }, [availabilityStatus, refreshAvailability]);

  const updateValues = (patch: Partial<BookingFormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }));
  };

  const clearSubmitError = () => {
    setSubmitError(null);
  };

  const submitBooking = async (): Promise<CreateAndVerifyResult> => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await createAndVerifyConsultationBooking(values, session?.access_token);
      setConfirmation(result.confirmation);
      void refreshAvailability();
      void refreshDashboard();
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not complete booking.';
      setSubmitError(msg);
      void refreshAvailability();
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  const restoreConfirmationIfNeeded = useCallback(async (): Promise<BookingConfirmation | null> => {
    if (confirmation) return confirmation;
    const saved = loadConfirmationReceipt();
    if (!saved) return null;
    try {
      const loaded = await fetchBookingConfirmation(saved.referenceCode, saved.lookupToken);
      setConfirmation(loaded);
      return loaded;
    } catch {
      clearConfirmationReceipt();
      return null;
    }
  }, [confirmation]);

  const resetBooking = () => {
    clearConfirmationReceipt();
    setValues(INITIAL_BOOKING_VALUES);
    setStage(1);
    setConfirmation(null);
    setSubmitError(null);
    void refreshAvailability();
  };

  return (
    <BookingContext.Provider
      value={{
        stage,
        values,
        confirmation,
        availability,
        availabilityStatus,
        availabilityError,
        submitting,
        submitError,
        setStage,
        updateValues,
        ensureAvailabilityLoaded,
        refreshAvailability,
        submitBooking,
        restoreConfirmationIfNeeded,
        clearSubmitError,
        resetBooking,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) {
    throw new Error('useBooking must be used inside a BookingProvider');
  }
  return ctx;
}
