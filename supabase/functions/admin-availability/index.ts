import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  getLocalDateString,
  jsonResponse,
  normalizeSlotTime,
  requireAdminUser,
  sanitizeAuditState,
  type AdminRole,
} from "../_shared/common.ts";

interface AdminAvailabilityRequest {
  action?:
    | "get"
    | "toggle_rule"
    | "upsert_rule"
    | "upsert_override"
    | "delete_override"
    | "update_settings";
  ruleId?: number;
  weekday?: number;
  slotTime?: string;
  isActive?: boolean;
  isPopular?: boolean;
  overrideId?: number;
  overrideDate?: string;
  isBlocked?: boolean;
  reason?: string;
  settings?: {
    slotDurationMinutes?: number;
    bookingWindowDays?: number;
    feePaise?: number;
    holdMinutes?: number;
    cancellationCutoffHours?: number;
    maxReschedulesPerBooking?: number;
  };
}

const READ_ROLES: AdminRole[] = ["founder"];
const AVAILABILITY_WRITE_ROLES: AdminRole[] = ["founder"];
const SETTINGS_WRITE_ROLES: AdminRole[] = ["founder"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const supabase = createServiceClient();
    const body = (await req.json().catch(() => ({}))) as AdminAvailabilityRequest;
    const action = body.action ?? "get";

    const requiredRoles =
      action === "update_settings"
        ? SETTINGS_WRITE_ROLES
        : action === "get"
          ? READ_ROLES
          : AVAILABILITY_WRITE_ROLES;

    const auth = await requireAdminUser(req, supabase, requiredRoles);
    if (!auth.ok) {
      return auth.response;
    }

    if (action === "get") {
      const todayIst = getLocalDateString(new Date(), "Asia/Kolkata");
      const [settingsRes, rulesRes, overridesRes] = await Promise.all([
        supabase.from("consultation_settings").select("*").eq("id", 1).single(),
        supabase
          .from("availability_rules")
          .select("*")
          .order("weekday", { ascending: true })
          .order("slot_time", { ascending: true }),
        supabase
          .from("availability_overrides")
          .select("*")
          .gte("override_date", todayIst)
          .order("override_date", { ascending: true })
          .order("slot_time", { ascending: true }),
      ]);

      if (settingsRes.error || rulesRes.error || overridesRes.error) {
        return jsonResponse(req, 500, {
          error: "QUERY_FAILED",
          message: "Unable to load consultation availability settings.",
        });
      }

      return jsonResponse(req, 200, {
        role: auth.role,
        settings: settingsRes.data,
        rules: rulesRes.data ?? [],
        overrides: overridesRes.data ?? [],
      });
    }

    if (action === "toggle_rule") {
      const ruleId = Number(body.ruleId);
      if (!ruleId || Number.isNaN(ruleId)) {
        return jsonResponse(req, 400, { error: "INVALID_RULE_ID" });
      }

      const patch: Record<string, boolean> = {};
      if (typeof body.isActive === "boolean") patch.is_active = body.isActive;
      if (typeof body.isPopular === "boolean") patch.is_popular = body.isPopular;
      if (Object.keys(patch).length === 0) {
        return jsonResponse(req, 400, { error: "EMPTY_UPDATE" });
      }

      const { data: updated, error } = await supabase
        .from("availability_rules")
        .update(patch)
        .eq("id", ruleId)
        .select("*")
        .single();

      if (error || !updated) {
        return jsonResponse(req, 400, { error: "RULE_UPDATE_FAILED", message: error?.message });
      }

      await supabase.from("admin_audit_logs").insert({
        admin_user_id: auth.userId,
        admin_role: auth.role,
        action: "toggle_availability_rule",
        entity_table: "availability_rules",
        entity_id: String(ruleId),
        previous_state: {},
        new_state: sanitizeAuditState(patch),
        note: `Updated weekly slot rule #${ruleId}.`,
      });

      return jsonResponse(req, 200, { rule: updated });
    }

    if (action === "upsert_rule") {
      const weekday = Number(body.weekday);
      const slotTime = normalizeSlotTime(String(body.slotTime ?? ""));
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !slotTime) {
        return jsonResponse(req, 400, {
          error: "INVALID_RULE",
          message: "Provide weekday (0-6) and valid slot time.",
        });
      }

      const { data: saved, error } = await supabase
        .from("availability_rules")
        .upsert(
          {
            weekday,
            slot_time: slotTime,
            is_active: body.isActive ?? true,
            is_popular: body.isPopular ?? false,
          },
          { onConflict: "weekday,slot_time" }
        )
        .select("*")
        .single();

      if (error || !saved) {
        return jsonResponse(req, 400, { error: "RULE_SAVE_FAILED", message: error?.message });
      }

      await supabase.from("admin_audit_logs").insert({
        admin_user_id: auth.userId,
        admin_role: auth.role,
        action: "upsert_availability_rule",
        entity_table: "availability_rules",
        entity_id: String(saved.id),
        previous_state: {},
        new_state: { weekday, slot_time: slotTime, is_active: saved.is_active },
        note: "Saved weekly availability rule.",
      });

      return jsonResponse(req, 200, { rule: saved });
    }

    if (action === "upsert_override") {
      const overrideDate = String(body.overrideDate ?? "").trim();
      const rawSlot = String(body.slotTime ?? "").trim();
      const slotTime = rawSlot ? normalizeSlotTime(rawSlot) : null;

      if (!DATE_RE.test(overrideDate) || (rawSlot && !slotTime)) {
        return jsonResponse(req, 400, {
          error: "INVALID_OVERRIDE",
          message: "Provide a valid override date and optional slot time.",
        });
      }

      const isBlocked = body.isBlocked ?? true;
      const reason = String(body.reason ?? "").trim().slice(0, 300);

      // Unique constraints differ between slot_time IS NULL (day override) and slot_time IS NOT NULL
      let saved;
      if (slotTime === null) {
        const { data: existing } = await supabase
          .from("availability_overrides")
          .select("id")
          .eq("override_date", overrideDate)
          .is("slot_time", null)
          .maybeSingle();

        const res = existing
          ? await supabase
              .from("availability_overrides")
              .update({ is_blocked: isBlocked, reason })
              .eq("id", existing.id)
              .select("*")
              .single()
          : await supabase
              .from("availability_overrides")
              .insert({ override_date: overrideDate, slot_time: null, is_blocked: isBlocked, reason })
              .select("*")
              .single();

        if (res.error) {
          return jsonResponse(req, 400, { error: "OVERRIDE_SAVE_FAILED", message: res.error.message });
        }
        saved = res.data;
      } else {
        const { data: existing } = await supabase
          .from("availability_overrides")
          .select("id")
          .eq("override_date", overrideDate)
          .eq("slot_time", slotTime)
          .maybeSingle();

        const res = existing
          ? await supabase
              .from("availability_overrides")
              .update({ is_blocked: isBlocked, reason })
              .eq("id", existing.id)
              .select("*")
              .single()
          : await supabase
              .from("availability_overrides")
              .insert({ override_date: overrideDate, slot_time: slotTime, is_blocked: isBlocked, reason })
              .select("*")
              .single();

        if (res.error) {
          return jsonResponse(req, 400, { error: "OVERRIDE_SAVE_FAILED", message: res.error.message });
        }
        saved = res.data;
      }

      await supabase.from("admin_audit_logs").insert({
        admin_user_id: auth.userId,
        admin_role: auth.role,
        action: "upsert_availability_override",
        entity_table: "availability_overrides",
        entity_id: String(saved.id),
        previous_state: {},
        new_state: { override_date: overrideDate, slot_time: slotTime, is_blocked: isBlocked },
        note: reason || "Updated date/slot availability override.",
      });

      return jsonResponse(req, 200, { override: saved });
    }

    if (action === "delete_override") {
      const overrideId = Number(body.overrideId);
      if (!overrideId || Number.isNaN(overrideId)) {
        return jsonResponse(req, 400, { error: "INVALID_OVERRIDE_ID" });
      }

      const { error } = await supabase
        .from("availability_overrides")
        .delete()
        .eq("id", overrideId);

      if (error) {
        return jsonResponse(req, 400, { error: "OVERRIDE_DELETE_FAILED", message: error.message });
      }

      await supabase.from("admin_audit_logs").insert({
        admin_user_id: auth.userId,
        admin_role: auth.role,
        action: "delete_availability_override",
        entity_table: "availability_overrides",
        entity_id: String(overrideId),
        previous_state: {},
        new_state: { deleted: true },
        note: `Removed availability override #${overrideId}.`,
      });

      return jsonResponse(req, 200, { deletedId: overrideId });
    }

    if (action === "update_settings") {
      const s = body.settings ?? {};
      const patch: Record<string, number> = {};
      if (typeof s.slotDurationMinutes === "number") {
        patch.slot_duration_minutes = s.slotDurationMinutes;
      }
      if (typeof s.bookingWindowDays === "number") {
        patch.booking_window_days = s.bookingWindowDays;
      }
      if (typeof s.feePaise === "number") {
        patch.fee_paise = s.feePaise;
      }
      if (typeof s.holdMinutes === "number") {
        patch.hold_minutes = s.holdMinutes;
      }
      if (typeof s.cancellationCutoffHours === "number") {
        patch.cancellation_cutoff_hours = s.cancellationCutoffHours;
      }
      if (typeof s.maxReschedulesPerBooking === "number") {
        patch.max_reschedules_per_booking = s.maxReschedulesPerBooking;
      }

      if (Object.keys(patch).length === 0) {
        return jsonResponse(req, 400, { error: "EMPTY_SETTINGS_PATCH" });
      }

      const { data: updated, error } = await supabase
        .from("consultation_settings")
        .update(patch)
        .eq("id", 1)
        .select("*")
        .single();

      if (error || !updated) {
        return jsonResponse(req, 400, {
          error: "SETTINGS_UPDATE_FAILED",
          message: error?.message || "Invalid settings values.",
        });
      }

      await supabase.from("admin_audit_logs").insert({
        admin_user_id: auth.userId,
        admin_role: auth.role,
        action: "update_consultation_settings",
        entity_table: "consultation_settings",
        entity_id: "1",
        previous_state: {},
        new_state: sanitizeAuditState(patch),
        note: "Updated consultation booking settings.",
      });

      return jsonResponse(req, 200, { settings: updated });
    }

    return jsonResponse(req, 400, { error: "INVALID_ACTION" });
  } catch (err) {
    console.error("admin-availability unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to process availability configuration request.",
    });
  }
});
