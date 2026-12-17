import { adminSupabase, invokeEdgeFunction, supabase } from '../lib/supabaseClient';

export interface LearnerProfile {
  userId: string;
  email: string;
  displayName: string;
  contactPhone: string;
  contactNote: string;
}

export interface BookingEventItem {
  id: number;
  eventType: string;
  actorType: string;
  note: string;
  createdAt: string;
}

export interface UserRescheduleRequest {
  id: number;
  bookingId: number;
  initiatedBy: 'admin' | 'user';
  fromBookingDate: string;
  fromSlotTime: string;
  fromSlotLabel: string;
  proposedBookingDate: string;
  proposedDateLabel: string;
  proposedSlotTime: string;
  proposedSlotLabel: string;
  proposedSlotStartUtc: string;
  reason: string;
  status: string;
  respondedBy: string | null;
  responseNote: string;
  respondedAt: string | null;
  createdAt: string;
}

export interface BookingRefundInfo {
  status: 'refund_pending' | 'refunded';
  provider: string;
  amountDisplay: string;
  providerRefundId: string | null;
  initiatedAt: string | null;
  refundedAt: string | null;
  reason: string;
}

export interface UserBookingNotification {
  id: number;
  bookingId: number;
  notificationType: string;
  severity: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message: string;
  metadata: Record<string, unknown>;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface LearnerBookingItem {
  id: number;
  referenceCode: string;
  bookingDate: string;
  slotTime: string;
  slotLabel: string;
  slotStartUtc: string;
  slotEndUtc: string;
  visitorName: string;
  visitorEmail: string;
  topic: string;
  challenge: string;
  goal: string;
  referenceUrl: string | null;
  feeDisplay: string;
  status: string;
  rescheduleCount: number;
  lastRescheduledAt: string | null;
  cancellationReason: string;
  cancelledBy: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  paymentProvider: string;
  paymentStatus: string;
  refundInfo?: BookingRefundInfo | null;
  pendingRescheduleRequest?: UserRescheduleRequest | null;
  rescheduleHistory?: UserRescheduleRequest[];
  canEditDetails: boolean;
  canReschedule: boolean;
  canCancel: boolean;
  events: BookingEventItem[];
}

export interface LearnerDashboardResponse {
  profile: LearnerProfile;
  bookingPolicy: {
    cancellationCutoffHours: number;
    maxReschedulesPerBooking: number;
  };
  notifications?: UserBookingNotification[];
  unreadNotificationCount?: number;
  bookings: LearnerBookingItem[];
}

export async function sendEmailOtp(
  email: string,
  options: { shouldCreateUser?: boolean } = {}
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const { error } = await supabase.auth.signInWithOtp({
    email: normalized,
    options: {
      shouldCreateUser: options.shouldCreateUser ?? false,
    },
  });

  if (error) {
    const rawMsg = (error.message || '').toLowerCase();
    const code = (error as { code?: string }).code?.toLowerCase() || '';

    if (
      code === 'otp_disabled' ||
      code === 'user_not_found' ||
      rawMsg.includes('signups not allowed') ||
      rawMsg.includes('user not found')
    ) {
      throw new Error(
        'No consultation booking account found for this email. Book a 1-on-1 consultation first to enable Profile access.'
      );
    }

    if (
      code === 'over_email_send_rate_limit' ||
      rawMsg.includes('rate limit') ||
      rawMsg.includes('too many requests') ||
      error.status === 429
    ) {
      throw new Error(
        'Too many verification code requests right now. Please wait a minute and try again.'
      );
    }

    if (code === 'email_address_not_authorized') {
      throw new Error(
        'This email cannot receive verification codes on the default mailer until custom SMTP is enabled.'
      );
    }

    throw new Error(error.message || 'Unable to send 6-digit verification code.');
  }
}

export async function verifyEmailOtp(email: string, token: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const cleanedCode = token.replace(/\D/g, '').slice(0, 6);
  if (cleanedCode.length !== 6) {
    throw new Error('Enter the 6-digit numeric code sent to your email.');
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: normalized,
    token: cleanedCode,
    type: 'email',
  });

  if (error || !data?.session) {
    const msg = (error?.message || '').toLowerCase();
    const code = ((error as { code?: string } | null)?.code || '').toLowerCase();

    if (code === 'otp_expired' || msg.includes('expired')) {
      throw new Error(
        'This verification code has expired. Click Resend code to receive a fresh 6-digit code.'
      );
    }

    if (code === 'otp_disabled' || msg.includes('invalid') || msg.includes('token')) {
      throw new Error('Incorrect verification code. Check the 6 digits and try again.');
    }

    throw new Error(error?.message || 'Unable to verify this 6-digit code. Please try again.');
  }
}

