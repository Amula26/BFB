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
  requireAuthenticatedUser,
} from "../_shared/common.ts";

interface ManageBookingRequest {
  action?:
    | "update_details"
    | "reschedule"
    | "request_reschedule"
    | "accept_reschedule"
    | "withdraw_reschedule"
    | "cancel"
    | "decline_and_cancel"
    | "mark_notifications_read";
  bookingId?: number;
  requestId?: number;
  notificationId?: number;
  visitorName?: string;
  topic?: string;
  challenge?: string;
  goal?: string;
  referenceUrl?: string;
  newBookingDate?: string;
  newSlotTime?: string;
  reason?: string;
  note?: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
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
    const auth = await requireAuthenticatedUser(req, supabase);
    if (!auth.ok) {
      return auth.response;
    }

    const body = (await req.json().catch(() => ({}))) as ManageBookingRequest;
    const action = body.action;

    if (action === "mark_notifications_read") {
      const notificationId = Number(body.notificationId);
      const nowIso = new Date().toISOString();
      let query = supabase
        .from("booking_notifications")
        .update({ is_read: true, read_at: nowIso })
        .eq("recipient_role", "user")
        .eq("recipient_user_id", auth.user.id)
        .eq("is_read", false);

      if (notificationId && !Number.isNaN(notificationId)) {
        query = query.eq("id", notificationId);
      }

      await query;
      return jsonResponse(req, 200, { ok: true });
    }

    const bookingId = Number(body.bookingId);
    if (!bookingId || Number.isNaN(bookingId)) {
      return jsonResponse(req, 400, {
        error: "INVALID_BOOKING_ID",
        message: "Select a valid consultation booking.",
      });
    }

    if (auth.user.email) {
      await supabase
        .from("consultation_bookings")
        .update({ user_id: auth.user.id })
        .eq("id", bookingId)
        .is("user_id", null)
        .ilike("visitor_email", auth.user.email.trim());
    }

    const { data: existing, error: fetchError } = await supabase
      .from("consultation_bookings")
      .select(
        "id, user_id, reference_code, booking_date, slot_time, visitor_name, visitor_email, topic, challenge, goal, reference_url, fee_paise, currency, status, reschedule_count"
      )
      .eq("id", bookingId)
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (fetchError || !existing) {
      return jsonResponse(req, 404, {
        error: "BOOKING_NOT_FOUND",
        message: "Booking was not found under your account.",
      });
    }

