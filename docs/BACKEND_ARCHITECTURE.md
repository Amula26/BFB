# Build From BASE — Phase 2 Database, RLS & Edge Functions Architecture

**Status:** Finalised & security-reviewed blueprint (no Supabase project connected or deployed yet)  
**Migration artifact:** [supabase/migrations/0001_initial_consulting_schema.sql](../supabase/migrations/0001_initial_consulting_schema.sql)  
**CLI config template:** [supabase/config.example.toml](../supabase/config.example.toml)  
**Security review:** [docs/SECURITY_REVIEW_REPORT.md](SECURITY_REVIEW_REPORT.md)  
**Setup checklist:** [docs/SUPABASE_SETUP_GUIDE.md](SUPABASE_SETUP_GUIDE.md)

---

## 1. Persistence Audit: What Needs a Database vs. What Stays Static

| Area | Persisted in Postgres? | Rationale |
|---|---|---|
| **Home / Our Products** | No | Editorial hero copy, 3 Upcoming Apps, 6D framework, and `mailto:` contact stay fast and zero-cost in the static bundle. |
| **About Me** | No | Static founder statement, portrait, biography, and external profile links. |
| **Free Course (current state)** | No (deferred) | All 17 lessons (`245` topics) are `"Coming soon"` with no learner accounts or progress tracking (`Agent_Guide.md` §10). Remains in `src/data/curriculum.ts` until lessons launch. |
| **Consultation settings & rules** | **Yes** | Authoritative fee (`₹999` / `99900` paise), window (`10` days), timezone (`Asia/Kolkata`), hold TTL (`15` min), and weekly recurring slots. |
| **Availability overrides** | **Yes** | Founder-controlled full-day or single-slot blocks/opens without code redeploys. |
| **Booking records** | **Yes** | Visitor details, DB-derived `TIMESTAMPTZ` slot timestamps, booking reference (`BFB-YYYYMMDD-XXXXXX`), status lifecycle, and atomic double-booking prevention. |
| **Payment transactions & webhooks** | **Yes** | Server-verified order/payment tracking, amount/currency verification, and webhook event deduplication (`webhook_events`). |
| **Rate-limit buckets** | **Yes** | Server-only privacy-preserving IP-hash rate-limit counters (`private.rate_limit_buckets`). |
| **Founder admin allowlist** | **Yes** | Tamper-proof founder authorization table (`public.admin_users`) separate from user-editable `user_metadata`. |

---

## 2. Recommended Technology Stack & Cost Rationale

- **Database & Auth:** **Supabase Managed PostgreSQL + Supabase Auth (founder-only)** — **\$0/month** Free Tier (`500 MB` database, `50,000` MAU, `500,000` Edge Function invocations/month). Standard PostgreSQL SQL and migrations with zero lock-in.
- **Backend API:** **Supabase Edge Functions (TypeScript / Deno)** — co-located with Postgres, zero separate server hosting cost on Free Tier, strict `service_role` isolation for public booking writes.
- **Payments (when live checkout is approved):** **Razorpay** (`₹0/month` fixed fee; ~2% + GST per successful `₹999` transaction; UPI, cards, netbanking). Until live keys are configured, `PAYMENT_MODE=demo_verified` exercises full DB slot locking without charging money.
- **Transactional Emails (optional Phase 2 / required Phase 3):** **Resend** (\$0/month free tier up to `3,000` emails/month).

---

## 3. PostgreSQL Schema, Relationships & Constraints

Defined in [0001_initial_consulting_schema.sql](../supabase/migrations/0001_initial_consulting_schema.sql):

