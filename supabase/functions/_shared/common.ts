import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";

export interface CorsHeaders {
  "Access-Control-Allow-Origin": string;
  "Access-Control-Allow-Headers": string;
  "Access-Control-Allow-Methods": string;
  Vary: string;
}

const DEFAULT_ALLOWED_HEADERS =
  "authorization, x-client-info, apikey, content-type, x-razorpay-signature";

export function buildCorsHeaders(req: Request): CorsHeaders {
  const origin = req.headers.get("origin") ?? "";
  const allowedEnv = Deno.env.get("ALLOWED_ORIGINS")?.trim();

  if (allowedEnv) {
    const allowedList = allowedEnv
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const matchedOrigin = allowedList.includes(origin) ? origin : allowedList[0] ?? "";
    return {
      "Access-Control-Allow-Origin": matchedOrigin,
      "Access-Control-Allow-Headers": DEFAULT_ALLOWED_HEADERS,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      Vary: "Origin",
    };
  }

  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Headers": DEFAULT_ALLOWED_HEADERS,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}

export function jsonResponse(
  req: Request,
  status: number,
  payload: Record<string, unknown>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export function createServiceClient(): SupabaseClient {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in Edge Runtime");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function getPaymentMode(): "demo_verified" | "razorpay_test" | "razorpay_live" {
  const raw = Deno.env.get("PAYMENT_MODE")?.trim();
  if (raw === "razorpay_live" || raw === "razorpay_test") {
    return raw;
  }
  return "demo_verified";
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("cf-connecting-ip")?.trim() || "unknown";
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return bytesToHex(new Uint8Array(digest));
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

export async function hashLookupToken(rawToken: string): Promise<string> {
  const pepper = Deno.env.get("BOOKING_TOKEN_PEPPER")?.trim();
  if (pepper) {
    return hmacSha256Hex(pepper, rawToken);
  }
  return sha256Hex(`bfb-lookup-v1:${rawToken}`);
}

export async function hashRateLimitKey(scope: string, rawKey: string): Promise<string> {
  const pepper = Deno.env.get("IP_HASH_PEPPER")?.trim() || Deno.env.get("SUPABASE_URL") || "bfb";
  return sha256Hex(`${scope}|${pepper}|${rawKey}`);
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateLookupToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export function generateRandomCode(length: number): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateRandomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Returns YYYY-MM-DD in the given IANA timezone (Asia/Kolkata).
 */
export function getLocalDateString(date: Date, timeZone = "Asia/Kolkata"): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

/**
 * Adds whole calendar days to a YYYY-MM-DD string safely in UTC calendar arithmetic.
 */
export function addCalendarDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns Postgres EXTRACT(DOW) weekday (0 = Sunday .. 6 = Saturday) for YYYY-MM-DD.
 */
export function getWeekday(dateStr: string): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/**
 * Formats Postgres TIME ('09:30:00' or '14:00:00') -> '09:30 AM' / '02:00 PM'.
 */
export function formatSlotLabel(slotTime: string): string {
  const parts = slotTime.split(":");
  const hour24 = Number(parts[0] ?? 0);
  const minute = Number(parts[1] ?? 0);
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${period}`;
}

/**
 * Normalizes '02:00 PM' or '14:00' or '14:00:00' into '14:00:00'.
 */
export function normalizeSlotTime(input: string): string | null {
  const trimmed = input.trim().toUpperCase();
  const twelveHour = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/.exec(trimmed);
  if (twelveHour) {
    let hour = Number(twelveHour[1]);
    const minute = Number(twelveHour[2]);
    const meridiem = twelveHour[3];
    if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
    if (meridiem === "AM" && hour === 12) hour = 0;
    if (meridiem === "PM" && hour !== 12) hour += 12;
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
  }

  const twentyFourHour = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (twentyFourHour) {
    const hour = Number(twentyFourHour[1]);
    const minute = Number(twentyFourHour[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
  }

  return null;
}

export function formatFeeDisplay(feePaise: number, currency = "INR"): string {
  const major = Math.round(feePaise / 100);
  if (currency === "INR") {
    return `₹${major}`;
  }
  return `${currency} ${major}`;
}

export function formatShortDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export async function createBookingNotification(
  supabase: SupabaseClient,
  params: {
    recipientRole: "admin" | "user";
    recipientUserId?: string | null;
    bookingId: number;
    notificationType:
      | "booking_confirmed"
      | "booking_cancelled"
      | "reschedule_proposed"
      | "reschedule_accepted"
      | "reschedule_declined"
      | "reschedule_countered"
      | "reschedule_withdrawn"
      | "refund_initiated"
      | "refund_completed"
      | "session_completed";
    severity?: "info" | "success" | "warning" | "danger";
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  if (params.recipientRole === "user" && !params.recipientUserId) {
    return;
  }
  await supabase.from("booking_notifications").insert({
    recipient_role: params.recipientRole,
    recipient_user_id: params.recipientRole === "user" ? params.recipientUserId ?? null : null,
    booking_id: params.bookingId,
    notification_type: params.notificationType,
    severity: params.severity ?? "info",
    title: params.title.slice(0, 160),
    message: params.message.slice(0, 600),
    metadata: params.metadata ?? {},
  });
}

export interface AuthenticatedUser {
  id: string;
  email: string | null;
}

export async function requireAuthenticatedUser(
  req: Request,
  supabase: SupabaseClient
): Promise<{ ok: true; user: AuthenticatedUser } | { ok: false; response: Response }> {
  const authHeader = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const jwt = match?.[1]?.trim();

  if (!jwt) {
    return {
      ok: false,
      response: jsonResponse(req, 401, {
        error: "UNAUTHORIZED",
        message: "Please sign in with your email to continue.",
      }),
    };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser(jwt);
  if (userError || !userData?.user) {
    return {
      ok: false,
      response: jsonResponse(req, 401, {
        error: "INVALID_TOKEN",
        message: "Your login session has expired. Please sign in again.",
      }),
    };
  }

  return {
    ok: true,
    user: {
      id: userData.user.id,
      email: userData.user.email ?? null,
    },
  };
}

export type AdminRole = "founder";

const PII_AUDIT_KEYS = new Set([
  "email",
  "visitor_email",
  "visitor_name",
  "contact_phone",
  "contact_note",
  "challenge",
  "goal",
  "reference_url",
  "event_payload",
]);

export function sanitizeAuditState(state: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(state)) {
    if (PII_AUDIT_KEYS.has(key)) {
      out[`${key}_changed`] = value !== undefined && value !== null && value !== "";
    } else {
      out[key] = value;
    }
  }
  return out;
}

export async function requireAdminUser(
  req: Request,
  supabase: SupabaseClient,
  allowedRoles: AdminRole[] = ["founder"]
): Promise<{ ok: true; userId: string; email: string | null; role: AdminRole } | { ok: false; response: Response }> {
  const userAuth = await requireAuthenticatedUser(req, supabase);
  if (!userAuth.ok) {
    return userAuth;
  }

  const { data: adminRow, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id, role, is_active")
    .eq("user_id", userAuth.user.id)
    .eq("is_active", true)
    .eq("role", "founder")
    .maybeSingle();

  if (adminError || !adminRow || adminRow.role !== "founder") {
    return {
      ok: false,
      response: jsonResponse(req, 403, {
        error: "FORBIDDEN",
        message: "Founder administrator privileges are required.",
      }),
    };
  }

  const role = adminRow.role as AdminRole;
  if (allowedRoles && !allowedRoles.includes(role)) {
    return {
      ok: false,
      response: jsonResponse(req, 403, {
        error: "INSUFFICIENT_ROLE",
        message: "Founder administrator privileges are required.",
      }),
    };
  }

  return { ok: true, userId: userAuth.user.id, email: userAuth.user.email ?? null, role };
}

