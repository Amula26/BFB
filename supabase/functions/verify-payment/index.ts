import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  constantTimeEqual,
  createBookingNotification,
  createServiceClient,
  formatFeeDisplay,
  formatShortDate,
  formatSlotLabel,
  generateRandomHex,
  getClientIp,
  getPaymentMode,
  hashLookupToken,
  hashRateLimitKey,
  hmacSha256Hex,
  jsonResponse,
} from "../_shared/common.ts";

interface VerifyPaymentRequest {
  referenceCode?: string;
  lookupToken?: string;
  providerOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const body = (await req.json()) as VerifyPaymentRequest;
    const referenceCode = String(body.referenceCode ?? "").trim();
    const lookupToken = String(body.lookupToken ?? "").trim();
    const providerOrderId = String(body.providerOrderId ?? "").trim();

    if (!referenceCode || !lookupToken || !providerOrderId) {
      return jsonResponse(req, 400, {
        error: "MISSING_FIELDS",
        message: "Missing booking reference, verification token, or order identifier.",
      });
    }

    const supabase = createServiceClient();

    const ipBucketKey = await hashRateLimitKey("verify_payment_ip", getClientIp(req));
    const rateRes = await supabase.rpc("check_rate_limit", {
      p_bucket_key: ipBucketKey,
      p_max_requests: 30,
      p_window_seconds: 900,
    });

    if (rateRes.data === false) {
      return jsonResponse(req, 429, {
        error: "RATE_LIMITED",
        message: "Too many verification attempts. Please wait a few minutes.",
      });
    }

    const { data: booking, error: bookingError } = await supabase
      .from("consultation_bookings")
      .select(
        "id, user_id, reference_code, lookup_token_hash, lookup_token_expires_at, booking_date, slot_time, visitor_name, visitor_email, topic, challenge, goal, reference_url, fee_paise, currency, status, confirmed_at"
      )
      .eq("reference_code", referenceCode)
      .maybeSingle();

    if (bookingError || !booking) {
      return jsonResponse(req, 404, {
        error: "BOOKING_NOT_FOUND",
        message: "No consultation booking matched that reference.",
      });
    }

    const suppliedHash = await hashLookupToken(lookupToken);
    if (!constantTimeEqual(suppliedHash, booking.lookup_token_hash)) {
      return jsonResponse(req, 403, {
        error: "INVALID_LOOKUP_TOKEN",
        message: "Booking verification token is invalid.",
      });
    }

    if (new Date(booking.lookup_token_expires_at).getTime() <= Date.now()) {
      return jsonResponse(req, 403, {
        error: "LOOKUP_TOKEN_EXPIRED",
        message: "Booking session verification expired.",
      });
    }

    const paymentMode = getPaymentMode();
    let provider: "demo" | "razorpay" = "demo";
    let providerPaymentId = `demo_pay_${generateRandomHex(8)}`;
    let amountPaise = booking.fee_paise;
    let currency = booking.currency;
    let eventPayload: Record<string, unknown> = {
      mode: paymentMode,
      verified_via: "verify-payment",
    };