    if (action === "update_details") {
      if (
        existing.status !== "pending_payment" &&
        existing.status !== "confirmed" &&
        existing.status !== "rescheduled"
      ) {
        return jsonResponse(req, 409, {
          error: "BOOKING_NOT_EDITABLE",
          message: "Cancelled, completed, or expired bookings cannot be edited.",
        });
      }

      const visitorName = String(body.visitorName ?? "").trim();
      const topic = String(body.topic ?? "").trim();
      const challenge = String(body.challenge ?? "").trim();
      const goal = String(body.goal ?? "").trim();
      const referenceUrl = String(body.referenceUrl ?? "").trim();

      if (visitorName.length < 1 || visitorName.length > 120) {
        return jsonResponse(req, 400, {
          error: "INVALID_NAME",
          message: "Enter your full name (up to 120 characters).",
        });
      }

      if (topic.length < 1 || topic.length > 120) {
        return jsonResponse(req, 400, {
          error: "INVALID_TOPIC",
          message: "Select a valid consultation topic.",
        });
      }

      if (challenge.length > 2000 || goal.length > 2000) {
        return jsonResponse(req, 400, {
          error: "INPUT_TOO_LONG",
          message: "Notes must be under 2000 characters each.",
        });
      }

      if (referenceUrl && !isValidHttpUrl(referenceUrl)) {
        return jsonResponse(req, 400, {
          error: "INVALID_REFERENCE_URL",
          message: "Reference link must start with https:// or http://.",
        });
      }

      const { data: topicRow } = await supabase
        .from("consulting_topics")
        .select("label")
        .eq("label", topic)
        .eq("is_active", true)
        .maybeSingle();

      if (!topicRow) {
        return jsonResponse(req, 400, {
          error: "UNKNOWN_TOPIC",
          message: "Selected consultation topic is not currently active.",
        });
      }

      const { data: updated, error: updateError } = await supabase
        .from("consultation_bookings")
        .update({
          visitor_name: visitorName,
          topic,
          challenge,
          goal,
          reference_url: referenceUrl || null,
        })
        .eq("id", existing.id)
        .eq("user_id", auth.user.id)
        .select(
          "id, reference_code, booking_date, slot_time, visitor_name, topic, challenge, goal, reference_url, status, fee_paise, currency"
        )
        .single();

      if (updateError || !updated) {
        return jsonResponse(req, 500, {
          error: "UPDATE_FAILED",
          message: "Could not save booking details.",
        });
      }

      await supabase.from("booking_events").insert({
        booking_id: existing.id,
        event_type: "details_updated",
        actor_type: "user",
        actor_user_id: auth.user.id,
        previous_state: {
          visitor_name: existing.visitor_name,
          topic: existing.topic,
          challenge: existing.challenge,
          goal: existing.goal,
          reference_url: existing.reference_url,
        },
        new_state: {
          visitor_name: updated.visitor_name,
          topic: updated.topic,
          challenge: updated.challenge,
          goal: updated.goal,
          reference_url: updated.reference_url,
        },
        note: "Booking preparation details updated by user.",
      });

      return jsonResponse(req, 200, {
        booking: {
          id: updated.id,
          referenceCode: updated.reference_code,
          bookingDate: updated.booking_date,
          slotTime: updated.slot_time,
          slotLabel: formatSlotLabel(updated.slot_time),
          visitorName: updated.visitor_name,
          topic: updated.topic,
          challenge: updated.challenge,
          goal: updated.goal,
          referenceUrl: updated.reference_url,
          status: updated.status,
          feeDisplay: formatFeeDisplay(updated.fee_paise, updated.currency),
        },
      });
    }

