# Build From BASE — Phase 2 Backend & Database Security Review Report

**Reviewed Artifacts:**
- [supabase/migrations/0001_initial_consulting_schema.sql](../supabase/migrations/0001_initial_consulting_schema.sql)
- [docs/BACKEND_ARCHITECTURE.md](BACKEND_ARCHITECTURE.md)
- [supabase/.env.example](../supabase/.env.example)
- [supabase/config.example.toml](../supabase/config.example.toml)
- [docs/SUPABASE_SETUP_GUIDE.md](SUPABASE_SETUP_GUIDE.md)

**Review Scope:** Static architectural, SQL, RLS, concurrency, payment-integrity, timezone, and secret-management audit prior to provisioning any Supabase project.

---

## Summary of Findings & Applied Remediations

| # | Area | Severity | Weakness Identified in Initial Draft | Remediation Applied in Final Artifacts |
|---|---|---|---|---|
| 1 | Hold Expiry vs. Payment Confirmation Race | **Critical** | A 15-minute hold could expire seconds before a valid Razorpay `payment.captured` webhook arrived. If another visitor claimed the slot in the gap, confirming the first booking would fail with `23505`, leaving a paid visitor without confirmation or refund tracking. | Added `private.confirm_booking_payment()` with deterministic `pg_advisory_xact_lock` serialization, `SELECT ... FOR UPDATE` row locking, `refund_required` booking status, and `refund_pending` transaction status (`SLOT_LOST_REFUND_REQUIRED`) so no payment is silently lost. |
| 2 | Concurrent Booking Validation & Rules Bypass | **High** | `private.reserve_consultation_slot()` trusted caller-supplied UTC timestamps and fee amounts without re-validating `availability_rules`, `availability_overrides`, and the 10-day window inside the transaction. | Moved `Asia/Kolkata` window validation, `availability_rules` + `availability_overrides` checks, and `fee_paise` lookup inside `private.reserve_consultation_slot()` under the slot's advisory lock. |
| 3 | Payment Amount, Currency & Webhook Deduplication | **High** | Initial design lacked explicit `amount_paise` / `currency` cross-checking against `consultation_bookings`, webhook event deduplication, and client-callback vs. webhook race handling. | Added server-side fee/currency verification inside `confirm_booking_payment()`, `public.webhook_events` (`PRIMARY KEY (provider, event_id)`), and `verify-payment` Edge Function calling the same idempotent DB function. |
| 4 | Slot Hoarding / Rate Limiting | **High** | Without rate limiting or per-email hold limits, an automated script could hold all 60 available slots (`pending_payment`) across the 10-day window. | Added `consultation_bookings_pending_email_uidx` (max 1 unpaid hold per email) and `private.rate_limit_buckets` + `private.check_rate_limit()` using HMAC-hashed IPs (`IP_HASH_PEPPER`). |
| 5 | Lookup Token Security & PII Protection | **Medium-High** | `lookup_token_hash` lacked length/expiry constraints and explicit peppered HMAC + header-based transport rules. | Added `lookup_token_expires_at`, 64-char SHA-256 hex `CHECK` constraint, `BOOKING_TOKEN_PEPPER` HMAC hashing, and `X-Booking-Token` header transport (never query strings or `localStorage`). |
| 6 | Timezone Drift (`Asia/Kolkata` ↔ UTC) | **Medium-High** | Computing IST-to-UTC conversions in Edge Function JS risked runtime locale/offset bugs and drift between `booking_date`, `slot_time`, and `slot_start_utc`. | Locked `consultation_settings.timezone = 'Asia/Kolkata'` and moved date window checks and `AT TIME ZONE` UTC conversion directly into PostgreSQL `private.reserve_consultation_slot()`. |
| 7 | Overly Broad Admin `UPDATE` Grant & `admin_users` Suspension | **Medium** | `GRANT UPDATE ON consultation_bookings` allowed an authenticated admin client to overwrite `fee_paise` or `slot_start_utc`; `admin_users` lacked an `is_active` toggle. | Restricted PostgREST admin `UPDATE` to `(status, cancelled_at)` only, added `is_active` to `admin_users`, added email format & `pending_payment` hold `CHECK` constraints, and ensured `private` schema grants include `service_role`. |
| 8 | Supabase CLI Secret Naming & `verify_jwt` Config | **Medium** | `supabase/.env.example` listed `SUPABASE_DB_URL` alongside custom secrets without warning that `supabase secrets set` rejects `SUPABASE_*`-prefixed names in cloud projects, and lacked per-function `verify_jwt` config. | Separated built-in runtime vars from custom secrets in `supabase/.env.example` / `SUPABASE_SETUP_GUIDE.md` and added `supabase/config.example.toml` documenting `verify_jwt = false` with in-handler auth/HMAC checks. |

---

## Detailed Review by Security Domain

### 1. Concurrent Booking Attempts & Double-Booking Prevention
- **Database invariant:** `consultation_bookings_active_slot_uidx` enforces uniqueness on `slot_start_utc` whenever `status IN ('pending_payment', 'confirmed')`.
- **Serialized lock order:** Both `reserve_consultation_slot` and `confirm_booking_payment` compute the exact `slot_start_utc` and acquire `pg_advisory_xact_lock(hashtext('bfb_slot_' || utc_timestamp))` before locking rows in `payment_transactions` or `consultation_bookings`. Different slots execute with zero contention; same-slot races serialize cleanly without deadlocks.