```mermaid
erDiagram
    AUTH_USERS ||--o| ADMIN_USERS : "authorizes founder"
    CONSULTATION_SETTINGS {
        integer id PK "singleton id = 1"
        text session_title
        text session_format
        text timezone "Asia/Kolkata"
        smallint slot_duration_minutes "60"
        smallint booking_window_days "10"
        integer fee_paise "99900"
        text currency "INR"
        smallint hold_minutes "15"
        timestamptz updated_at
    }
    AVAILABILITY_RULES {
        bigint id PK
        smallint weekday "0..6"
        time slot_time
        boolean is_popular
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    AVAILABILITY_OVERRIDES {
        bigint id PK
        date override_date
        time slot_time "NULL blocks full day"
        boolean is_blocked
        text reason "founder-only private note"
        timestamptz created_at
        timestamptz updated_at
    }
    CONSULTATION_BOOKINGS ||--o{ PAYMENT_TRANSACTIONS : "has"
    CONSULTATION_BOOKINGS {
        bigint id PK
        text reference_code UK "BFB-YYYYMMDD-XXXXXX"
        text lookup_token_hash "64-char SHA-256 HMAC"
        timestamptz lookup_token_expires_at
        date booking_date
        time slot_time
        timestamptz slot_start_utc
        timestamptz slot_end_utc
        text visitor_name
        text visitor_email
        text topic
        text challenge
        text goal
        text reference_url
        integer fee_paise
        text currency
        text status "pending_payment|confirmed|cancelled|completed|expired|refund_required"
        timestamptz hold_expires_at
        timestamptz confirmed_at
        timestamptz cancelled_at
        timestamptz privacy_acknowledged_at
        timestamptz created_at
        timestamptz updated_at
    }
    PAYMENT_TRANSACTIONS {
        bigint id PK
        bigint booking_id FK "ON DELETE RESTRICT"
        text provider "razorpay|demo"
        text provider_order_id UK
        text provider_payment_id UK
        integer amount_paise
        text currency
        text status "created|captured|failed|refund_pending|refunded"
        timestamptz verified_at
        jsonb event_payload
        timestamptz created_at
        timestamptz updated_at
    }
    WEBHOOK_EVENTS {
        text provider PK
        text event_id PK
        text event_type
        timestamptz processed_at
    }
```

### Key Constraints & Indexes
- **Sequential identity PKs (`bigint generated always as identity`)** on all data tables to avoid random UUIDv4 B-tree fragmentation.
- **Anti-double-booking partial unique index:** `consultation_bookings_active_slot_uidx` on `(slot_start_utc) WHERE status IN ('pending_payment', 'confirmed')`.
- **Anti-slot-hoarding partial unique index:** `consultation_bookings_pending_email_uidx` on `(lower(visitor_email)) WHERE status = 'pending_payment'` limits each email to at most one active unpaid hold at a time.
- **Override uniqueness:** Separate partial unique indexes for whole-day overrides (`slot_time IS NULL`) and slot-level overrides (`slot_time IS NOT NULL`).
- **Foreign key index & audit safety:** `payment_transactions_booking_id_idx` on `payment_transactions (booking_id)` with `ON DELETE RESTRICT`.
- **SQL `CHECK` constraints:** Enforces `reference_code` format, `64`-char `lookup_token_hash`, valid email pattern, `<= 2,000` char notes, `^https?://` on optional `reference_url`, `slot_end_utc > slot_start_utc`, non-null `hold_expires_at` when `status = 'pending_payment'`, and `timezone = 'Asia/Kolkata'`.

---

## 4. Row Level Security (RLS) & Privilege Design

All tables in `public` have `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`, and default privileges are revoked from `public`, `anon`, and `authenticated`.

| Table | `anon` Access | `authenticated` (Founder Admin via `private.is_admin()`) | `service_role` (Edge Functions) |
|---|---|---|---|
| `admin_users` | None | `SELECT` own row (`(select auth.uid()) = user_id`) | Full |
| `consultation_settings` | None | `SELECT`, `UPDATE` | Full |
| `availability_rules` | None | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | Full |
| `availability_overrides` | None | `ALL` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) | Full |
| `consultation_bookings` | None | `SELECT`, column-restricted `UPDATE (status, cancelled_at)` | Full |
| `payment_transactions` | None | `SELECT` | Full |
| `webhook_events` | None | None | Full |
| `private.rate_limit_buckets` | None | None | Full |

