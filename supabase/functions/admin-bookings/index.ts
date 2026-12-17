import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createBookingNotification,
  createServiceClient,
  formatFeeDisplay,
  formatShortDate,
  formatSlotLabel,
  jsonResponse,
  normalizeSlotTime,
  requireAdminUser,
  sanitizeAuditState,
  type AdminRole,
} from "../_shared/common.ts";

interface AdminBookingsRequest {
  action?:
    | "overview"
    | "list"
    | "detail"
    | "confirm"
    | "reschedule"
    | "accept_reschedule"
    | "withdraw_reschedule"
    | "cancel"
    | "complete"
    | "update_note"
    | "mark_refund_completed"
    | "mark_notifications_read";
  bookingId?: number;
  requestId?: number;
  notificationId?: number;
  statusFilter?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  newBookingDate?: string;
  newSlotTime?: string;
  reason?: string;
  note?: string;
  adminNotes?: string;
  refundReference?: string;
}

const READ_ROLES: AdminRole[] = ["founder"];
const WRITE_ROLES: AdminRole[] = ["founder"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const VALID_STATUS_FILTERS = new Set([
  "all",
  "upcoming",
  "pending_payment",
  "confirmed",
  "rescheduled",
  "completed",
  "cancelled",
  "refund_required",
  "expired",
]);

interface TxSummary {
  provider?: string;
  status?: string;
  provider_payment_id?: string | null;
  verified_at?: string | null;
  refund_amount_paise?: number | null;
  provider_refund_id?: string | null;
  refund_initiated_at?: string | null;
  refunded_at?: string | null;
  refund_reason?: string;
}

interface ReschedRow {
  id: number;
  booking_id: number;
  initiated_by: string;
  from_booking_date: string;
  from_slot_time: string;
  proposed_booking_date: string;
  proposed_slot_time: string;
  proposed_slot_start_utc: string;
  reason: string;
  status: string;
  responded_by: string | null;
  response_note: string;
  responded_at: string | null;
  created_at: string;
}

function mapRescheduleRequest(rr: ReschedRow) {
  return {
    id: rr.id,
    bookingId: rr.booking_id,
    initiatedBy: rr.initiated_by,
    fromBookingDate: rr.from_booking_date,
    fromSlotTime: rr.from_slot_time,
    fromSlotLabel: formatSlotLabel(rr.from_slot_time),
    proposedBookingDate: rr.proposed_booking_date,
    proposedDateLabel: formatShortDate(rr.proposed_booking_date),
    proposedSlotTime: rr.proposed_slot_time,
    proposedSlotLabel: formatSlotLabel(rr.proposed_slot_time),
    proposedSlotStartUtc: rr.proposed_slot_start_utc,
    reason: rr.reason ?? "",
    status: rr.status,
    respondedBy: rr.responded_by ?? null,
    responseNote: rr.response_note ?? "",
    respondedAt: rr.responded_at ?? null,
    createdAt: rr.created_at,
  };
}

function mapBookingRow(
  row: Record<string, unknown>,
  tx?: TxSummary,
  pendingReq?: ReschedRow | null
) {
  const feePaise = Number(row.fee_paise ?? 0);
  const currency = String(row.currency ?? "INR");
  const refundStatus =
    tx?.status === "refund_pending" || tx?.status === "refunded" ? tx.status : null;

  return {
    id: row.id,
    referenceCode: row.reference_code,
    userId: row.user_id ?? null,
    bookingDate: row.booking_date,
    slotTime: row.slot_time,
    slotLabel: formatSlotLabel(String(row.slot_time ?? "09:00:00")),
    slotStartUtc: row.slot_start_utc,
    slotEndUtc: row.slot_end_utc,
    visitorName: row.visitor_name,
    visitorEmail: row.visitor_email,
    topic: row.topic,
    challenge: row.challenge,
    goal: row.goal,
    referenceUrl: row.reference_url ?? null,
    feePaise,
    feeDisplay: formatFeeDisplay(feePaise, currency),
    currency,
    status: row.status,
    rescheduleCount: row.reschedule_count,
    lastRescheduledAt: row.last_rescheduled_at ?? null,
    cancellationReason: row.cancellation_reason ?? "",
    cancelledBy: row.cancelled_by ?? null,
    confirmedAt: row.confirmed_at ?? null,
    cancelledAt: row.cancelled_at ?? null,
    anonymisedAt: row.anonymised_at ?? null,
    adminNotes: row.admin_notes ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    paymentProvider: tx?.provider ?? "demo",
    paymentStatus: tx?.status ?? "created",
    providerPaymentId: tx?.provider_payment_id ?? null,
    paymentVerifiedAt: tx?.verified_at ?? null,
    refundInfo: refundStatus
      ? {
          status: refundStatus,
          provider: tx?.provider ?? "demo",
          amountDisplay: formatFeeDisplay(tx?.refund_amount_paise ?? feePaise, currency),
          providerRefundId: tx?.provider_refund_id ?? null,
          initiatedAt: tx?.refund_initiated_at ?? (row.cancelled_at as string | null) ?? null,
          refundedAt: tx?.refunded_at ?? null,
          reason: tx?.refund_reason || String(row.cancellation_reason ?? ""),
        }
      : null,
    pendingRescheduleRequest: pendingReq ? mapRescheduleRequest(pendingReq) : null,
  };
}

async function writeAudit(
  supabase: ReturnType<typeof createServiceClient>,
  adminUserId: string,
  adminRole: AdminRole,
  action: string,
  entityId: string | number,
  previousState: Record<string, unknown>,
  newState: Record<string, unknown>,
  note: string
) {
  await supabase.from("admin_audit_logs").insert({
    admin_user_id: adminUserId,
    admin_role: adminRole,
    action,
    entity_table: "consultation_bookings",
    entity_id: String(entityId),
    previous_state: sanitizeAuditState(previousState),
    new_state: sanitizeAuditState(newState),
    note: note.slice(0, 500),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const supabase = createServiceClient();
    const body = (await req.json().catch(() => ({}))) as AdminBookingsRequest;
    const action = body.action;

    const isMutationRequiringBookingRole =
      action === "confirm" ||
      action === "reschedule" ||
      action === "accept_reschedule" ||
      action === "withdraw_reschedule" ||
      action === "cancel" ||
      action === "complete" ||
      action === "mark_refund_completed" ||
      action === "mark_notifications_read";

    const auth = await requireAdminUser(
      req,
      supabase,
      isMutationRequiringBookingRole ? WRITE_ROLES : READ_ROLES
    );
    if (!auth.ok) {
      return auth.response;
    }

    if (action === "overview" || action === "list") {
      await supabase.rpc("expire_stale_booking_holds");
    }

    if (action === "mark_notifications_read") {
      const notificationId = Number(body.notificationId);
      const nowIso = new Date().toISOString();
      let query = supabase
        .from("booking_notifications")
        .update({ is_read: true, read_at: nowIso })
        .eq("recipient_role", "admin")
        .eq("is_read", false);

      if (notificationId && !Number.isNaN(notificationId)) {
        query = query.eq("id", notificationId);
      }

      await query;
      return jsonResponse(req, 200, { ok: true });
    }

    if (action === "overview") {
      const [{ data: rows, error }, { data: settings }, { data: pendingReqs }, { data: notifRows }] =
        await Promise.all([
          supabase.from("consultation_bookings").select("id, status, slot_start_utc"),
          supabase
            .from("consultation_settings")
            .select(
              "cancellation_cutoff_hours, max_reschedules_per_booking, booking_window_days, fee_paise, currency"
            )
            .eq("id", 1)
            .maybeSingle(),
          supabase
            .from("booking_reschedule_requests")
            .select("id, booking_id, initiated_by")
            .eq("status", "pending"),
          supabase
            .from("booking_notifications")
            .select(
              "id, booking_id, notification_type, severity, title, message, metadata, is_read, read_at, created_at"
            )
            .eq("recipient_role", "admin")
            .order("created_at", { ascending: false })
            .limit(25),
        ]);

      if (error) {
        return jsonResponse(req, 500, { error: "QUERY_FAILED", message: error.message });
      }

      const list = rows ?? [];
      const pendingList = pendingReqs ?? [];
      const kpis = {
        total: list.length,
        upcoming: list.filter(
          (b) => b.status === "confirmed" || b.status === "rescheduled"
        ).length,
        pendingPayment: list.filter((b) => b.status === "pending_payment").length,
        pendingReschedules: pendingList.length,
        pendingClientRescheduleApprovals: pendingList.filter((r) => r.initiated_by === "user").length,
        completed: list.filter((b) => b.status === "completed").length,
        cancelled: list.filter((b) => b.status === "cancelled").length,
        refundRequired: list.filter((b) => b.status === "refund_required").length,
        expired: list.filter((b) => b.status === "expired").length,
      };

      const notifications = (notifRows ?? []).map((n) => ({
        id: n.id,
        bookingId: n.booking_id,
        notificationType: n.notification_type,
        severity: n.severity,
        title: n.title,
        message: n.message,
        metadata: n.metadata ?? {},
        isRead: n.is_read,
        readAt: n.read_at,
        createdAt: n.created_at,
      }));

      return jsonResponse(req, 200, {
        role: auth.role,
        kpis,
        policy: settings ?? null,
        notifications,
        unreadNotificationCount: notifications.filter((n) => !n.isRead).length,
      });
    }

    if (action === "list") {
      const statusFilter = String(body.statusFilter ?? "all").trim();
      const dateFrom = String(body.dateFrom ?? "").trim();
      const dateTo = String(body.dateTo ?? "").trim();
      const rawSearch = String(body.search ?? "")
        .replace(/[^a-zA-Z0-9@._+\-\s]/g, "")
        .trim()
        .slice(0, 80);
      const limit = Math.min(Math.max(Number(body.limit) || 50, 1), 150);

      let query = supabase
        .from("consultation_bookings")
        .select("*")
        .order("slot_start_utc", { ascending: false })
        .limit(limit);

      if (statusFilter === "upcoming") {
        query = query.in("status", ["confirmed", "rescheduled"]);
      } else if (VALID_STATUS_FILTERS.has(statusFilter) && statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      if (dateFrom && DATE_RE.test(dateFrom)) {
        query = query.gte("booking_date", dateFrom);
      }

      if (dateTo && DATE_RE.test(dateTo)) {
        query = query.lte("booking_date", dateTo);
      }

      if (rawSearch) {
        query = query.or(
          `reference_code.ilike.%${rawSearch}%,visitor_name.ilike.%${rawSearch}%,visitor_email.ilike.%${rawSearch}%,topic.ilike.%${rawSearch}%`
        );
      }

      const { data: bookingRows, error: listError } = await query;
      if (listError) {
        return jsonResponse(req, 500, { error: "LIST_FAILED", message: listError.message });
      }

      const ids = (bookingRows ?? []).map((r) => r.id);
      const txMap = new Map<number, TxSummary>();
      const pendingReqMap = new Map<number, ReschedRow>();

      if (ids.length > 0) {
        const [{ data: txRows }, { data: reqRows }] = await Promise.all([
          supabase
            .from("payment_transactions")
            .select(
              "booking_id, provider, status, provider_payment_id, verified_at, refund_amount_paise, provider_refund_id, refund_initiated_at, refunded_at, refund_reason, created_at"
            )
            .in("booking_id", ids)
            .order("created_at", { ascending: false }),
          supabase
            .from("booking_reschedule_requests")
            .select(
              "id, booking_id, initiated_by, from_booking_date, from_slot_time, proposed_booking_date, proposed_slot_time, proposed_slot_start_utc, reason, status, responded_by, response_note, responded_at, created_at"
            )
            .in("booking_id", ids)
            .eq("status", "pending"),
        ]);

        for (const tx of txRows ?? []) {
          if (!txMap.has(tx.booking_id)) {
            txMap.set(tx.booking_id, tx as TxSummary);
          }
        }

        for (const rr of reqRows ?? []) {
          pendingReqMap.set(rr.booking_id, rr as ReschedRow);
        }
      }

      return jsonResponse(req, 200, {
        role: auth.role,
        bookings: (bookingRows ?? []).map((row) =>
          mapBookingRow(row, txMap.get(row.id), pendingReqMap.get(row.id) ?? null)
        ),
      });
    }

    const bookingId = Number(body.bookingId);
    if (!bookingId || Number.isNaN(bookingId)) {
      return jsonResponse(req, 400, { error: "INVALID_BOOKING_ID", message: "Provide a valid bookingId." });
    }

    if (action === "detail") {
      const [{ data: bookingRow, error: rowErr }, { data: txRows }, { data: eventRows }, { data: reqRows }] =
        await Promise.all([
          supabase.from("consultation_bookings").select("*").eq("id", bookingId).maybeSingle(),
          supabase
            .from("payment_transactions")
            .select(
              "id, provider, provider_order_id, provider_payment_id, amount_paise, currency, status, verified_at, refund_amount_paise, provider_refund_id, refund_initiated_at, refunded_at, refund_reason, created_at"
            )
            .eq("booking_id", bookingId)
            .order("created_at", { ascending: false }),
          supabase
            .from("booking_events")
            .select("id, event_type, actor_type, actor_user_id, previous_state, new_state, note, created_at")
            .eq("booking_id", bookingId)
            .order("created_at", { ascending: false }),
          supabase
            .from("booking_reschedule_requests")
            .select(
              "id, booking_id, initiated_by, from_booking_date, from_slot_time, proposed_booking_date, proposed_slot_time, proposed_slot_start_utc, reason, status, responded_by, response_note, responded_at, created_at"
            )
            .eq("booking_id", bookingId)
            .order("created_at", { ascending: false }),
        ]);

      if (rowErr || !bookingRow) {
        return jsonResponse(req, 404, { error: "BOOKING_NOT_FOUND", message: "Booking record not found." });
      }

      const latestTx = txRows?.[0] as TxSummary | undefined;
      const pendingReq = (reqRows ?? []).find((r) => r.status === "pending") as ReschedRow | undefined;

      return jsonResponse(req, 200, {
        booking: mapBookingRow(bookingRow, latestTx, pendingReq ?? null),
        transactions: txRows ?? [],
        rescheduleRequests: (reqRows ?? []).map((rr) => mapRescheduleRequest(rr as ReschedRow)),
        events: (eventRows ?? []).map((ev) => ({
          id: ev.id,
          eventType: ev.event_type,
          actorType: ev.actor_type,
          actorUserId: ev.actor_user_id,
          previousState: ev.previous_state,
          newState: ev.new_state,
          note: ev.note,
          createdAt: ev.created_at,
        })),
      });
    }

    if (action === "confirm") {
      const note = String(body.note ?? "").trim().slice(0, 500);
      const { data: updated, error: rpcErr } = await supabase.rpc("admin_confirm_booking", {
        p_booking_id: bookingId,
        p_admin_id: auth.userId,
        p_note: note,
      });

      if (rpcErr || !updated) {
        const msg = rpcErr?.message ?? "";
        const status =
          msg.includes("BOOKING_NOT_FOUND")
            ? 404
            : msg.includes("SLOT_ALREADY_TAKEN") || msg.includes("BOOKING_NOT_CONFIRMABLE")
              ? 409
              : 500;
        return jsonResponse(req, status, {
          error: msg.includes("SLOT_ALREADY_TAKEN")
            ? "SLOT_ALREADY_TAKEN"
            : msg.includes("BOOKING_NOT_CONFIRMABLE")
              ? "BOOKING_NOT_CONFIRMABLE"
              : "CONFIRM_FAILED",
          message: msg || "Unable to confirm booking.",
        });
      }

      await Promise.all([
        writeAudit(
          supabase,
          auth.userId,
          auth.role,
          "admin_confirm_booking",
          bookingId,
          { status: "pending_payment" },
          { status: updated.status },
          note || "Confirmed pending booking hold."
        ),
        createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: updated.user_id,
          bookingId: updated.id,
          notificationType: "booking_confirmed",
          severity: "success",
          title: `Booking confirmed · ${updated.reference_code}`,
          message: `Your consultation for ${formatShortDate(updated.booking_date)} at ${formatSlotLabel(updated.slot_time)} (IST) is confirmed.`,
        }),
      ]);

      return jsonResponse(req, 200, { booking: mapBookingRow(updated) });
    }

    if (action === "reschedule") {
      const newDate = String(body.newBookingDate ?? "").trim();
      const newSlot = normalizeSlotTime(String(body.newSlotTime ?? ""));
      const note = String(body.note ?? "").trim().slice(0, 500);

      if (!DATE_RE.test(newDate) || !newSlot) {
        return jsonResponse(req, 400, {
          error: "INVALID_SLOT",
          message: "Select a valid target date and time slot.",
        });
      }

      const { data: bookingRow } = await supabase
        .from("consultation_bookings")
        .select("id, user_id, reference_code, visitor_name, booking_date, slot_time, status")
        .eq("id", bookingId)
        .maybeSingle();

      if (!bookingRow) {
        return jsonResponse(req, 404, { error: "BOOKING_NOT_FOUND", message: "Booking not found." });
      }

      const { data: proposed, error: rpcErr } = await supabase.rpc("propose_booking_reschedule", {
        p_booking_id: bookingId,
        p_actor_type: "admin",
        p_actor_user_id: auth.userId,
        p_proposed_booking_date: newDate,
        p_proposed_slot_time: newSlot,
        p_reason: note,
      });

      if (rpcErr || !proposed) {
        const msg = rpcErr?.message ?? "";
        const code = rpcErr?.code ?? "";
        if (code === "23505" || msg.includes("SLOT_NOT_AVAILABLE") || msg.includes("SLOT_IN_PAST")) {
          return jsonResponse(req, 409, {
            error: "SLOT_NOT_AVAILABLE",
            message: "Selected slot is already taken, blocked, or in the past.",
          });
        }
        if (msg.includes("SAME_SLOT_SELECTED")) {
          return jsonResponse(req, 400, {
            error: "SAME_SLOT_SELECTED",
            message: "Choose a different date or time slot.",
          });
        }
        return jsonResponse(req, msg.includes("BOOKING_NOT_FOUND") ? 404 : 409, {
          error: "RESCHEDULE_FAILED",
          message: msg || "Unable to propose reschedule.",
        });
      }

      const slotDesc = `${formatShortDate(newDate)} at ${formatSlotLabel(newSlot)} (IST)`;

      await Promise.all([
        writeAudit(
          supabase,
          auth.userId,
          auth.role,
          "admin_propose_reschedule",
          bookingId,
          { booking_date: bookingRow.booking_date, slot_time: bookingRow.slot_time, status: bookingRow.status },
          { proposed_booking_date: newDate, proposed_slot_time: newSlot, request_status: "pending" },
          note || `Proposed reschedule to ${newDate} ${newSlot}.`
        ),
        createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: bookingRow.user_id,
          bookingId,
          notificationType: "reschedule_proposed",
          severity: "warning",
          title: `Reschedule proposed · ${bookingRow.reference_code}`,
          message: `Founder proposed moving your consultation to ${slotDesc}. Accept, request another time, or cancel for a full refund.${note ? ` Note: "${note}"` : ""}`,
          metadata: {
            referenceCode: bookingRow.reference_code,
            requestId: proposed.id,
            proposedBookingDate: proposed.proposed_booking_date,
            proposedSlotTime: proposed.proposed_slot_time,
          },
        }),
      ]);

      return jsonResponse(req, 200, {
        request: mapRescheduleRequest(proposed as ReschedRow),
      });
    }

    if (action === "accept_reschedule") {
      let requestId = Number(body.requestId);
      if (!requestId || Number.isNaN(requestId)) {
        const { data: pendingReq } = await supabase
          .from("booking_reschedule_requests")
          .select("id")
          .eq("booking_id", bookingId)
          .eq("status", "pending")
          .eq("initiated_by", "user")
          .maybeSingle();
        requestId = pendingReq?.id ?? 0;
      }

      if (!requestId) {
        return jsonResponse(req, 404, {
          error: "REQUEST_NOT_FOUND",
          message: "No pending client reschedule request was found for this booking.",
        });
      }

      const note = String(body.note ?? "").trim().slice(0, 500);
      const { data: updated, error: acceptErr } = await supabase.rpc("accept_booking_reschedule", {
        p_request_id: requestId,
        p_responder_type: "admin",
        p_responder_user_id: auth.userId,
        p_note: note,
      });

      if (acceptErr || !updated) {
        const msg = acceptErr?.message ?? "";
        const code = acceptErr?.code ?? "";
        if (code === "23505" || msg.includes("SLOT_NOT_AVAILABLE") || msg.includes("SLOT_IN_PAST")) {
          return jsonResponse(req, 409, {
            error: "SLOT_NOT_AVAILABLE",
            message: "That requested slot is no longer available. Propose another time instead.",
          });
        }
        return jsonResponse(req, 409, {
          error: "ACCEPT_FAILED",
          message: msg || "Unable to confirm client reschedule request.",
        });
      }

      const slotDesc = `${formatShortDate(updated.booking_date)} at ${formatSlotLabel(updated.slot_time)} (IST)`;

      await Promise.all([
        writeAudit(
          supabase,
          auth.userId,
          auth.role,
          "admin_accept_reschedule",
          bookingId,
          {},
          { booking_date: updated.booking_date, slot_time: updated.slot_time, status: updated.status },
          note || `Approved client reschedule to ${updated.booking_date} ${updated.slot_time}.`
        ),
        createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: updated.user_id,
          bookingId,
          notificationType: "reschedule_accepted",
          severity: "success",
          title: `Reschedule approved · ${updated.reference_code}`,
          message: `Your requested consultation slot (${slotDesc}) is now confirmed.`,
          metadata: {
            referenceCode: updated.reference_code,
            bookingDate: updated.booking_date,
            slotTime: updated.slot_time,
          },
        }),
      ]);

      return jsonResponse(req, 200, { booking: mapBookingRow(updated) });
    }

    if (action === "withdraw_reschedule") {
      const { data: bookingRow } = await supabase
        .from("consultation_bookings")
        .select("id, user_id, reference_code, booking_date, slot_time")
        .eq("id", bookingId)
        .maybeSingle();

      const { data: withdrawn, error: withdrawErr } = await supabase
        .from("booking_reschedule_requests")
        .update({
          status: "cancelled",
          responded_by: "admin",
          responded_user_id: auth.userId,
          response_note: "Founder withdrew reschedule proposal.",
          responded_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("booking_id", bookingId)
        .eq("status", "pending")
        .eq("initiated_by", "admin")
        .select("id")
        .maybeSingle();

      if (withdrawErr || !withdrawn) {
        return jsonResponse(req, 404, {
          error: "REQUEST_NOT_FOUND",
          message: "No pending founder reschedule proposal to withdraw.",
        });
      }

      if (bookingRow?.user_id) {
        await createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: bookingRow.user_id,
          bookingId,
          notificationType: "reschedule_withdrawn",
          severity: "info",
          title: `Reschedule proposal withdrawn · ${bookingRow.reference_code}`,
          message: `Your original slot (${formatShortDate(bookingRow.booking_date)} at ${formatSlotLabel(bookingRow.slot_time)} IST) remains active.`,
        });
      }

      return jsonResponse(req, 200, { withdrawn: true });
    }

    if (action === "cancel") {
      const reason = String(body.reason ?? "").trim().slice(0, 500);
      const { data: beforeRow } = await supabase
        .from("consultation_bookings")
        .select("status")
        .eq("id", bookingId)
        .maybeSingle();

      const { data: updated, error: rpcErr } = await supabase.rpc("admin_cancel_booking", {
        p_booking_id: bookingId,
        p_admin_id: auth.userId,
        p_reason: reason,
      });

      if (rpcErr || !updated) {
        const msg = rpcErr?.message ?? "";
        return jsonResponse(req, msg.includes("BOOKING_NOT_FOUND") ? 404 : 409, {
          error: "CANCEL_FAILED",
          message: msg || "Unable to cancel booking.",
        });
      }

      const { data: latestTx } = await supabase
        .from("payment_transactions")
        .select("provider, status, refund_amount_paise, provider_refund_id")
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const refundStatus = latestTx?.status ?? "none";
      const feeDisplay = formatFeeDisplay(
        latestTx?.refund_amount_paise ?? Number(updated.fee_paise ?? 0),
        String(updated.currency ?? "INR")
      );

      await Promise.all([
        writeAudit(
          supabase,
          auth.userId,
          auth.role,
          "admin_cancel_booking",
          bookingId,
          beforeRow ?? {},
          { status: updated.status, refund_status: refundStatus },
          reason || "Cancelled by administrator."
        ),
        createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: updated.user_id,
          bookingId,
          notificationType:
            refundStatus === "refund_pending"
              ? "refund_initiated"
              : refundStatus === "refunded"
                ? "refund_completed"
                : "booking_cancelled",
          severity: refundStatus === "refund_pending" ? "info" : "warning",
          title: `Booking cancelled · ${updated.reference_code}`,
          message:
            refundStatus === "refund_pending"
              ? `Founder cancelled this session. Full refund of ${feeDisplay} is queued for Razorpay settlement.${reason ? ` Note: "${reason}"` : ""}`
              : refundStatus === "refunded"
                ? `Founder cancelled this session and ${feeDisplay} refund has been reflected (Demo mode).${reason ? ` Note: "${reason}"` : ""}`
                : `Founder cancelled this session and released the slot.${reason ? ` Note: "${reason}"` : ""}`,
        }),
      ]);

      return jsonResponse(req, 200, { booking: mapBookingRow(updated, latestTx ?? undefined) });
    }

    if (action === "mark_refund_completed") {
      const refundRef = String(body.refundReference ?? "").trim().slice(0, 120);
      const { data: bookingRow } = await supabase
        .from("consultation_bookings")
        .select("*")
        .eq("id", bookingId)
        .maybeSingle();

      if (!bookingRow) {
        return jsonResponse(req, 404, { error: "BOOKING_NOT_FOUND", message: "Booking not found." });
      }

      const nowIso = new Date().toISOString();
      const { data: updatedTx, error: txErr } = await supabase
        .from("payment_transactions")
        .update({
          status: "refunded",
          provider_refund_id: refundRef || `manual_rfnd_${bookingId}`,
          refunded_at: nowIso,
          updated_at: nowIso,
        })
        .eq("booking_id", bookingId)
        .eq("status", "refund_pending")
        .select("*")
        .maybeSingle();

      if (txErr || !updatedTx) {
        return jsonResponse(req, 409, {
          error: "NO_PENDING_REFUND",
          message: "No pending refund transaction found for this booking.",
        });
      }

      const { data: updatedBooking } = await supabase
        .from("consultation_bookings")
        .update({ status: "cancelled", updated_at: nowIso })
        .eq("id", bookingId)
        .select("*")
        .single();

      await Promise.all([
        supabase.from("booking_events").insert({
          booking_id: bookingId,
          event_type: "refunded",
          actor_type: "admin",
          actor_user_id: auth.userId,
          previous_state: { payment_status: "refund_pending" },
          new_state: { payment_status: "refunded", provider_refund_id: updatedTx.provider_refund_id },
          note: "Refund settlement recorded.",
        }),
        createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: bookingRow.user_id,
          bookingId,
          notificationType: "refund_completed",
          severity: "success",
          title: `Refund completed · ${bookingRow.reference_code}`,
          message: `Your refund of ${formatFeeDisplay(updatedTx.refund_amount_paise ?? bookingRow.fee_paise, bookingRow.currency)} has been processed.`,
        }),
      ]);

      return jsonResponse(req, 200, {
        booking: mapBookingRow(updatedBooking ?? bookingRow, updatedTx as TxSummary),
      });
    }

    if (action === "complete") {
      const note = String(body.note ?? "").trim().slice(0, 500);
      const { data: beforeRow } = await supabase
        .from("consultation_bookings")
        .select("status")
        .eq("id", bookingId)
        .maybeSingle();

      const { data: updated, error: rpcErr } = await supabase.rpc("admin_complete_booking", {
        p_booking_id: bookingId,
        p_admin_id: auth.userId,
        p_note: note,
      });

      if (rpcErr || !updated) {
        const msg = rpcErr?.message ?? "";
        return jsonResponse(req, msg.includes("BOOKING_NOT_FOUND") ? 404 : 409, {
          error: "COMPLETE_FAILED",
          message: msg || "Unable to mark booking completed.",
        });
      }

      await Promise.all([
        writeAudit(
          supabase,
          auth.userId,
          auth.role,
          "admin_complete_booking",
          bookingId,
          beforeRow ?? {},
          { status: updated.status },
          note || "Marked consultation completed."
        ),
        createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: updated.user_id,
          bookingId,
          notificationType: "session_completed",
          severity: "success",
          title: `Session completed · ${updated.reference_code}`,
          message: `Thank you for attending your consultation on ${formatShortDate(updated.booking_date)}.`,
        }),
      ]);

      return jsonResponse(req, 200, { booking: mapBookingRow(updated) });
    }

    if (action === "update_note") {
      const adminNotes = String(body.adminNotes ?? "").trim().slice(0, 2000);
      const { data: updated, error: updateErr } = await supabase
        .from("consultation_bookings")
        .update({ admin_notes: adminNotes })
        .eq("id", bookingId)
        .select("*")
        .maybeSingle();

      if (updateErr || !updated) {
        return jsonResponse(req, 404, { error: "NOTE_UPDATE_FAILED", message: updateErr?.message || "Booking not found." });
      }

      await Promise.all([
        supabase.from("booking_events").insert({
          booking_id: bookingId,
          event_type: "details_updated",
          actor_type: "admin",
          actor_user_id: auth.userId,
          previous_state: {},
          new_state: { admin_notes_length: adminNotes.length },
          note: "Internal admin note updated.",
        }),
        writeAudit(
          supabase,
          auth.userId,
          auth.role,
          "admin_note_updated",
          bookingId,
          {},
          { admin_notes_length: adminNotes.length },
          "Updated internal booking note."
        ),
      ]);

      return jsonResponse(req, 200, { booking: mapBookingRow(updated) });
    }

    return jsonResponse(req, 400, { error: "INVALID_ACTION" });
  } catch (err) {
    console.error("admin-bookings unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to process admin booking request.",
    });
  }
});
