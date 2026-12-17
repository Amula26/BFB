import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  formatFeeDisplay,
  formatSlotLabel,
  generateLookupToken,
  generateRandomCode,
  generateRandomHex,
  getClientIp,
  getLocalDateString,
  getPaymentMode,
  hashLookupToken,
  hashRateLimitKey,
  jsonResponse,
  normalizeSlotTime,
  requireAuthenticatedUser,
} from "../_shared/common.ts";

interface CreateBookingRequest {
  bookingDate?: string;
  slotTime?: string;
  visitorName?: string;
  visitorEmail?: string;
  topic?: string;
  challenge?: string;
  goal?: string;
  referenceUrl?: string;
  privacyAccepted?: boolean;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    const body = (await req.json()) as CreateBookingRequest;

    const bookingDate = String(body.bookingDate ?? "").trim();
    const slotTime = normalizeSlotTime(String(body.slotTime ?? ""));
    const visitorName = String(body.visitorName ?? "").trim();
    const visitorEmail = String(body.visitorEmail ?? "").trim().toLowerCase();
    const topic = String(body.topic ?? "").trim();
    const challenge = String(body.challenge ?? "").trim();
    const goal = String(body.goal ?? "").trim();
    const referenceUrl = String(body.referenceUrl ?? "").trim();
    const privacyAccepted = body.privacyAccepted === true;

    if (!DATE_RE.test(bookingDate) || !slotTime) {
      return jsonResponse(req, 400, {
        error: "INVALID_SLOT",
        message: "Please choose a valid consultation date and time slot.",
      });
    }

    if (visitorName.length < 1 || visitorName.length > 120) {
      return jsonResponse(req, 400, {
        error: "INVALID_NAME",
        message: "Enter your full name (up to 120 characters).",
      });
    }

    if (visitorEmail.length < 3 || visitorEmail.length > 254 || !EMAIL_RE.test(visitorEmail)) {
      return jsonResponse(req, 400, {
        error: "INVALID_EMAIL",
        message: "Enter a valid email address.",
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
        message: "Challenge and goal notes must be under 2000 characters each.",
      });
    }

    if (referenceUrl && !isValidHttpUrl(referenceUrl)) {
      return jsonResponse(req, 400, {
        error: "INVALID_REFERENCE_URL",
        message: "Reference link must start with https:// or http://.",
      });
    }

    if (!privacyAccepted) {
      return jsonResponse(req, 400, {
        error: "ACKNOWLEDGEMENT_REQUIRED",
        message: "Please confirm you reviewed the booking notice before continuing.",
      });
    }

    const supabase = createServiceClient();

    // Check optional caller session (anonymous visitors may check out directly;
    // signed-in visitors must use their signed-in email, and admin emails are blocked).
    let authenticatedUserId: string | null = null;
    const authHeader = req.headers.get("authorization") ?? "";
    const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (bearerMatch?.[1]?.trim()) {
      const auth = await requireAuthenticatedUser(req, supabase);
      if (auth.ok) {
        if (auth.user.email && auth.user.email.toLowerCase() !== visitorEmail) {
          return jsonResponse(req, 403, {
            error: "EMAIL_MISMATCH",
            message: `Please sign out of ${auth.user.email} or use that email address for this booking.`,
          });
        }
        authenticatedUserId = auth.user.id;
      }
    }

    // Prevent booking checkout from touching administrator accounts
    const { data: adminRows } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("is_active", true);
    for (const row of adminRows ?? []) {
      const { data: adminUserRes } = await supabase.auth.admin.getUserById(row.user_id);
      if (adminUserRes?.user?.email?.toLowerCase() === visitorEmail) {
        return jsonResponse(req, 403, {
          error: "ADMIN_EMAIL_FORBIDDEN",
          message: "Use a personal email address rather than an administrator account to book a consultation.",
        });
      }
    }

    // Verify selected topic exists as an active topic in DB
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

    // Privacy-preserving IP & email rate limits
    const ipBucketKey = await hashRateLimitKey("create_booking_ip", getClientIp(req));
    const emailBucketKey = await hashRateLimitKey("create_booking_email", visitorEmail);

    const [ipAllowedRes, emailAllowedRes] = await Promise.all([
      supabase.rpc("check_rate_limit", {
        p_bucket_key: ipBucketKey,
        p_max_requests: 20,
        p_window_seconds: 900,
      }),
      supabase.rpc("check_rate_limit", {
        p_bucket_key: emailBucketKey,
        p_max_requests: 8,
        p_window_seconds: 900,
      }),
    ]);

    if (ipAllowedRes.data === false || emailAllowedRes.data === false) {
      return jsonResponse(req, 429, {
        error: "RATE_LIMITED",
        message: "Too many booking attempts. Please wait a few minutes and try again.",
      });
    }

    const dateStamp = getLocalDateString(new Date(), "Asia/Kolkata").replace(/-/g, "");
    const referenceCode = `BFB-${dateStamp}-${generateRandomCode(6)}`;
    const lookupToken = generateLookupToken();
    const lookupTokenHash = await hashLookupToken(lookupToken);