### Security Controls Applied
1. **Zero public Data API exposure (`anon`):** Public visitors never query or mutate tables directly via PostgREST, preventing PII leaks, hold-hoarding bypasses, and exposure of private `availability_overrides.reason` notes.
2. **Tamper-proof admin check (`private.is_admin()`):** Checks `public.admin_users` (`is_active = true`) rather than user-editable `user_metadata`. Uses `SECURITY DEFINER`, `SET search_path = ''`, and `(select auth.uid())` inside the unexposed `private` schema with `EXECUTE` revoked from `public` and `anon`.
3. **Cached RLS evaluation & modern `TO` clause:** Wraps `(select private.is_admin())` and `(select auth.uid())` in scalar subqueries and uses `TO authenticated` (no deprecated `auth.role()`).

---

## 5. Booking Availability, Timezone & Reservation Workflow

```mermaid
sequenceDiagram
    actor Visitor
    participant UI as React Frontend
    participant AvailFn as Edge Fn: get-availability
    participant BookFn as Edge Fn: create-booking
    participant PayFn as Edge Fn: verify-payment / payment-webhook
    participant DB as PostgreSQL

    Visitor->>UI: Opens /consulting (Step 1)
    UI->>AvailFn: GET ?from=YYYY-MM-DD&to=YYYY-MM-DD
    AvailFn->>DB: expire_stale_booking_holds() + compute IST slots
    AvailFn-->>UI: Available & unavailable slots per day (Asia/Kolkata)

    Visitor->>UI: Selects date + slot, enters Step 2 details, accepts Step 3 notice
    UI->>BookFn: POST booking payload
    BookFn->>DB: check_rate_limit() + reserve_consultation_slot()
    Note over BookFn,DB: Acquires pg_advisory_xact_lock on slot UTC timestamp,<br/>validates IST window, rules & overrides, creates 15m pending_payment hold
    alt Slot taken / blocked / rate-limited
        BookFn-->>UI: 409 Conflict or 429 Too Many Requests
        UI->>AvailFn: Refresh slots (Step 2 form text preserved)
    else Reserved
        BookFn-->>UI: 201 { referenceCode, lookupToken, holdExpiresAt, paymentOrder }
        alt Live Razorpay Mode
            UI->>PayFn: Verify checkout signature OR Razorpay webhook HMAC
            PayFn->>DB: confirm_booking_payment() (same advisory lock order)
            alt Slot still held or unclaimed
                DB-->>PayFn: CONFIRMED
            else Hold expired & slot taken by another visitor
                DB-->>PayFn: SLOT_LOST_REFUND_REQUIRED (booking=refund_required, tx=refund_pending)
            end
        end
        UI->>Visitor: Navigate to /booking/success (lookupToken kept in memory only)
    end
```

### Critical Concurrency & Timezone Guarantees
1. **Database-authoritative `Asia/Kolkata` -> UTC math:** `private.reserve_consultation_slot` validates `booking_date` against `(now() AT TIME ZONE 'Asia/Kolkata')::date` (`+1` to `+booking_window_days`) and derives `slot_start_utc` via `(p_booking_date + p_slot_time) AT TIME ZONE 'Asia/Kolkata'`, eliminating client/Edge runtime timezone drift.
2. **Deadlock-free deterministic lock order:** Both `reserve_consultation_slot` and `confirm_booking_payment` acquire `pg_advisory_xact_lock(hashtext('bfb_slot_' || utc_timestamp))` **before** touching rows in `payment_transactions` or `consultation_bookings`.
3. **Hold-expiry vs. late-payment race protection:** If a 15-minute hold expires just before a payment webhook arrives:
   - If nobody else took the slot, `confirm_booking_payment` safely promotes it to `confirmed`.
   - If another visitor already claimed the slot, `confirm_booking_payment` marks the booking `refund_required` and transaction `refund_pending` instead of silently overwriting or failing with `23505`.