    if (action === "reschedule" || action === "request_reschedule") {
      const newDate = String(body.newBookingDate ?? "").trim();
      const newSlot = normalizeSlotTime(String(body.newSlotTime ?? ""));
      const reason = String(body.reason ?? body.note ?? "").trim().slice(0, 500);

      if (!DATE_RE.test(newDate) || !newSlot) {
        return jsonResponse(req, 400, {
          error: "INVALID_SLOT",
          message: "Choose a valid preferred date and time slot.",
        });
      }

      const { data: pendingAdminReq } = await supabase
        .from("booking_reschedule_requests")
        .select("id")
        .eq("booking_id", existing.id)
        .eq("status", "pending")
        .eq("initiated_by", "admin")
        .maybeSingle();

      const { data: proposed, error: rpcError } = await supabase.rpc(
        "propose_booking_reschedule",
        {
          p_booking_id: existing.id,
          p_actor_type: "user",
          p_actor_user_id: auth.user.id,
          p_proposed_booking_date: newDate,
          p_proposed_slot_time: newSlot,
          p_reason: reason,
        }
      );

      if (rpcError || !proposed) {
        const msg = rpcError?.message ?? "";
        const code = rpcError?.code ?? "";
        if (code === "23505" || msg.includes("SLOT_NOT_AVAILABLE") || msg.includes("SLOT_IN_PAST")) {
          return jsonResponse(req, 409, {
            error: "SLOT_NOT_AVAILABLE",
            message: "That time slot is no longer available. Please pick another slot.",
          });
        }
        if (msg.includes("SAME_SLOT_SELECTED")) {
          return jsonResponse(req, 400, {
            error: "SAME_SLOT_SELECTED",
            message: "Please choose a different date or time slot from your current booking.",
          });
        }
        if (msg.includes("RESCHEDULE_LIMIT_REACHED")) {
          return jsonResponse(req, 409, {
            error: "RESCHEDULE_LIMIT_REACHED",
            message: "Maximum reschedule limit reached for this booking.",
          });
        }
        if (msg.includes("CUTOFF_WINDOW_PASSED")) {
          return jsonResponse(req, 409, {
            error: "CUTOFF_WINDOW_PASSED",
            message: "Rescheduling closes within the configured cutoff window before the session.",
          });
        }
        if (msg.includes("DATE_OUT_OF_WINDOW")) {
          return jsonResponse(req, 400, {
            error: "DATE_OUT_OF_WINDOW",
            message: "Selected date is outside the current booking window.",
          });
        }
        if (msg.includes("BOOKING_NOT_RESCHEDULABLE")) {
          return jsonResponse(req, 409, {
            error: "BOOKING_NOT_RESCHEDULABLE",
            message: "Only confirmed upcoming bookings can be rescheduled.",
          });
        }
        return jsonResponse(req, 500, {
          error: "RESCHEDULE_FAILED",
          message: "Unable to submit reschedule request right now. Please try again.",
        });
      }

      const isCounter = Boolean(pendingAdminReq);
      const slotDesc = `${formatShortDate(newDate)} at ${formatSlotLabel(newSlot)} (IST)`;

      await createBookingNotification(supabase, {
        recipientRole: "admin",
        bookingId: existing.id,
        notificationType: isCounter ? "reschedule_countered" : "reschedule_proposed",
        severity: "warning",
        title: isCounter
          ? `Client suggested a new time · ${existing.reference_code}`
          : `Reschedule request · ${existing.reference_code}`,
        message: `${existing.visitor_name} requested moving their session to ${slotDesc}.${reason ? ` Note: "${reason}"` : ""}`,
        metadata: {
          referenceCode: existing.reference_code,
          requestId: proposed.id,
          proposedBookingDate: proposed.proposed_booking_date,
          proposedSlotTime: proposed.proposed_slot_time,
        },
      });

      return jsonResponse(req, 200, {
        request: {
          id: proposed.id,
          bookingId: proposed.booking_id,
          initiatedBy: proposed.initiated_by,
          fromBookingDate: proposed.from_booking_date,
          fromSlotTime: proposed.from_slot_time,
          proposedBookingDate: proposed.proposed_booking_date,
          proposedSlotTime: proposed.proposed_slot_time,
          proposedSlotLabel: formatSlotLabel(proposed.proposed_slot_time),
          reason: proposed.reason,
          status: proposed.status,
          createdAt: proposed.created_at,
        },
      });
    }

