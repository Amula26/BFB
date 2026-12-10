import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  generateDemoBookingReference,
  type BookingFormValues,
  type BookingStage,
} from '../services/bookingService';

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
  bookingId: string;
  setStage: (stage: BookingStage) => void;
  updateValues: (patch: Partial<BookingFormValues>) => void;
  completeDemoBooking: () => string;
  resetBooking: () => void;
}

const BookingContext = createContext<BookingContextValue | null>(null);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<BookingStage>(1);
  const [values, setValues] = useState<BookingFormValues>(INITIAL_BOOKING_VALUES);
  const [bookingId, setBookingId] = useState('');

  const updateValues = (patch: Partial<BookingFormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }));
  };

  const completeDemoBooking = () => {
    const id = generateDemoBookingReference();
    setBookingId(id);
    return id;
  };

  const resetBooking = () => {
    setValues(INITIAL_BOOKING_VALUES);
    setStage(1);
    setBookingId('');
  };

  return (
    <BookingContext.Provider
      value={{
        stage,
        values,
        bookingId,
        setStage,
        updateValues,
        completeDemoBooking,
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