4. **External payment order cleanup:** If `create-booking` reserves a `pending_payment` row and Razorpay order creation fails, the Edge Function immediately marks that reservation `expired` so the slot is released without waiting 15 minutes.

---

## 6. TypeScript Edge Functions Architecture (`supabase/functions/`)

```text
supabase/
├── config.example.toml                 # Per-function verify_jwt = false settings template
├── .env.example                        # Local Edge Function env & secrets template
├── migrations/
│   └── 0001_initial_consulting_schema.sql
└── functions/
    ├── _shared/
    │   ├── cors.ts                     # Strict ALLOWED_ORIGINS allowlist + Vary: Origin
    │   ├── supabaseAdmin.ts            # Service-role client + SUPABASE_DB_URL pooled client
    │   ├── auth.ts                     # Bearer JWT validation + admin_users active check
    │   ├── validation.ts               # Zod schemas & standardized error payload
    │   ├── availability.ts             # IST slot listing & override resolution
    │   └── crypto.ts                   # 256-bit lookup tokens, HMAC-SHA256 hash & timing-safe compare
    ├── get-availability/index.ts         # GET  /functions/v1/get-availability
    ├── create-booking/index.ts           # POST /functions/v1/create-booking
    ├── get-booking-confirmation/index.ts # GET  /functions/v1/get-booking-confirmation
    ├── verify-payment/index.ts           # POST /functions/v1/verify-payment
    ├── payment-webhook/index.ts          # POST /functions/v1/payment-webhook
    ├── admin-bookings/index.ts           # GET, PATCH /functions/v1/admin-bookings
    └── admin-availability/index.ts       # PUT  /functions/v1/admin-availability
```

### Endpoint Contracts & Auth Controls

| Function | `verify_jwt` | Auth / Protection | Input | Output / Errors |
|---|---|---|---|---|
| `get-availability` | `false` | Public + IP-hash rate limit + strict CORS | `from`, `to` (`YYYY-MM-DD`, max 30 days) | `200` `{ timezone, feePaise, days }` / `400` |
| `create-booking` | `false` | Public + strict IP-hash rate limit (`5 / 15m`) + 1 hold/email + strict CORS | `date`, `slotTime`, `name`, `email`, `topic`, `challenge`, `goal`, `referenceUrl`, `privacyAccepted` | `201` `{ referenceCode, lookupToken, holdExpiresAt, paymentOrder }` / `400` / `409` / `429` |
| `get-booking-confirmation` | `false` | `X-Booking-Token` HMAC-SHA256 verified against `lookup_token_hash` + 24h TTL + rate limit | `ref` query + `X-Booking-Token` header | `200` confirmation summary (no `challenge`/`goal` if expired) / `404` |
| `verify-payment` | `false` | `X-Booking-Token` + Razorpay `order_id\|payment_id` HMAC-SHA256 | `{ referenceCode, razorpayOrderId, razorpayPaymentId, razorpaySignature }` | `200` `{ status }` / `400` / `409` |
| `payment-webhook` | `false` | Raw-body Razorpay `X-Razorpay-Signature` HMAC + `webhook_events` deduplication (no browser CORS) | Razorpay webhook event | `200` idempotent ack / `401` invalid signature |
| `admin-bookings` | `false` | Bearer JWT verified via `auth.getUser(jwt)` + `public.admin_users` (`is_active = true`) + strict CORS | Query filters or `{ status }` transition | `200` / `401` / `403` |
| `admin-availability` | `false` | Same founder admin verification + strict CORS | Updated rules or date/slot overrides | `200` / `401` / `403` |

---

## 7. Data Privacy & Retention Rules