    const { data: booking, error: reserveError } = await supabase.rpc(
      "reserve_consultation_slot",
      {
        p_reference_code: referenceCode,
        p_lookup_token_hash: lookupTokenHash,
        p_booking_date: bookingDate,
        p_slot_time: slotTime,
        p_visitor_name: visitorName,
        p_visitor_email: visitorEmail,
        p_topic: topic,
        p_challenge: challenge,
        p_goal: goal,
        p_reference_url: referenceUrl || null,
      }
    );

    if (reserveError || !booking) {
      const msg = reserveError?.message ?? "";
      const code = reserveError?.code ?? "";

      if (code === "23505") {
        if (msg.includes("consultation_bookings_pending_email_uidx")) {
          return jsonResponse(req, 409, {
            error: "PENDING_HOLD_EXISTS",
            message:
              "You already have an active pending booking hold. Complete it or wait a few minutes for the hold to expire.",
          });
        }
        return jsonResponse(req, 409, {
          error: "SLOT_ALREADY_TAKEN",
          message: "This time slot was just reserved. Please pick another available slot.",
        });
      }

      if (
        msg.includes("DATE_OUT_OF_WINDOW") ||
        msg.includes("SLOT_IN_PAST") ||
        msg.includes("SLOT_NOT_AVAILABLE")
      ) {
        return jsonResponse(req, 409, {
          error: "SLOT_NOT_AVAILABLE",
          message: "This slot is no longer available. Please refresh and choose another slot.",
        });
      }

      console.error("reserve_consultation_slot failed:", reserveError);
      return jsonResponse(req, 500, {
        error: "RESERVATION_FAILED",
        message: "Could not reserve this slot right now. Please try again.",
      });
    }

    if (authenticatedUserId) {
      await supabase
        .from("consultation_bookings")
        .update({ user_id: authenticatedUserId })
        .eq("id", booking.id);
    }

    await supabase.from("booking_events").insert({
      booking_id: booking.id,
      event_type: "created",
      actor_type: "user",
      actor_user_id: authenticatedUserId,
      previous_state: {},
      new_state: {
        booking_date: booking.booking_date,
        slot_time: booking.slot_time,
        status: booking.status,
      },
      note: "Consultation hold created.",
    });

    const paymentMode = getPaymentMode();
    let provider: "demo" | "razorpay" = "demo";
    let providerOrderId = `demo_order_${generateRandomHex(8)}`;
    let razorpayKeyId: string | undefined;

    if (paymentMode === "razorpay_test" || paymentMode === "razorpay_live") {
      const keyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim();
      const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim();

      if (!keyId || !keySecret) {
        await supabase
          .from("consultation_bookings")
          .update({ status: "expired" })
          .eq("id", booking.id);
        return jsonResponse(req, 500, {
          error: "PAYMENT_CONFIG_MISSING",
          message: "Razorpay credentials are not configured.",
        });
      }

      const authHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
      const orderResp = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: booking.fee_paise,
          currency: booking.currency,
          receipt: booking.reference_code,
          notes: {
            booking_reference: booking.reference_code,
            booking_date: booking.booking_date,
            slot_time: booking.slot_time,
          },
        }),
      });

      if (!orderResp.ok) {
        await supabase
          .from("consultation_bookings")
          .update({ status: "expired" })
          .eq("id", booking.id);
        return jsonResponse(req, 502, {
          error: "RAZORPAY_ORDER_FAILED",
          message: "Payment gateway order creation failed. The slot hold was released.",
        });
      }

      const orderData = (await orderResp.json()) as { id?: string };
      if (!orderData.id) {
        await supabase
          .from("consultation_bookings")
          .update({ status: "expired" })
          .eq("id", booking.id);
        return jsonResponse(req, 502, {
          error: "RAZORPAY_ORDER_INVALID",
          message: "Invalid response from payment gateway.",
        });
      }

      provider = "razorpay";
      providerOrderId = orderData.id;
      razorpayKeyId = keyId;
    }

    const { error: txError } = await supabase.from("payment_transactions").insert({
      booking_id: booking.id,
      provider,
      provider_order_id: providerOrderId,
      amount_paise: booking.fee_paise,
      currency: booking.currency,
      status: "created",
    });

    if (txError) {
      await supabase
        .from("consultation_bookings")
        .update({ status: "expired" })
        .eq("id", booking.id);
      return jsonResponse(req, 500, {
        error: "PAYMENT_TX_FAILED",
        message: "Could not initialize payment transaction.",
      });
    }

    return jsonResponse(req, 201, {
      referenceCode: booking.reference_code,
      lookupToken,
      bookingDate: booking.booking_date,
      slotTime: booking.slot_time,
      slotLabel: formatSlotLabel(booking.slot_time),
      feePaise: booking.fee_paise,
      feeDisplay: formatFeeDisplay(booking.fee_paise, booking.currency),
      currency: booking.currency,
      holdExpiresAt: booking.hold_expires_at,
      paymentMode,
      provider,
      providerOrderId,
      ...(razorpayKeyId ? { razorpayKeyId } : {}),
    });
  } catch (err) {
    console.error("create-booking unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Could not process booking request.",
    });
  }
});
