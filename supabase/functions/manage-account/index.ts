import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  jsonResponse,
  requireAuthenticatedUser,
  sha256Hex,
} from "../_shared/common.ts";

interface ManageAccountRequest {
  action?: "update_profile" | "delete_account";
  displayName?: string;
  contactPhone?: string;
  contactNote?: string;
  reason?: string;
}

function extractJwtIssuedAtSeconds(req: Request): number | null {
  try {
    const authHeader = req.headers.get("authorization") ?? "";
    const token = /^Bearer\s+(.+)$/i.exec(authHeader.trim())?.[1]?.trim();
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const padded = parts[1].replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - (parts[1].length % 4)) % 4);
    const decoded = JSON.parse(atob(padded)) as { iat?: number };
    return typeof decoded.iat === "number" ? decoded.iat : null;
  } catch {
    return null;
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

    const body = (await req.json().catch(() => ({}))) as ManageAccountRequest;
    const action = body.action;
    const userId = auth.user.id;

    if (action === "update_profile") {
      const displayName = String(body.displayName ?? "").trim().slice(0, 120);
      const contactPhone = String(body.contactPhone ?? "").trim().slice(0, 40);
      const contactNote = String(body.contactNote ?? "").trim().slice(0, 300);

      const { data: updated, error } = await supabase
        .from("learner_profiles")
        .upsert(
          {
            user_id: userId,
            email: auth.user.email ?? "",
            display_name: displayName,
            contact_phone: contactPhone,
            contact_note: contactNote,
          },
          { onConflict: "user_id" }
        )
        .select("user_id, email, display_name, contact_phone, contact_note")
        .single();

      if (error || !updated) {
        return jsonResponse(req, 500, {
          error: "PROFILE_UPDATE_FAILED",
          message: "Could not save your profile changes.",
        });
      }

      return jsonResponse(req, 200, {
        profile: {
          userId: updated.user_id,
          email: updated.email,
          displayName: updated.display_name,
          contactPhone: updated.contact_phone,
          contactNote: updated.contact_note,
        },
      });
    }

    if (action === "delete_account") {
      // Require fresh OTP verification within the last 10 minutes (600 seconds)
      const jwtIat = extractJwtIssuedAtSeconds(req);
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (!jwtIat || nowSeconds - jwtIat > 600) {
        return jsonResponse(req, 403, {
          error: "FRESH_OTP_REQUIRED",
          message:
            "For your security, verify a fresh 6-digit email OTP before confirming account deletion.",
        });
      }

      // Guard against deleting a founder administrator account via self-service user flow
      const { data: adminCheck } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userId)
        .eq("is_active", true)
        .maybeSingle();

      if (adminCheck) {
        return jsonResponse(req, 403, {
          error: "ADMIN_ACCOUNT_PROTECTED",
          message:
            "Administrator accounts cannot be self-deleted to protect platform administration.",
        });
      }

      const reason = String(body.reason ?? "").trim().slice(0, 500);
      const userIdHash = await sha256Hex(userId);
      const emailHash = await sha256Hex((auth.user.email || userId).toLowerCase());

      // Inspect user bookings to retain financial/audit history safely (anonymised)
      const { data: userBookings } = await supabase
        .from("consultation_bookings")
        .select("id, status, slot_start_utc")
        .eq("user_id", userId);

      const bookingList = userBookings ?? [];

      // Release active unpaid holds & upcoming confirmed/rescheduled bookings cleanly before anonymisation
      for (const b of bookingList) {
        if (b.status === "pending_payment") {
          await supabase
            .from("consultation_bookings")
            .update({
              status: "cancelled",
              hold_expires_at: null,
              cancelled_at: new Date().toISOString(),
              cancelled_by: "user",
              cancellation_reason: "Account deleted by user.",
            })
            .eq("id", b.id);
        } else if (
          (b.status === "confirmed" || b.status === "rescheduled") &&
          new Date(b.slot_start_utc).getTime() > Date.now()
        ) {
          await supabase.rpc("cancel_consultation_booking", {
            p_booking_id: b.id,
            p_user_id: userId,
            p_reason: "Account deleted by user.",
          });
        }

        // Anonymise personal PII while retaining booking reference, date, fee, and payment audit trail
        await supabase
          .from("consultation_bookings")
          .update({
            visitor_name: "Deleted User",
            visitor_email: `deleted+${b.id}@redacted.invalid`,
            challenge: "",
            goal: "",
            reference_url: null,
            user_id: null,
            anonymised_at: new Date().toISOString(),
          })
          .eq("id", b.id);

        await supabase.from("booking_events").insert({
          booking_id: b.id,
          event_type: "anonymised",
          actor_type: "system",
          actor_user_id: null,
          previous_state: { status: b.status },
          new_state: { anonymised: true },
          note: "Personal fields anonymised upon verified user account deletion.",
        });
      }

      // Erase learning progress & profile records
      await Promise.all([
        supabase.from("learner_topic_progress").delete().eq("user_id", userId),
        supabase.from("learner_lesson_progress").delete().eq("user_id", userId),
        supabase.from("learner_video_progress").delete().eq("user_id", userId),
        supabase.from("course_certificates").delete().eq("user_id", userId),
        supabase.from("learner_profiles").delete().eq("user_id", userId),
      ]);

      await supabase.from("account_deletion_requests").insert({
        user_id_hash: userIdHash,
        email_hash: emailHash,
        status: "completed",
        reason,
        retained_booking_count: bookingList.length,
        requested_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
      });

      const { error: deleteUserError } = await supabase.auth.admin.deleteUser(userId);
      if (deleteUserError) {
        console.error("auth.admin.deleteUser failed:", deleteUserError);
        return jsonResponse(req, 500, {
          error: "AUTH_DELETE_FAILED",
          message: "Profile data was cleared, but auth session removal failed. Contact support.",
        });
      }

      return jsonResponse(req, 200, {
        deleted: true,
        retainedBookingsAnonymised: bookingList.length,
      });
    }

    return jsonResponse(req, 400, {
      error: "INVALID_ACTION",
      message: "Unsupported account action.",
    });
  } catch (err) {
    console.error("manage-account unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to process account request.",
    });
  }
});