- **Minimal collection:** Only fields required for scheduling and session prep (`name`, `email`, `topic`, optional notes/reference URL).
- **Pre-submission disclosure:** Visitor explicitly acknowledges the privacy notice before `create-booking` executes (`privacy_acknowledged_at` recorded in DB).
- **No PII in URLs, logs, or `localStorage`:** `lookupToken` is sent in the `X-Booking-Token` HTTP header and held only in React memory/router state. Client IPs are never stored in plaintext (only `HMAC-SHA256(IP_HASH_PEPPER, ip)` inside `private.rate_limit_buckets`).
- **Retention & cleanup:** Expired `pending_payment` holds can be purged after 24 hours; expired rate-limit buckets are pruned periodically; completed/cancelled consultation notes follow a documented deletion/anonymisation schedule upon request (`founder@buildfrombase.com`).

---

## 8. Auth, Open Learning + LMS & Certificate Architecture (`0008_auth_lms_and_certificates_schema`)

- **Supabase Auth (Email OTP):** Passwordless 6-digit email verification via `supabase.auth.signInWithOtp` / `verifyOtp`, enabled in `src/lib/supabaseClient.ts` (`persistSession: true`, `autoRefreshToken: true`).
- **Desktop Menu Ordering:** `navigation_items` (`placement = 'desktop'`) ordered as `Our Products (1)` -> `Free Course (2)` -> `Consulting (3)` -> `About Me (4)` -> `Login (5)` (`/login`, switches label to `Account` when authenticated); `mobile_bottom` navigation remains untouched.
- **Database Tables (RLS + `FORCE ROW LEVEL SECURITY`):**
  - `public.learner_profiles` (`user_id` PK -> `auth.users`, auto-provisioned on signup via `private.handle_new_auth_user()` trigger). Learners can `SELECT`/`UPDATE` only `(select auth.uid()) = user_id`.
  - `public.course_videos` (`lesson_id`, optional `topic_id`, `slug`, `title`, `video_provider`, `external_video_id`, `duration_seconds`, `sort_order`, `is_free_open`, `is_published`) sized for the ~240 planned curriculum videos; publicly readable when `is_published = true` so anyone can learn openly without logging in.
  - `public.learner_video_progress` (`user_id`, `video_id`, `watched_seconds`, `completion_percent`, `is_completed`, `completed_at`) isolated per user (`(select auth.uid()) = user_id`).
  - `public.course_certificates` (`user_id`, `course_slug`, `recipient_name`, `certificate_code`, `total_videos_completed`, `verification_hash`) server-issued only via `service_role`; `authenticated` has `SELECT` only on own rows, and public `/verify/:code` calls `public.verify_certificate(p_certificate_code)` (`SECURITY DEFINER`).
  - `public.consultation_bookings.user_id` links confirmed/pending bookings to the signed-in visitor verified via inline Email OTP in Step 3 (`create-booking` requires bearer JWT matching `visitorEmail`).
- **Edge Functions Deployed (`verify_jwt: false`, internal `auth.getUser(jwt)` verification):**
  - `create-booking` (updated v4): requires verified user JWT matching booking email and saves `user_id`.
  - `get-workbook-url` (updated v4): requires authenticated learner (`requireAuthenticatedUser`) for published workbooks or founder admin (`requireAdminUser`) for locked workbooks; returns 60s signed URL from private `documents` bucket.
  - `admin-cms` (updated v4): allowlists `course_videos`, `course_certificates`, and `learner_profiles`.
  - `learner-dashboard` (`v3`): returns learner profile (`display_name`, `contact_phone`, `contact_note`), configurable booking policy (`cancellation_cutoff_hours`, `max_reschedules_per_booking`), lesson/topic/video progress stats, enriched booking items + payment status + `booking_events` history, and active certificate (`build-from-base-foundations`).
  - `issue-certificate` (`v2`): server-verifies `100%` completion of all published `course_videos` (`> 0`) and issues a unique `BFB-CERT-YYYYMMDD-XXXXXX` record.
  - `manage-booking` (`v1`): authenticated user actions `'update_details'`, `'reschedule'`, and `'cancel'`, invoking atomic `private.reschedule_consultation_booking` / `private.cancel_consultation_booking` RPCs and recording `booking_events`.
  - `manage-progress` (`v1`): authenticated user actions `'set_lesson_status'`, `'toggle_topic'`, `'set_last_position'`, `'reset_lesson'`, and `'reset_all'` against `learner_lesson_progress`, `learner_topic_progress`, and `learner_video_progress`.
  - `manage-account` (`v1`): authenticated user profile edits (`'update_profile'`) and Email-OTP-reauthenticated account deletion (`'delete_account'`, enforcing JWT `iat` <= 600s, cancelling active upcoming slots, anonymising retained financial booking audit logs, deleting learner progress/profile/certificates, logging `account_deletion_requests`, and calling `auth.admin.deleteUser`).

