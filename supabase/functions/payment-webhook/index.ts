import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  constantTimeEqual,
  createServiceClient,
  hmacSha256Hex,
  jsonResponse,
} from "../_shared/common.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET")?.trim();
  if (!webhookSecret) {
    return jsonResponse(req, 503, {
      error: "WEBHOOK_NOT_CONFIGURED",
      message: "Webhook secret is not configured in this environment.",
    });
  }

  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature")?.trim() ?? "";

    if (!signature) {
      return jsonResponse(req, 401, { error: "MISSING_SIGNATURE" });
    }

    const expectedSig = await hmacSha256Hex(webhookSecret, rawBody);
    if (!constantTimeEqual(expectedSig, signature)) {
      return jsonResponse(req, 401, { error: "INVALID_SIGNATURE" });
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            currency?: string;
            status?: string;
          };
        };
      };
    };

    const eventType = String(payload.event ?? "");
    const eventId =
      req.headers.get("x-razorpay-event-id")?.trim() ||
      `${eventType}:${payload.payload?.payment?.entity?.id ?? "unknown"}`;

    const supabase = createServiceClient();

    // Idempotent webhook event recording
    const { error: dedupError } = await supabase
      .from("webhook_events")
      .insert({
        provider: "razorpay",
        event_id: eventId,
        event_type: eventType,
      });

    if (dedupError?.code === "23505") {
      return jsonResponse(req, 200, { received: true, duplicate: true });
    }

    if (dedupError) {
      return jsonResponse(req, 500, { error: "WEBHOOK_LOG_FAILED" });
    }

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const entity = payload.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        const { error: confirmError } = await supabase.rpc("confirm_booking_payment", {
          p_provider: "razorpay",
          p_provider_order_id: entity.order_id,
          p_provider_payment_id: entity.id,
          p_amount_paise: Number(entity.amount ?? 0),
          p_currency: String(entity.currency ?? "INR"),
          p_event_payload: payload as Record<string, unknown>,
        });

        if (confirmError) {
          console.error("webhook confirm_booking_payment failed:", confirmError);
          return jsonResponse(req, 500, { error: "CONFIRM_FAILED" });
        }
      }
    }

    return jsonResponse(req, 200, { received: true });
  } catch (err) {
    console.error("payment-webhook unexpected error:", err);
    return jsonResponse(req, 500, { error: "INTERNAL_ERROR" });
  }
});