    if (action === "accept_reschedule") {
      let requestId = Number(body.requestId);
      if (!requestId || Number.isNaN(requestId)) {
        const { data: pendingReq } = await supabase
          .from("booking_reschedule_requests")
          .select("id")
          .eq("booking_id", existing.id)
          .eq("status", "pending")
          .eq("initiated_by", "admin")
          .maybeSingle();
        requestId = pendingReq?.id ?? 0;
      }

      if (!requestId) {
        return jsonResponse(req, 404, {
          error: "REQUEST_NOT_FOUND",
          message: "No pending reschedule proposal was found for this booking.",
        });
      }

      const note = String(body.note ?? "").trim().slice(0, 500);
      const { data: updated, error: acceptErr } = await supabase.rpc(
        "accept_booking_reschedule",
        {
          p_request_id: requestId,
          p_responder_type: "user",
          p_responder_user_id: auth.user.id,
          p_note: note,
        }
      );

      if (acceptErr || !updated) {
        const msg = acceptErr?.message ?? "";
        const code = acceptErr?.code ?? "";
        if (code === "23505" || msg.includes("SLOT_NOT_AVAILABLE") || msg.includes("SLOT_IN_PAST")) {
          return jsonResponse(req, 409, {
            error: "SLOT_NOT_AVAILABLE",
            message:
              "That proposed time slot is no longer available. Suggest another time or cancel for a full refund.",
          });
        }
        return jsonResponse(req, 409, {
          error: "ACCEPT_FAILED",
          message: msg || "Unable to accept reschedule proposal.",
        });
      }

      const slotDesc = `${formatShortDate(updated.booking_date)} at ${formatSlotLabel(updated.slot_time)} (IST)`;
      await Promise.all([
        createBookingNotification(supabase, {
          recipientRole: "admin",
          bookingId: existing.id,
          notificationType: "reschedule_accepted",
          severity: "success",
          title: `Reschedule accepted · ${existing.reference_code}`,
          message: `${existing.visitor_name} accepted the new session time: ${slotDesc}.`,
          metadata: {
            referenceCode: existing.reference_code,
            bookingDate: updated.booking_date,
            slotTime: updated.slot_time,
          },
        }),
        createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: auth.user.id,
          bookingId: existing.id,
          notificationType: "reschedule_accepted",
          severity: "success",
          title: `Session updated · ${existing.reference_code}`,
          message: `Confirmed for ${slotDesc}.`,
          metadata: {
            referenceCode: existing.reference_code,
            bookingDate: updated.booking_date,
            slotTime: updated.slot_time,
          },
        }),
      ]);

      return jsonResponse(req, 200, {
        booking: {
          id: updated.id,
          referenceCode: updated.reference_code,
          bookingDate: updated.booking_date,
          slotTime: updated.slot_time,
          slotLabel: formatSlotLabel(updated.slot_time),
          status: updated.status,
          rescheduleCount: updated.reschedule_count,
        },
      });
    }

    if (action === "withdraw_reschedule") {
      const { data: withdrawn, error: withdrawErr } = await supabase
        .from("booking_reschedule_requests")
        .update({
          status: "cancelled",
          responded_by: "user",
          responded_user_id: auth.user.id,
          response_note: "Client withdrew reschedule request and kept original slot.",
          responded_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("booking_id", existing.id)
        .eq("status", "pending")
        .eq("initiated_by", "user")
        .select("id")
        .maybeSingle();

      if (withdrawErr || !withdrawn) {
        return jsonResponse(req, 404, {
          error: "REQUEST_NOT_FOUND",
          message: "No pending client reschedule request to withdraw.",
        });
      }

      await createBookingNotification(supabase, {
        recipientRole: "admin",
        bookingId: existing.id,
        notificationType: "reschedule_withdrawn",
        severity: "info",
        title: `Reschedule request withdrawn · ${existing.reference_code}`,
        message: `${existing.visitor_name} withdrew their reschedule request and kept ${formatShortDate(existing.booking_date)} at ${formatSlotLabel(existing.slot_time)} IST.`,
      });

      return jsonResponse(req, 200, { withdrawn: true });
    }

    if (action === "cancel" || action === "decline_and_cancel") {
      const reason = String(body.reason ?? "").trim().slice(0, 500);

      const { data: pendingAdminReq } = await supabase
        .from("booking_reschedule_requests")
        .select("id, proposed_booking_date, proposed_slot_time")
        .eq("booking_id", existing.id)
        .eq("status", "pending")
        .eq("initiated_by", "admin")
        .maybeSingle();

      const { data: cancelled, error: cancelError } = await supabase.rpc(
        "cancel_consultation_booking",
        {
          p_booking_id: existing.id,
          p_user_id: auth.user.id,
          p_reason: reason,
        }
      );

      if (cancelError || !cancelled) {
        const msg = cancelError?.message ?? "";
        if (msg.includes("CUTOFF_WINDOW_PASSED")) {
          return jsonResponse(req, 409, {
            error: "CUTOFF_WINDOW_PASSED",
            message: "Self-service cancellation closes within the cutoff window before the session.",
          });
        }
        if (msg.includes("BOOKING_NOT_CANCELLABLE")) {
          return jsonResponse(req, 409, {
            error: "BOOKING_NOT_CANCELLABLE",
            message: "This booking cannot be cancelled in its current state.",
          });
        }
        return jsonResponse(req, 500, {
          error: "CANCEL_FAILED",
          message: "Could not cancel this booking right now.",
        });
      }

      const { data: latestTx } = await supabase
        .from("payment_transactions")
        .select("provider, status, refund_amount_paise, provider_refund_id")
        .eq("booking_id", existing.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const refundStatus = latestTx?.status ?? "none";
      const feeDisplay = formatFeeDisplay(
        latestTx?.refund_amount_paise ?? existing.fee_paise,
        existing.currency
      );
      const declResched = Boolean(pendingAdminReq);

      const refundSummary =
        refundStatus === "refund_pending"
          ? `Full refund of ${feeDisplay} queued for Razorpay transfer.`
          : refundStatus === "refunded"
            ? `Full demo refund of ${feeDisplay} reflected.`
            : "Slot released (no charge captured).";

      await Promise.all([
        createBookingNotification(supabase, {
          recipientRole: "admin",
          bookingId: existing.id,
          notificationType: declResched ? "reschedule_declined" : "booking_cancelled",
          severity: refundStatus === "refund_pending" ? "danger" : "warning",
          title: declResched
            ? `Reschedule declined & cancelled · ${existing.reference_code}`
            : `Booking cancelled by client · ${existing.reference_code}`,
          message: `${existing.visitor_name} cancelled ${formatShortDate(existing.booking_date)} (${formatSlotLabel(existing.slot_time)} IST). ${refundSummary}${reason ? ` Reason: "${reason}"` : ""}`,
          metadata: {
            referenceCode: existing.reference_code,
            refundStatus,
            refundAmountPaise: latestTx?.refund_amount_paise ?? existing.fee_paise,
            reason,
          },
        }),
        createBookingNotification(supabase, {
          recipientRole: "user",
          recipientUserId: auth.user.id,
          bookingId: existing.id,
          notificationType:
            refundStatus === "refund_pending"
              ? "refund_initiated"
              : refundStatus === "refunded"
                ? "refund_completed"
                : "booking_cancelled",
          severity: refundStatus === "refund_pending" ? "info" : "success",
          title:
            refundStatus === "refund_pending"
              ? `Refund initiated · ${existing.reference_code}`
              : refundStatus === "refunded"
                ? `Booking cancelled & refunded · ${existing.reference_code}`
                : `Booking cancelled · ${existing.reference_code}`,
          message:
            refundStatus === "refund_pending"
              ? `Your booking was cancelled and a full refund of ${feeDisplay} is queued for Razorpay settlement.`
              : refundStatus === "refunded"
                ? `Your booking was cancelled and ${feeDisplay} refund has been reflected (Demo mode; Razorpay auto-refund applies when live).`
                : "Your booking has been cancelled and the slot was released.",
          metadata: {
            referenceCode: existing.reference_code,
            refundStatus,
            providerRefundId: latestTx?.provider_refund_id ?? null,
          },
        }),
      ]);

      return jsonResponse(req, 200, {
        booking: {
          id: cancelled.id,
          referenceCode: cancelled.reference_code,
          status: cancelled.status,
          cancelledAt: cancelled.cancelled_at,
          cancellationReason: cancelled.cancellation_reason,
          refundStatus,
          refundAmountDisplay: feeDisplay,
        },
      });
    }

    return jsonResponse(req, 400, {
      error: "INVALID_ACTION",
      message: "Unsupported booking action.",
    });
  } catch (err) {
    console.error("manage-booking unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to process booking request.",
    });
  }
});