---

## 9. User-Action-to-Backend Traceability Mapping (`0011`)

| User Component | Action | Target Table(s) | Backend Operation | Auth | Permission & Audit Rule |
|---|---|---|---|---|---|
| `CoursesPage` | Browse 17 lessons & 245 topics | `course_lessons`, `course_topics`, `course_videos` | Public `SELECT` query (`contentService`) | Public (`anon`) | Reads `publish_status = 'published'` only |
| `EmailOtpForm` | Send / Verify Email OTP | `auth.users`, `learner_profiles` | `supabase.auth.signInWithOtp` / `verifyOtp` + `handle_new_auth_user` trigger | Public | Auto-provisions `learner_profiles` row |
| `BookingFlow` (Step 3) | Create + verify demo booking | `consultation_bookings`, `payment_transactions`, `booking_events` | `create-booking` -> `reserve_consultation_slot` + `verify-payment` -> `confirm_booking_payment` | User JWT | Email must match JWT; `pg_advisory_xact_lock` + `'created'`/`'payment_confirmed'` events |
| `BookingManagerPanel` | View bookings & timeline | `consultation_bookings`, `payment_transactions`, `booking_events` | `learner-dashboard` (scoped by `user_id`) | User JWT | Returns only caller's `user_id` bookings + `booking_events` |
| `BookingManagerPanel` | Edit name/topic/notes/link | `consultation_bookings`, `booking_events` | `manage-booking` (`action: 'update_details'`) | User JWT | Validates active topic & status; logs `'details_updated'` event |
| `BookingManagerPanel` | Reschedule booking slot | `consultation_bookings`, `booking_events` | `manage-booking` (`action: 'reschedule'`) -> `reschedule_consultation_booking` | User JWT | Chronological dual advisory locks + cutoff + reschedule limit check; logs `'rescheduled'` |
| `BookingManagerPanel` | Cancel eligible booking | `consultation_bookings`, `payment_transactions`, `booking_events` | `manage-booking` (`action: 'cancel'`) -> `cancel_consultation_booking` | User JWT | Enforces cutoff window; sets `'cancelled'` or `'refund_required'`; logs `'cancelled'` |
| `LessonCard` | Toggle topic / lesson / spot | `learner_topic_progress`, `learner_lesson_progress` | `manage-progress` (`toggle_topic`, `set_lesson_status`, `set_last_position`) | User JWT | Upserts by `(user_id, topic_id/lesson_id)` |
| `LessonCard` / `AuthOverlayModal` | Restart lesson / Reset all | `learner_lesson_progress`, `learner_topic_progress`, `learner_video_progress` | `manage-progress` (`reset_lesson`, `reset_all`) | User JWT | Deletes only caller's progress; preserves account & bookings |
| `AccountSettingsPanel` | Update profile details | `learner_profiles` | `manage-account` (`action: 'update_profile'`) | User JWT | Updates `display_name`, `contact_phone`, `contact_note` |
| `AccountSettingsPanel` | Delete account via fresh OTP | `account_deletion_requests`, `consultation_bookings`, `booking_events`, `learner_*`, `auth.users` | `manage-account` (`action: 'delete_account'`) + `auth.admin.deleteUser` | Fresh OTP JWT (`iat <= 600s`) | Anonymises financial booking audit records, clears PII & progress, logs deletion audit, deletes auth user |