export function resolveFounderLoginEmail(identity: string): string {
  const cleaned = identity.trim();
  const defaultFounderEmail =
    (import.meta.env.VITE_FOUNDER_LOGIN_EMAIL as string | undefined)?.trim() || 'admin@bfb.com';
  if (!cleaned || cleaned.toLowerCase() === 'admin') {
    return defaultFounderEmail.toLowerCase();
  }
  return cleaned.toLowerCase();
}

export async function signInFounderWithPassword(
  identity: string,
  password: string
): Promise<void> {
  const email = resolveFounderLoginEmail(identity);
  if (!password) {
    throw new Error('Enter your administrator password.');
  }

  const { data, error } = await adminSupabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data?.session) {
    const rawMsg = (error?.message || '').toLowerCase();
    const code = ((error as { code?: string } | null)?.code || '').toLowerCase();
    if (code === 'email_not_confirmed' || rawMsg.includes('email not confirmed')) {
      throw new Error(
        'Administrator account email is not confirmed yet in Supabase Auth.'
      );
    }
    if (rawMsg.includes('invalid login credentials') || rawMsg.includes('invalid')) {
      throw new Error('Invalid administrator name/email or password.');
    }
    throw new Error(error?.message || 'Unable to sign in with password.');
  }
}

export async function signOutFounderAdmin(): Promise<void> {
  const { error } = await adminSupabase.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Unable to sign out administrator session.');
  }
}

export async function signOutAccount(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Unable to sign out.');
  }
}

export async function fetchLearnerDashboard(
  accessToken: string
): Promise<LearnerDashboardResponse> {
  return invokeEdgeFunction<LearnerDashboardResponse>('learner-dashboard', {
    method: 'POST',
    body: {},
    bearerToken: accessToken,
  });
}

export async function updateLearnerProfile(
  accessToken: string,
  payload: { displayName: string; contactPhone: string; contactNote: string }
): Promise<LearnerProfile> {
  const res = await invokeEdgeFunction<{ profile: LearnerProfile }>('manage-account', {
    method: 'POST',
    body: { action: 'update_profile', ...payload },
    bearerToken: accessToken,
  });
  return res.profile;
}

export async function deleteLearnerAccount(
  accessToken: string,
  reason = ''
): Promise<{ deleted: boolean; retainedBookingsAnonymised: number }> {
  return invokeEdgeFunction<{ deleted: boolean; retainedBookingsAnonymised: number }>(
    'manage-account',
    {
      method: 'POST',
      body: { action: 'delete_account', reason },
      bearerToken: accessToken,
    }
  );
}

export async function rescheduleBooking(
  accessToken: string,
  bookingId: number,
  newBookingDate: string,
  newSlotTime: string,
  reason = ''
): Promise<void> {
  await invokeEdgeFunction('manage-booking', {
    method: 'POST',
    body: { action: 'request_reschedule', bookingId, newBookingDate, newSlotTime, reason },
    bearerToken: accessToken,
  });
}

export async function acceptRescheduleProposal(
  accessToken: string,
  bookingId: number,
  requestId: number,
  note = ''
): Promise<void> {
  await invokeEdgeFunction('manage-booking', {
    method: 'POST',
    body: { action: 'accept_reschedule', bookingId, requestId, note },
    bearerToken: accessToken,
  });
}

export async function withdrawRescheduleRequest(
  accessToken: string,
  bookingId: number
): Promise<void> {
  await invokeEdgeFunction('manage-booking', {
    method: 'POST',
    body: { action: 'withdraw_reschedule', bookingId },
    bearerToken: accessToken,
  });
}

export async function markUserNotificationsRead(
  accessToken: string,
  notificationId?: number
): Promise<void> {
  await invokeEdgeFunction('manage-booking', {
    method: 'POST',
    body: {
      action: 'mark_notifications_read',
      ...(notificationId ? { notificationId } : {}),
    },
    bearerToken: accessToken,
  });
}

export async function cancelBooking(
  accessToken: string,
  bookingId: number,
  reason = ''
): Promise<{ booking: { status: string; refundStatus?: string; refundAmountDisplay?: string } }> {
  return invokeEdgeFunction<{
    booking: { status: string; refundStatus?: string; refundAmountDisplay?: string };
  }>('manage-booking', {
    method: 'POST',
    body: { action: 'cancel', bookingId, reason },
    bearerToken: accessToken,
  });
}

export async function updateBookingDetails(
  accessToken: string,
  bookingId: number,
  details: {
    visitorName: string;
    topic: string;
    challenge: string;
    goal: string;
    referenceUrl: string;
  }
): Promise<void> {
  await invokeEdgeFunction('manage-booking', {
    method: 'POST',
    body: { action: 'update_details', bookingId, ...details },
    bearerToken: accessToken,
  });
}
