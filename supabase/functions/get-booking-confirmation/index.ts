import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  constantTimeEqual,
  createServiceClient,
  formatFeeDisplay,
  formatSlotLabel,
  getClientIp,
  getPaymentMode,
  hashLookupToken,
  hashRateLimitKey,
  jsonResponse,
} from "../_shared/common.ts";

interface ConfirmationLookupRequest {
  referenceCode?: string;
  lookupToken?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const body = (await req.json()) as ConfirmationLookupRequest;
    const referenceCode = String(body.referenceCode ?? "").trim();
    const lookupToken = String(body.lookupToken ?? "").trim();

    if (!referenceCode || !lookupToken) {
      return jsonResponse(req, 400, {
        error: "MISSING_CREDENTIALS",
        message: "Booking reference and lookup token are required.",
      });
    }

    const supabase = createServiceClient();

    const ipBucketKey = await hashRateLimitKey("lookup_booking_ip", getClientIp(req));
    const rateRes = await supabase.rpc("check_rate_limit", {
      p_bucket_key: ipBucketKey,
      p_max_requests: 40,
      p_window_seconds: 900,
    });

    if (rateRes.data === false) {
      return jsonResponse(req, 429, {
        error: "RATE_LIMITED",
        message: "Too many confirmation lookups. Please try again shortly.",
      });
    }

    const { data: booking, error } = await supabase
      .from("consultation_bookings")
      .select(
        "reference_code, lookup_token_hash, lookup_token_expires_at, booking_date, slot_time, visitor_name, visitor_email, topic, challenge, goal, reference_url, fee_paise, currency, status, confirmed_at"
      )
      .eq("reference_code", referenceCode)
      .maybeSingle();

    if (error || !booking) {
      return jsonResponse(req, 404, {
        error: "BOOKING_NOT_FOUND",
        message: "Booking confirmation not found.",
      });
    }

    const suppliedHash = await hashLookupToken(lookupToken);
    if (!constantTimeEqual(suppliedHash, booking.lookup_token_hash)) {
      return jsonResponse(req, 403, {
        error: "INVALID_LOOKUP_TOKEN",
        message: "Invalid confirmation token.",
      });
    }

    if (new Date(booking.lookup_token_expires_at).getTime() <= Date.now()) {
      return jsonResponse(req, 403, {
        error: "LOOKUP_TOKEN_EXPIRED",
        message: "Confirmation lookup link expired.",
      });
    }

    return jsonResponse(req, 200, {
      paymentMode: getPaymentMode(),
      booking: {
        referenceCode: booking.reference_code,
        bookingDate: booking.booking_date,
        slotTime: booking.slot_time,
        slotLabel: formatSlotLabel(booking.slot_time),
        visitorName: booking.visitor_name,
        visitorEmail: booking.visitor_email,
        topic: booking.topic,
        challenge: booking.challenge,
        goal: booking.goal,
        referenceUrl: booking.reference_url,
        feePaise: booking.fee_paise,
        feeDisplay: formatFeeDisplay(booking.fee_paise, booking.currency),
        currency: booking.currency,
        status: booking.status,
        confirmedAt: booking.confirmed_at,
      },
    });
  } catch (err) {
    console.error("get-booking-confirmation unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to load confirmation details.",
    });
  }
});
