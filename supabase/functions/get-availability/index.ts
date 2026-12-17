import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  addCalendarDays,
  buildCorsHeaders,
  createServiceClient,
  formatFeeDisplay,
  formatSlotLabel,
  getLocalDateString,
  getPaymentMode,
  getWeekday,
  jsonResponse,
} from "../_shared/common.ts";

interface AvailabilityRuleRow {
  weekday: number;
  slot_time: string;
  is_popular: boolean;
  is_active: boolean;
}

interface AvailabilityOverrideRow {
  override_date: string;
  slot_time: string | null;
  is_blocked: boolean;
}

interface ActiveBookingRow {
  booking_date: string;
  slot_time: string;
  status: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "GET") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const supabase = createServiceClient();

    // Release lapsed 15-minute payment holds before returning live slot status
    const { error: expireError } = await supabase.rpc("expire_stale_booking_holds");
    if (expireError) {
      console.error("expire_stale_booking_holds error:", expireError.message);
    }

    const { data: settings, error: settingsError } = await supabase
      .from("consultation_settings")
      .select(
        "session_title, session_format, timezone, slot_duration_minutes, booking_window_days, fee_paise, currency, hold_minutes"
      )
      .eq("id", 1)
      .single();

    if (settingsError || !settings) {
      return jsonResponse(req, 500, {
        error: "SETTINGS_UNAVAILABLE",
        message: "Consultation settings are not available.",
      });
    }

    const timeZone = settings.timezone || "Asia/Kolkata";
    const todayLocal = getLocalDateString(new Date(), timeZone);
    const minDate = addCalendarDays(todayLocal, 1);
    const maxDate = addCalendarDays(todayLocal, settings.booking_window_days);

    const [rulesRes, overridesRes, bookingsRes] = await Promise.all([
      supabase
        .from("availability_rules")
        .select("weekday, slot_time, is_popular, is_active")
        .order("slot_time", { ascending: true }),
      supabase
        .from("availability_overrides")
        .select("override_date, slot_time, is_blocked")
        .gte("override_date", minDate)
        .lte("override_date", maxDate),
      supabase
        .from("consultation_bookings")
        .select("booking_date, slot_time, status")
        .gte("booking_date", minDate)
        .lte("booking_date", maxDate)
        .in("status", ["pending_payment", "confirmed", "rescheduled"]),
    ]);

    if (rulesRes.error || overridesRes.error || bookingsRes.error) {
      return jsonResponse(req, 500, {
        error: "AVAILABILITY_QUERY_FAILED",
        message: "Could not read consultation availability.",
      });
    }

    const rules = (rulesRes.data ?? []) as AvailabilityRuleRow[];
    const overrides = (overridesRes.data ?? []) as AvailabilityOverrideRow[];
    const bookings = (bookingsRes.data ?? []) as ActiveBookingRow[];

    const dayBlockedMap = new Map<string, boolean>();
    const slotOverrideMap = new Map<string, boolean>();

    for (const ov of overrides) {
      if (ov.slot_time === null) {
        dayBlockedMap.set(ov.override_date, ov.is_blocked);
      } else {
        slotOverrideMap.set(`${ov.override_date}|${ov.slot_time}`, ov.is_blocked);
      }
    }

    const activeBookingSet = new Set<string>(
      bookings.map((b) => `${b.booking_date}|${b.slot_time}`)
    );

    const distinctSlotTimes = Array.from(
      new Set(rules.map((r) => r.slot_time))
    ).sort();

    const slotsByDate: Record<
      string,
      Array<{
        slotTime: string;
        label: string;
        isPopular: boolean;
        isAvailable: boolean;
        reason?: "booked" | "blocked";
      }>
    > = {};

    const availableDates: Array<{ date: string; availableCount: number }> = [];

    for (let offset = 1; offset <= settings.booking_window_days; offset += 1) {
      const dateStr = addCalendarDays(todayLocal, offset);
      const weekday = getWeekday(dateStr);
      const isDayBlocked = dayBlockedMap.get(dateStr) === true;

      const dayRules = new Map<string, AvailabilityRuleRow>(
        rules.filter((r) => r.weekday === weekday).map((r) => [r.slot_time, r])
      );

      let availableCount = 0;
      const daySlots = distinctSlotTimes.map((slotTime) => {
        const rule = dayRules.get(slotTime);
        const slotOverride = slotOverrideMap.get(`${dateStr}|${slotTime}`);
        const isTaken = activeBookingSet.has(`${dateStr}|${slotTime}`);

        let isOpenBySchedule = Boolean(rule?.is_active);
        if (isDayBlocked) {
          isOpenBySchedule = false;
        } else if (slotOverride !== undefined) {
          isOpenBySchedule = !slotOverride;
        }

        const isAvailable = isOpenBySchedule && !isTaken;
        if (isAvailable) availableCount += 1;

        return {
          slotTime,
          label: formatSlotLabel(slotTime),
          isPopular: Boolean(rule?.is_popular),
          isAvailable,
          ...(isAvailable ? {} : { reason: isTaken ? ("booked" as const) : ("blocked" as const) }),
        };
      });

      slotsByDate[dateStr] = daySlots;
      availableDates.push({ date: dateStr, availableCount });
    }

    const requestedDate = new URL(req.url).searchParams.get("date");

    return jsonResponse(req, 200, {
      sessionMeta: {
        title: settings.session_title,
        format: settings.session_format,
        timezone: timeZone,
        slotDurationMinutes: settings.slot_duration_minutes,
        bookingWindowDays: settings.booking_window_days,
        feePaise: settings.fee_paise,
        feeDisplay: formatFeeDisplay(settings.fee_paise, settings.currency),
        currency: settings.currency,
        holdMinutes: settings.hold_minutes,
        paymentMode: getPaymentMode(),
      },
      dateBounds: { min: minDate, max: maxDate },
      availableDates,
      slotsByDate,
      ...(requestedDate ? { selectedDateSlots: slotsByDate[requestedDate] ?? [] } : {}),
    });
  } catch (err) {
    console.error("get-availability unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to load consultation availability right now.",
    });
  }
});
