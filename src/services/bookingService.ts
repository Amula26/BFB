import { invokeEdgeFunction, supabase } from '../lib/supabaseClient';

export interface BookingFormValues {
  date: string;
  time: string;
  name: string;
  email: string;
  topic: string;
  challenge: string;
  goal: string;
  reference: string;
  payment: 'card';
}

export type BookingStage = 1 | 2 | 3;

export interface BookingDetailsErrors {
  name?: string;
  email?: string;
  topic?: string;
  reference?: string;
}

export interface ConsultationSessionMeta {
  title: string;
  format: string;
  timezone: string;
  slotDurationMinutes: number;
  bookingWindowDays: number;
  feePaise: number;
  feeDisplay: string;
  currency: string;
  holdMinutes: number;
  paymentMode: 'demo_verified' | 'razorpay_test' | 'razorpay_live';
}

export interface AvailabilitySlot {
  slotTime: string;
  label: string;
  isPopular: boolean;
  isAvailable: boolean;
  reason?: 'booked' | 'blocked';
}

export interface AvailabilityResponse {
  sessionMeta: ConsultationSessionMeta;
  dateBounds: { min: string; max: string };
  availableDates: Array<{ date: string; availableCount: number }>;
  slotsByDate: Record<string, AvailabilitySlot[]>;
}

export interface BookingConfirmation {
  referenceCode: string;
  bookingDate: string;
  slotTime: string;
  slotLabel: string;
  visitorName: string;
  visitorEmail: string;
  topic: string;
  challenge: string;
  goal: string;
  referenceUrl: string | null;
  feePaise: number;
  feeDisplay: string;
  currency: string;
  status: string;
  confirmedAt: string | null;
}

interface CreateBookingResponse {
  referenceCode: string;
  lookupToken: string;
  bookingDate: string;
  slotTime: string;
  slotLabel: string;
  feePaise: number;
  feeDisplay: string;
  currency: string;
  holdExpiresAt: string;
  paymentMode: 'demo_verified' | 'razorpay_test' | 'razorpay_live';
  provider: 'demo' | 'razorpay';
  providerOrderId: string;
  razorpayKeyId?: string;
}

interface VerifyPaymentResponse {
  outcome: string;
  paymentMode: string;
  autoLoginStatus?:
    | 'issued'
    | 'already_signed_in'
    | 'otp_required_existing_demo'
    | 'not_eligible';
  autoLogin?: {
    tokenHash: string;
    email: string;
  };
  booking: BookingConfirmation | null;
}

export interface CreateAndVerifyResult {
  confirmation: BookingConfirmation;
  autoSignedIn: boolean;
  autoLoginStatus?: VerifyPaymentResponse['autoLoginStatus'];
}

interface LookupConfirmationResponse {
  paymentMode: string;
  booking: BookingConfirmation;
}

const CONFIRMATION_STORAGE_KEY = 'bfb_last_booking_receipt_v1';

export function saveConfirmationReceipt(referenceCode: string, lookupToken: string) {
  try {
    sessionStorage.setItem(
      CONFIRMATION_STORAGE_KEY,
      JSON.stringify({ referenceCode, lookupToken })
    );
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

export function loadConfirmationReceipt(): { referenceCode: string; lookupToken: string } | null {
  try {
    const raw = sessionStorage.getItem(CONFIRMATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { referenceCode?: string; lookupToken?: string };
    if (parsed.referenceCode && parsed.lookupToken) {
      return {
        referenceCode: parsed.referenceCode,
        lookupToken: parsed.lookupToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearConfirmationReceipt() {
  try {
    sessionStorage.removeItem(CONFIRMATION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function formatBookingDate(dateStr: string, includeWeekday = true): string {
  if (!dateStr) return 'Choose a date';
  const parsed = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Choose a date';
  return parsed.toLocaleDateString('en-IN', {
    ...(includeWeekday ? { weekday: 'long' } : {}),
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function validateBookingDetails(values: BookingFormValues): BookingDetailsErrors {
  const errors: BookingDetailsErrors = {};

  if (!values.name.trim()) {
    errors.name = 'Enter your full name so we know who is booking.';
  }

  const email = values.email.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    errors.email = 'Enter a valid email address (for example, you@example.com).';
  }

  if (!values.topic.trim()) {
    errors.topic = 'Select a consultation topic to continue.';
  }

  const ref = values.reference.trim();
  if (ref) {
    try {
      const url = new URL(ref);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        errors.reference = 'Enter a full web address starting with https:// or http://.';
      }
    } catch {
      errors.reference = 'Enter a valid link starting with https:// (or leave this field blank).';
    }
  }

  return errors;
}

export async function fetchAvailability(): Promise<AvailabilityResponse> {
  return invokeEdgeFunction<AvailabilityResponse>('get-availability', { method: 'GET' });
}

export async function createAndVerifyConsultationBooking(
  values: BookingFormValues,
  accessToken?: string
): Promise<CreateAndVerifyResult> {
  const created = await invokeEdgeFunction<CreateBookingResponse>('create-booking', {
    method: 'POST',
    bearerToken: accessToken,
    body: {
      bookingDate: values.date,
      slotTime: values.time,
      visitorName: values.name.trim(),
      visitorEmail: values.email.trim(),
      topic: values.topic.trim(),
      challenge: values.challenge.trim(),
      goal: values.goal.trim(),
      referenceUrl: values.reference.trim(),
      privacyAccepted: true,
    },
  });

  if (created.paymentMode !== 'demo_verified') {
    throw new Error(
      'Live Razorpay checkout is enabled on the backend; Razorpay modal keys must be completed in checkout before confirming.'
    );
  }

  const verified = await invokeEdgeFunction<VerifyPaymentResponse>('verify-payment', {
    method: 'POST',
    bearerToken: accessToken,
    body: {
      referenceCode: created.referenceCode,
      lookupToken: created.lookupToken,
      providerOrderId: created.providerOrderId,
    },
  });

  if (!verified.booking) {
    throw new Error('Booking was reserved, but confirmation details could not be loaded.');
  }

  saveConfirmationReceipt(created.referenceCode, created.lookupToken);

  let autoSignedIn = Boolean(accessToken && verified.autoLoginStatus === 'already_signed_in');
  if (verified.autoLogin?.tokenHash) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: verified.autoLogin.tokenHash,
      type: 'magiclink',
    });
    if (!error && data?.session) {
      autoSignedIn = true;
    }
  }

  return {
    confirmation: verified.booking,
    autoSignedIn,
    autoLoginStatus: verified.autoLoginStatus,
  };
}

export async function fetchBookingConfirmation(
  referenceCode: string,
  lookupToken: string
): Promise<BookingConfirmation> {
  const data = await invokeEdgeFunction<LookupConfirmationResponse>('get-booking-confirmation', {
    method: 'POST',
    body: { referenceCode, lookupToken },
  });
  return data.booking;
}
