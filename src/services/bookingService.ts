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

export function getAvailableDateBounds(dayCount = 10): { min: string; max: string } {
  const formatDate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const first = new Date();
  first.setHours(12, 0, 0, 0);
  first.setDate(first.getDate() + 1);

  const last = new Date(first);
  last.setDate(first.getDate() + (dayCount - 1));

  return { min: formatDate(first), max: formatDate(last) };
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

export function generateDemoBookingReference(): string {
  return `BFB-DEMO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