### 2. Expired Holds & Late Payment Race Conditions
- **Hold TTL:** Reservations hold a slot for `15` minutes (`hold_minutes = 15`, enforced by `consultation_bookings_pending_hold_check`).
- **Pre-insert sweep:** `reserve_consultation_slot` expires any lapsed `pending_payment` hold on the target slot or visitor email inside the advisory lock before inserting.
- **Late payment handling:** If a visitor's hold expired and no one else took the slot, `confirm_booking_payment` promotes it to `confirmed`. If another visitor took the slot in the meantime, it transitions to `refund_required` / `refund_pending` (`SLOT_LOST_REFUND_REQUIRED`) and alerts the founder/admin workflow for immediate refund.
- **Order-creation failure rollback:** `create-booking` must catch Razorpay order-creation errors and immediately expire the just-created `pending_payment` row so failed API calls do not block slots for 15 minutes.

### 3. Payment Webhook Verification, Amount/Currency Checks & Idempotency
- **Signature checks:** `payment-webhook` verifies `X-Razorpay-Signature` against the **raw request body** using `RAZORPAY_WEBHOOK_SECRET` and constant-time comparison. `verify-payment` verifies `order_id + "|" + payment_id` using `RAZORPAY_KEY_SECRET`.
- **Authoritative price validation:** `confirm_booking_payment` checks `p_amount_paise = booking.fee_paise` and `p_currency = booking.currency` (read from `consultation_settings`, never from the client).
- **Idempotency:** `payment_transactions.provider_payment_id` is `UNIQUE`, `public.webhook_events` deduplicates `(provider, event_id)`, and `confirm_booking_payment` returns `ALREADY_CONFIRMED` cleanly on duplicate deliveries without re-sending confirmation emails.

### 4. Lookup Tokens, Rate Limiting & Visitor Privacy
- **Tokens:** `create-booking` generates 32 random bytes (`256` bits), hashes with `HMAC-SHA256(BOOKING_TOKEN_PEPPER, token)` into `lookup_token_hash` (64 hex chars), and sets `lookup_token_expires_at = now() + 24 hours`.
- **Transport:** `get-booking-confirmation` reads the token from `X-Booking-Token` header (never query params) so secrets do not leak into browser history or HTTP access logs.
- **Rate limiting:** `private.check_rate_limit()` enforces fixed-window limits in Postgres using HMAC-hashed IPs (`IP_HASH_PEPPER`), protecting `create-booking` (`5 req / 15 min`), `get-availability` (`60 req / min`), and `get-booking-confirmation` (`15 req / 15 min`).

### 5. Founder Admin Access & RLS Enforcement
- **Zero `anon` surface:** `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated` plus zero `anon` policies guarantees PostgREST cannot read bookings, payment records, or private `availability_overrides.reason` strings.
- **Non-spoofable admin check:** `private.is_admin()` queries `public.admin_users` (only populated via SQL migration/editor), avoiding `user_metadata` claims.
- **Auth lockdown:** `SUPABASE_SETUP_GUIDE.md` requires disabling public Auth sign-ups and enabling MFA on the single founder account.

### 6. `Asia/Kolkata` Timezone & UTC Conversion
- `consultation_settings.timezone` is constrained to `'Asia/Kolkata'` (UTC+05:30, no DST).
- All window checks (`tomorrow .. +10 days`), weekday extraction (`EXTRACT(DOW FROM booking_date)`), and `slot_start_utc` / `slot_end_utc` calculations happen inside PostgreSQL using `AT TIME ZONE 'Asia/Kolkata'`.

### 7. Constraints, Indexes, Foreign Keys & Transactions
- Every FK (`admin_users.user_id`, `payment_transactions.booking_id`) is indexed (PK or `payment_transactions_booking_id_idx`).
- `payment_transactions.booking_id` uses `ON DELETE RESTRICT` to protect financial audit history.
- `reserve_consultation_slot` and `confirm_booking_payment` execute as atomic single-statement Postgres function transactions.

### 8. Edge Function Auth, CORS & Secret Management
- Browser-facing Edge Functions validate `Origin` against `ALLOWED_ORIGINS`, echo only the matched origin + `Vary: Origin`, and reject unallowed origins. `payment-webhook` omits browser CORS entirely.
- Frontend `.env.local` contains **only** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_ENABLE_LIVE_BOOKING`, and optional public `VITE_RAZORPAY_KEY_ID`.

---

## Remaining Checks Required During Phase 2/3 Implementation

1. Run `supabase db advisors` (or MCP `get_advisors`) after pushing `0001_initial_consulting_schema.sql` to verify zero RLS or unindexed-FK warnings.
2. Execute automated concurrency tests against a local/staging Supabase instance (two simultaneous `create-booking` calls for the same slot, plus a hold-expiry vs. late-webhook race test).
3. Configure a scheduled cleanup job (`pg_cron` or periodic sweep) to delete expired `private.rate_limit_buckets` rows older than 24 hours and purge stale unpaid `pending_payment` bookings per the retention policy.