    if (paymentMode === "razorpay_test" || paymentMode === "razorpay_live") {
      const razorpayPaymentId = String(body.razorpayPaymentId ?? "").trim();
      const razorpaySignature = String(body.razorpaySignature ?? "").trim();
      const keyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim();
      const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim();

      if (!razorpayPaymentId || !razorpaySignature || !keyId || !keySecret) {
        return jsonResponse(req, 400, {
          error: "INVALID_PAYMENT_PROOF",
          message: "Payment verification fields are incomplete.",
        });
      }

      const expectedSig = await hmacSha256Hex(
        keySecret,
        `${providerOrderId}|${razorpayPaymentId}`
      );
      if (!constantTimeEqual(expectedSig, razorpaySignature)) {
        return jsonResponse(req, 400, {
          error: "INVALID_PAYMENT_SIGNATURE",
          message: "Payment signature verification failed.",
        });
      }

      const paymentResp = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}`,
        {
          headers: {
            Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
          },
        }
      );

      if (!paymentResp.ok) {
        return jsonResponse(req, 502, {
          error: "PAYMENT_LOOKUP_FAILED",
          message: "Could not verify payment status with gateway.",
        });
      }

      const paymentObj = (await paymentResp.json()) as {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };

      if (
        paymentObj.order_id !== providerOrderId ||
        (paymentObj.status !== "captured" && paymentObj.status !== "authorized")
      ) {
        return jsonResponse(req, 400, {
          error: "PAYMENT_NOT_CAPTURED",
          message: "Payment has not been captured for this order.",
        });
      }

      provider = "razorpay";
      providerPaymentId = razorpayPaymentId;
      amountPaise = Number(paymentObj.amount ?? -1);
      currency = String(paymentObj.currency ?? "");
      eventPayload = { mode: paymentMode, verified_via: "verify-payment", payment: paymentObj };
    } else if (!providerOrderId.startsWith("demo_order_")) {
      return jsonResponse(req, 400, {
        error: "INVALID_DEMO_ORDER",
        message: "Order identifier does not match active demo mode.",
      });
    }

    // Confirm transactionally inside PostgreSQL
    const { data: outcomes, error: confirmError } = await supabase.rpc(
      "confirm_booking_payment",
      {
        p_provider: provider,
        p_provider_order_id: providerOrderId,
        p_provider_payment_id: providerPaymentId,
        p_amount_paise: amountPaise,
        p_currency: currency,
        p_event_payload: eventPayload,
      }
    );

    if (confirmError || !outcomes || outcomes.length === 0) {
      console.error("confirm_booking_payment failed:", confirmError);
      return jsonResponse(req, 500, {
        error: "CONFIRMATION_FAILED",
        message: "Could not finalize booking confirmation.",
      });
    }

    const result = outcomes[0] as { outcome: string; reference_code: string | null };

    if (result.outcome === "ORDER_NOT_FOUND") {
      return jsonResponse(req, 404, {
        error: "ORDER_NOT_FOUND",
        message: "Payment order was not found.",
      });
    }

    if (result.outcome === "AMOUNT_MISMATCH") {
      return jsonResponse(req, 400, {
        error: "AMOUNT_MISMATCH",
        message: "Paid amount or currency did not match the booking fee.",
      });
    }

    if (
      result.outcome === "SLOT_LOST_REFUND_REQUIRED" ||
      result.outcome === "REFUND_REQUIRED"
    ) {
      return jsonResponse(req, 409, {
        error: result.outcome,
        message:
          "Your hold expired and another booking claimed that slot before confirmation completed. Please pick a new slot.",
      });
    }

    const { data: confirmedRow } = await supabase
      .from("consultation_bookings")
      .select(
        "reference_code, booking_date, slot_time, visitor_name, visitor_email, topic, challenge, goal, reference_url, fee_paise, currency, status, confirmed_at"
      )
      .eq("reference_code", referenceCode)
      .single();

    // Provision consulting profile & issue a single-use post-payment session token ONLY on
    // initial confirmation (never on replay), and never for admin accounts.
    let autoLogin: { tokenHash: string; email: string } | null = null;
    let autoLoginStatus:
      | "issued"
      | "already_signed_in"
      | "otp_required_existing_demo"
      | "not_eligible" = "not_eligible";

    if (result.outcome === "CONFIRMED") {
      const visitorEmail = booking.visitor_email.trim().toLowerCase();

      // Check optional caller JWT to see if the user is already signed in with this email
      let callerUserId: string | null = null;
      let callerEmail: string | null = null;
      const authHeader = req.headers.get("authorization") ?? "";
      const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
      if (bearerMatch?.[1]?.trim()) {
        const { data: callerRes } = await supabase.auth.getUser(bearerMatch[1].trim());
        callerUserId = callerRes?.user?.id ?? null;
        callerEmail = callerRes?.user?.email?.toLowerCase() ?? null;
      }

      // Check admin accounts so checkout auto-login can never target an admin identity
      let isAdminEmail = false;
      const { data: adminRows } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("is_active", true);
      for (const adminRow of adminRows ?? []) {
        const { data: adminUser } = await supabase.auth.admin.getUserById(adminRow.user_id);
        if (adminUser?.user?.email?.toLowerCase() === visitorEmail) {
          isAdminEmail = true;
          break;
        }
      }

      if (!isAdminEmail) {
        let targetUserId: string | null = booking.user_id ?? null;
        let isNewUser = false;

        if (!targetUserId) {
          const { data: createdAuth, error: createUserError } =
            await supabase.auth.admin.createUser({
              email: visitorEmail,
              email_confirm: true,
              user_metadata: { display_name: booking.visitor_name },
            });

          if (!createUserError && createdAuth?.user) {
            targetUserId = createdAuth.user.id;
            isNewUser = true;
          } else {
            const { data: existingProfile } = await supabase
              .from("learner_profiles")
              .select("user_id")
              .ilike("email", visitorEmail)
              .maybeSingle();

            if (existingProfile?.user_id) {
              targetUserId = existingProfile.user_id;
            } else {
              const { data: listed } = await supabase.auth.admin.listUsers({
                page: 1,
                perPage: 1000,
              });
              const matched = (listed?.users ?? []).find(
                (u) => u.email?.toLowerCase() === visitorEmail
              );
              targetUserId = matched?.id ?? null;
            }
          }
        }

        if (targetUserId) {
          await supabase
            .from("consultation_bookings")
            .update({ user_id: targetUserId })
            .eq("id", booking.id)
            .is("user_id", null);

          const { data: existingProf } = await supabase
            .from("learner_profiles")
            .select("user_id, display_name")
            .eq("user_id", targetUserId)
            .maybeSingle();

          if (!existingProf) {
            await supabase.from("learner_profiles").upsert(
              {
                user_id: targetUserId,
                email: visitorEmail,
                display_name: booking.visitor_name,
              },
              { onConflict: "user_id" }
            );
          } else if (!existingProf.display_name) {
            await supabase
              .from("learner_profiles")
              .update({ display_name: booking.visitor_name })
              .eq("user_id", targetUserId);
          }

          if (callerUserId === targetUserId || callerEmail === visitorEmail) {
            autoLoginStatus = "already_signed_in";
          } else if (isNewUser || paymentMode !== "demo_verified") {
            const { data: linkData, error: linkErr } =
              await supabase.auth.admin.generateLink({
                type: "magiclink",
                email: visitorEmail,
              });

            const hashedToken = linkData?.properties?.hashed_token;
            if (!linkErr && hashedToken) {
              autoLogin = { tokenHash: hashedToken, email: visitorEmail };
              autoLoginStatus = "issued";
            }
          } else {
            // Existing consulting account in zero-cost demo mode requires OTP to unlock past history
            autoLoginStatus = "otp_required_existing_demo";
          }

          await createBookingNotification(supabase, {
            recipientRole: "user",
            recipientUserId: targetUserId,
            bookingId: booking.id,
            notificationType: "booking_confirmed",
            severity: "success",
            title: `Booking confirmed · ${booking.reference_code}`,
            message: `Your 1-on-1 session is scheduled for ${formatShortDate(booking.booking_date)} at ${formatSlotLabel(booking.slot_time)} (IST).`,
            metadata: {
              referenceCode: booking.reference_code,
              bookingDate: booking.booking_date,
              slotTime: booking.slot_time,
            },
          });
        }
      }

      await createBookingNotification(supabase, {
        recipientRole: "admin",
        bookingId: booking.id,
        notificationType: "booking_confirmed",
        severity: "success",
        title: `New confirmed booking · ${booking.reference_code}`,
        message: `${booking.visitor_name} booked ${formatShortDate(booking.booking_date)} at ${formatSlotLabel(booking.slot_time)} IST (${formatFeeDisplay(booking.fee_paise, booking.currency)}).`,
        metadata: {
          referenceCode: booking.reference_code,
          bookingDate: booking.booking_date,
          slotTime: booking.slot_time,
          visitorName: booking.visitor_name,
        },
      });
    }

    return jsonResponse(req, 200, {
      outcome: result.outcome,
      paymentMode,
      autoLoginStatus,
      ...(autoLogin ? { autoLogin } : {}),
      booking: confirmedRow
        ? {
            referenceCode: confirmedRow.reference_code,
            bookingDate: confirmedRow.booking_date,
            slotTime: confirmedRow.slot_time,
            slotLabel: formatSlotLabel(confirmedRow.slot_time),
            visitorName: confirmedRow.visitor_name,
            visitorEmail: confirmedRow.visitor_email,
            topic: confirmedRow.topic,
            challenge: confirmedRow.challenge,
            goal: confirmedRow.goal,
            referenceUrl: confirmedRow.reference_url,
            feePaise: confirmedRow.fee_paise,
            feeDisplay: formatFeeDisplay(confirmedRow.fee_paise, confirmedRow.currency),
            currency: confirmedRow.currency,
            status: confirmedRow.status,
            confirmedAt: confirmedRow.confirmed_at,
          }
        : null,
    });
  } catch (err) {
    console.error("verify-payment unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to verify payment right now.",
    });
  }
});
