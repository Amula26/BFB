import { invokeEdgeFunction } from '../lib/supabaseClient';

export type AdminRole = 'founder';

export interface RescheduleRequestItem {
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
  status: 'pending' | 'accepted' | 'declined' | 'countered' | 'superseded' | 'cancelled' | 'expired';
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

export interface BookingNotificationItem {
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

export interface AdminBookingItem {
  id: number;
  referenceCode: string;
  userId: string | null;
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
  feePaise: number;
  feeDisplay: string;
  currency: string;
  status: string;
  rescheduleCount: number;
  lastRescheduledAt: string | null;
  cancellationReason: string;
  cancelledBy: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  anonymisedAt: string | null;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
  paymentProvider: string;
  paymentStatus: string;
  providerPaymentId: string | null;
  paymentVerifiedAt: string | null;
  refundInfo?: BookingRefundInfo | null;
  pendingRescheduleRequest?: RescheduleRequestItem | null;
}

export interface AdminBookingEvent {
  id: number;
  eventType: string;
  actorType: string;
  actorUserId: string | null;
  previousState: Record<string, unknown>;
  newState: Record<string, unknown>;
  note: string;
  createdAt: string;
}

export interface AdminBookingTransaction {
  id: number;
  provider: string;
  provider_order_id: string | null;
  provider_payment_id: string | null;
  amount_paise: number;
  currency: string;
  status: string;
  verified_at: string | null;
  created_at: string;
}

export interface AdminBookingsOverviewResponse {
  role: AdminRole;
  kpis: {
    total: number;
    upcoming: number;
    pendingPayment: number;
    pendingReschedules?: number;
    pendingClientRescheduleApprovals?: number;
    completed: number;
    cancelled: number;
    refundRequired: number;
    expired: number;
  };
  policy: {
    cancellation_cutoff_hours: number;
    max_reschedules_per_booking: number;
    booking_window_days: number;
    fee_paise: number;
    currency: string;
  } | null;
  notifications?: BookingNotificationItem[];
  unreadNotificationCount?: number;
}

export interface AdminBookingDetailResponse {
  booking: AdminBookingItem;
  transactions: AdminBookingTransaction[];
  events: AdminBookingEvent[];
  rescheduleRequests?: RescheduleRequestItem[];
}

export interface ConsultationSettingsRecord {
  id: number;
  session_title: string;
  session_format: string;
  timezone: string;
  slot_duration_minutes: number;
  booking_window_days: number;
  fee_paise: number;
  currency: string;
  hold_minutes: number;
  cancellation_cutoff_hours: number;
  max_reschedules_per_booking: number;
}

export interface AvailabilityRuleRecord {
  id: number;
  weekday: number;
  slot_time: string;
  is_popular: boolean;
  is_active: boolean;
}

export interface AvailabilityOverrideRecord {
  id: number;
  override_date: string;
  slot_time: string | null;
  is_blocked: boolean;
  reason: string;
}

export interface AdminAvailabilityResponse {
  role: AdminRole;
  settings: ConsultationSettingsRecord;
  rules: AvailabilityRuleRecord[];
  overrides: AvailabilityOverrideRecord[];
}

export async function fetchAdminBookingsOverview(
  accessToken: string
): Promise<AdminBookingsOverviewResponse> {
  return invokeEdgeFunction<AdminBookingsOverviewResponse>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'overview' },
  });
}

export async function fetchAdminBookingsList(
  accessToken: string,
  filters: { statusFilter?: string; search?: string; dateFrom?: string; dateTo?: string; limit?: number } = {}
): Promise<{ role: AdminRole; bookings: AdminBookingItem[] }> {
  return invokeEdgeFunction<{ role: AdminRole; bookings: AdminBookingItem[] }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'list', ...filters },
  });
}

export async function fetchAdminBookingDetail(
  accessToken: string,
  bookingId: number
): Promise<AdminBookingDetailResponse> {
  return invokeEdgeFunction<AdminBookingDetailResponse>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'detail', bookingId },
  });
}

export async function adminConfirmBooking(
  accessToken: string,
  bookingId: number,
  note = ''
): Promise<{ booking: AdminBookingItem }> {
  return invokeEdgeFunction<{ booking: AdminBookingItem }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'confirm', bookingId, note },
  });
}

export async function adminRescheduleBooking(
  accessToken: string,
  bookingId: number,
  newBookingDate: string,
  newSlotTime: string,
  note = ''
): Promise<{ request: RescheduleRequestItem }> {
  return invokeEdgeFunction<{ request: RescheduleRequestItem }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'reschedule', bookingId, newBookingDate, newSlotTime, note },
  });
}

export async function adminAcceptReschedule(
  accessToken: string,
  bookingId: number,
  requestId: number,
  note = ''
): Promise<{ booking: AdminBookingItem }> {
  return invokeEdgeFunction<{ booking: AdminBookingItem }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'accept_reschedule', bookingId, requestId, note },
  });
}

export async function adminWithdrawReschedule(
  accessToken: string,
  bookingId: number
): Promise<{ withdrawn: boolean }> {
  return invokeEdgeFunction<{ withdrawn: boolean }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'withdraw_reschedule', bookingId },
  });
}

export async function adminMarkRefundCompleted(
  accessToken: string,
  bookingId: number,
  refundReference = ''
): Promise<{ booking: AdminBookingItem }> {
  return invokeEdgeFunction<{ booking: AdminBookingItem }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'mark_refund_completed', bookingId, refundReference },
  });
}

export async function adminMarkNotificationsRead(
  accessToken: string,
  notificationId?: number
): Promise<void> {
  await invokeEdgeFunction('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: {
      action: 'mark_notifications_read',
      ...(notificationId ? { notificationId } : {}),
    },
  });
}

export async function adminCancelBooking(
  accessToken: string,
  bookingId: number,
  reason = ''
): Promise<{ booking: AdminBookingItem }> {
  return invokeEdgeFunction<{ booking: AdminBookingItem }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'cancel', bookingId, reason },
  });
}

export async function adminCompleteBooking(
  accessToken: string,
  bookingId: number,
  note = ''
): Promise<{ booking: AdminBookingItem }> {
  return invokeEdgeFunction<{ booking: AdminBookingItem }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'complete', bookingId, note },
  });
}

export async function adminUpdateBookingNote(
  accessToken: string,
  bookingId: number,
  adminNotes: string
): Promise<{ booking: AdminBookingItem }> {
  return invokeEdgeFunction<{ booking: AdminBookingItem }>('admin-bookings', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'update_note', bookingId, adminNotes },
  });
}

export async function fetchAdminAvailability(
  accessToken: string
): Promise<AdminAvailabilityResponse> {
  return invokeEdgeFunction<AdminAvailabilityResponse>('admin-availability', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'get' },
  });
}

export async function adminToggleAvailabilityRule(
  accessToken: string,
  ruleId: number,
  patch: { isActive?: boolean; isPopular?: boolean }
): Promise<{ rule: AvailabilityRuleRecord }> {
  return invokeEdgeFunction<{ rule: AvailabilityRuleRecord }>('admin-availability', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'toggle_rule', ruleId, ...patch },
  });
}

export async function adminUpsertAvailabilityRule(
  accessToken: string,
  payload: { weekday: number; slotTime: string; isActive: boolean; isPopular: boolean }
): Promise<{ rule: AvailabilityRuleRecord }> {
  return invokeEdgeFunction<{ rule: AvailabilityRuleRecord }>('admin-availability', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'upsert_rule', ...payload },
  });
}

export async function adminUpsertAvailabilityOverride(
  accessToken: string,
  payload: { overrideDate: string; slotTime?: string; isBlocked: boolean; reason?: string }
): Promise<{ override: AvailabilityOverrideRecord }> {
  return invokeEdgeFunction<{ override: AvailabilityOverrideRecord }>('admin-availability', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'upsert_override', ...payload },
  });
}

export async function adminDeleteAvailabilityOverride(
  accessToken: string,
  overrideId: number
): Promise<{ deletedId: number }> {
  return invokeEdgeFunction<{ deletedId: number }>('admin-availability', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'delete_override', overrideId },
  });
}

export async function adminUpdateConsultationSettings(
  accessToken: string,
  settings: {
    slotDurationMinutes?: number;
    bookingWindowDays?: number;
    feePaise?: number;
    holdMinutes?: number;
    cancellationCutoffHours?: number;
    maxReschedulesPerBooking?: number;
  }
): Promise<{ settings: ConsultationSettingsRecord }> {
  return invokeEdgeFunction<{ settings: ConsultationSettingsRecord }>('admin-availability', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'update_settings', settings },
  });
}
