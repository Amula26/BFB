# Build From BASE — Pre-Implementation Admin Architecture & Technical Specification (Rev 5.3)

> **STRICT IMPLEMENTATION GATE — DOCUMENTATION & INSPECTION ONLY:** Zero database migrations applied or modified, zero Edge Functions deployed or modified, zero Supabase data/policies/grants/Storage/secrets altered, zero Admin UI components created, zero frontend behavior changed, and zero destructive tests run. All test outcomes below are **unexecuted specifications** pending isolated staging execution.

> **Evidence Classification Legend**
> - `[VERIFIED-DB]` — Directly inspected on live Supabase project `qoizqgeidjzdnoqxmrvk` (`PostgreSQL 17.12 on aarch64-unknown-linux-gnu`) via `execute_sql`, `list_tables`, `list_extensions`, and `list_edge_functions`.
> - `[VERIFIED-CODE]` — Directly inspected in repository files (`src/`, `index.html`, `supabase/functions/`, `supabase/migrations/`).
> - `[VERIFIED-DOCS]` — Directly verified in official PostgreSQL 17, Razorpay Refunds API, and Supabase Auth Email OTP documentation.
> - `[PROPOSED-UNEXECUTED]` — Designed SQL, Edge Function logic, or workflow behavior **not yet deployed or executed**.
> - `[UNRESOLVED]` — External configuration, secret provisioning, legal policy confirmation, or founder decision still required.

---

## 1. Final Verification Report (Rev 5.2 -> Rev 5.3)

### 1.1 Changes Made From Rev 5.2 to Rev 5.3
1. **Strict Evidence Classification (`Section 2`):** Replaced all unexecuted `"OBSERVED RESULT"` wording with **`EXPECTED RESULT — PENDING ISOLATED TEST EXECUTION`**, recorded exact live server version (**`PostgreSQL 17.12 on aarch64-unknown-linux-gnu, compiled by gcc (GCC) 15.2.0, 64-bit`** `[VERIFIED-DB]`), documented the exact isolated staging execution protocol (`create_branch`), and strictly separated `[VERIFIED-DOCS]` syntax rules from unexecuted concurrency behavior.
2. **Durable Media Replacement Lifecycle (`Section 4`):** Replaced the single-step compensate-on-error assumption with persistent `public.media_replacement_operations` (`uploaded` -> `committing` -> `committed` | `failed` | `reconciliation_required`), unique `operation_uuid`, idempotent `private.commit_media_replacement(p_operation_uuid)`, DB inspection before any cleanup after lost/timed-out RPC responses, DB reference guards preventing deletion of any active/versioned asset, `cleanup_status` retry queue, and all 5 required failure scenarios.
3. **Hardened Founder Manual Refund Link Workflow (`Section 3.3`):** Added mandatory live Razorpay `GET /v1/refunds/{rfnd_id}` + `GET /v1/payments/{pay_id}/refunds` validation, exact `payment_id`/`amount`/`currency` checks, contradictory `notes.op_id` rejection, `> 1` active refund blocker, founder-only authorization + required text reason, and dual immutable logging (`booking_events` + `admin_audit_logs`).
4. **Complete Learner-Owned & Learner-Linked Table Inventory (`Section 5.3`):** Audited every table in `public` and `private` schemas on `qoizqgeidjzdnoqxmrvk` (`[VERIFIED-DB]`), documenting `SELECT`, `INSERT`/`UPDATE`/`DELETE` privileges, RLS enforcement, Edge Function checks, `service_role` access, direct REST bypass tests, behavior across `requested`/`processing`/`failed`/`completed`, and why gateway/catalog/rate-limit tables (`webhook_events`, `private.rate_limit_buckets`, `payment_transactions`, `payment_refund_operations`, public CMS) are intentionally exempt from learner deletion-lock blocking.
5. **Migration `0012` Readiness Assessment (`Section 1.4`):** Clearly separated documentation completion from implementation readiness and defined exact test evidence required before rollout.

### 1.2 Verified Facts vs Proposed Design (`[VERIFIED-*]` vs `[PROPOSED-UNEXECUTED]`)
- **Verified Live Database Facts `[VERIFIED-DB]`:**
  - Engine: `PostgreSQL 17.12 on aarch64-unknown-linux-gnu, compiled by gcc (GCC) 15.2.0, 64-bit`.
  - Extensions: `pg_cron` (`1.6.4`) is **not installed** (`installed_version: null`).
  - `public.admin_users`: `0` rows; `authenticated` has `SELECT` only (`admin_users_select_own`); `service_role` currently holds `TRUNCATE` & `TRIGGER`; only trigger is `set_admin_users_updated_at`.
  - Learner tables: `learner_profiles` currently grants `INSERT, SELECT, UPDATE` to `authenticated` (with only `auth.uid() = user_id` check); `learner_lesson_progress`, `learner_topic_progress`, `learner_video_progress` grant `INSERT, SELECT, UPDATE, DELETE` to `authenticated` (with only `auth.uid() = user_id` check); `consultation_bookings`, `payment_transactions`, `booking_events`, `course_certificates`, `account_deletion_requests` grant `SELECT` only to `authenticated`; `webhook_events` and `private.rate_limit_buckets` have zero `anon`/`authenticated` grants.
  - Media & curriculum: `25` rows in `media_assets` across `6` buckets (`19` SVGs, `5` PNG/WebP, `0` PDFs, `0` Storage RLS policies); `17` lessons, `245` topics, `17` workbooks (`coming_soon`), `0` published videos.
- **Verified Repository Code Facts `[VERIFIED-CODE]`:**
  - `src/services/lmsService.ts:325` calls `supabase.from('learner_video_progress').upsert(...)` directly via PostgREST (`authenticated`).
  - `Header.tsx:18`, `HeroSection.tsx:88`, `ProductCard.tsx:18`, and `AboutPage.tsx:84` still read legacy mirror URL fields (`logoUrl`, `heroImageUrl`, `imageSrc`, `portraitUrl`), while `App.tsx:70-73` and `RemoteSvgIcon.tsx` read `media_assets.public_url`.
  - `payment-webhook/index.ts` handles only `payment.captured` and `order.paid` with `webhook_events` deduplication (`23505`).
  - `admin-media-upload/index.ts:72-78` performs regex-only SVG filtering (`<script|on[a-z]=|javascript:`).
- **Proposed & Unexecuted `[PROPOSED-UNEXECUTED]`:** All Migration `0012` SQL (`admin_users` statement/TRUNCATE triggers, `payment_refund_operations`, `media_replacement_operations`, `media_asset_versions`, `admin_audit_logs`, deletion-lock RPCs/RLS tightening, privilege revocations), all new/updated Edge Functions, and Admin UI panels.

### 1.3 Unresolved Risks & Required Test Evidence Before Rollout
- **Unresolved Risks:**
  1. `19` live SVGs exist read-only; if new Admin SVG upload is enabled without strict finite-grammar XML parsing, public Storage SVG URLs could host executable XML/SVG payloads. (**Recommended mitigation:** PNG/WebP/JPEG/ICO-only new uploads in v1.)
  2. Default Supabase Magic Link email templates emit `{{ .ConfirmationURL }}` rather than `{{ .Token }}` (`[VERIFIED-DOCS]`); unconfigured templates break 6-digit login and OTP deletion verification.
  3. Zero active founder rows in `admin_users` (`[VERIFIED-DB]`) until manual founder SQL bootstrap.
  4. `owner`/`postgres` SQL sessions can still bypass triggers via DDL (`ALTER TABLE ... DISABLE TRIGGER`); restricted to trusted Supabase migrations/SQL Editor only.
- **Exact Test Evidence Required Before Production Go-Live:**
  - Executed 2-session `PostgreSQL 17.12` logs on an isolated preview branch proving `AT-01` (`READ COMMITTED`, `REPEATABLE READ`, `SERIALIZABLE`, plus `40001` retry -> `P0001`), `AT-02` (`TRUNCATE`), `AT-03` (refund reconciliation + manual link), `AT-04` (media replacement commit/timeout/orphan-cleanup recovery across all 5 scenarios), `AT-05` (full-table REST bypass `42501` tests across deletion lock states), and `AT-06` (audit minimisation + IST KPI query bounds).

### 1.4 Migration `0012` Review Verdict
- **Design Verdict:** Architecture specification is sufficiently complete **to authorize drafting Migration `0012` SQL for dedicated line-by-line SQL security review**.
- **Deployment Verdict:** **NOT approved for execution or implementation yet.** Implementation begins only after (1) explicit founder approval of Rev 5.3 + Section 8 unresolved items, and (2) separate approval of the drafted `0012` SQL file.

---

## 2. Founder Protection Triggers, `TRUNCATE` Guard & Isolation Specification

### 2.1 Live Baseline & PostgreSQL 17 Documentation Rules
- **Target Engine `[VERIFIED-DB]`:** `PostgreSQL 17.12 on aarch64-unknown-linux-gnu`.
- **Live `public.admin_users` State `[VERIFIED-DB]`:** `authenticated` = `SELECT` only; `service_role` = `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE`; `postgres` = all; single live trigger `set_admin_users_updated_at` (`BEFORE UPDATE FOR EACH ROW`).
- **PostgreSQL Trigger Syntax Constraints `[VERIFIED-DOCS]`:**
  1. `REFERENCING OLD TABLE AS old_rows` is permitted **only** on **`AFTER`** statement-level triggers (`FOR EACH STATEMENT`) and **only** for a single event (`UPDATE` or `DELETE` separately — never combined `UPDATE OR DELETE`, never `INSERT`, never `TRUNCATE`, never `UPDATE OF col`).
  2. `TRUNCATE` triggers support **only `BEFORE TRUNCATE FOR EACH STATEMENT`**.
  3. PL/pgSQL trigger functions inspecting outer statement effects plus latest committed state in `READ COMMITTED` **must be declared `VOLATILE`**.

### 2.2 Exact Proposed SQL Implementation (`0012` `[PROPOSED-UNEXECUTED]`)

```sql
revoke truncate, trigger on public.admin_users from public, anon, authenticated, service_role;

create or replace function private.lock_admin_users_mutation()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('bfb_admin_founders_guard'));
  return null;
end;
$$;

create or replace function private.forbid_admin_users_truncate()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
begin
  raise exception 'TRUNCATE_FORBIDDEN: public.admin_users cannot be truncated.'
    using errcode = 'P0001';
end;
$$;

create or replace function private.enforce_last_active_founder()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_touched_active_founder boolean := false;
  v_remaining_active_founders integer := 0;
begin
  select exists (
    select 1
    from old_rows o
    where o.role = 'founder'
      and o.is_active = true
  ) into v_touched_active_founder;

  if not v_touched_active_founder then
    return null;
  end if;

  select count(*)
  into v_remaining_active_founders
  from (
    select a.user_id
    from public.admin_users a
    where a.role = 'founder'
      and a.is_active = true
    order by a.user_id
    for update
  ) active_founders;

  if v_remaining_active_founders < 1 then
    raise exception 'LAST_ADMIN_PROTECTED' using errcode = 'P0001';
  end if;

  return null;
end;
$$;

drop trigger if exists admin_users_before_stmt_lock on public.admin_users;
create trigger admin_users_before_stmt_lock
  before insert or update or delete on public.admin_users
  for each statement
  execute function private.lock_admin_users_mutation();

drop trigger if exists admin_users_before_truncate_guard on public.admin_users;
create trigger admin_users_before_truncate_guard
  before truncate on public.admin_users
  for each statement
  execute function private.forbid_admin_users_truncate();

drop trigger if exists admin_users_after_update_founder_guard on public.admin_users;
create trigger admin_users_after_update_founder_guard
  after update on public.admin_users
  referencing old table as old_rows
  for each statement
  execute function private.enforce_last_active_founder();

drop trigger if exists admin_users_after_delete_founder_guard on public.admin_users;
create trigger admin_users_after_delete_founder_guard
  after delete on public.admin_users
  referencing old table as old_rows
  for each statement
  execute function private.enforce_last_active_founder();
```

### 2.3 Application Handling of `SQLSTATE 40001`, Retries & Re-Authorisation (`[PROPOSED-UNEXECUTED]`)
- **Which errors may be retried:**
  - **`40001` (`serialization_failure`):** **YES**, strictly via full transaction **`ROLLBACK`** followed by a fresh transaction (`maxAttempts = 2`), **after** mandatory re-authorisation (`requireAdminUser` re-verifying the caller's own `admin_users` row is still `is_active = true AND role = 'founder'`) and re-reading live active founders before re-issuing the mutation. If another concurrent transaction already deactivated sibling founder `u1`, the fresh retry sees `0` remaining active founders and fails deterministically with **`P0001 LAST_ADMIN_PROTECTED`** -> HTTP `409`.
  - **`P0001` (`LAST_ADMIN_PROTECTED`)** & **`P0001` (`TRUNCATE_FORBIDDEN`)**: **NEVER retry** — surface terminal HTTP `409` / `403`.
  - **`42501` (`insufficient_privilege`)**: **NEVER retry** — unauthorized SQL privilege rejection.
- **Trusted Owner/Superuser Boundary:** Ordinary `authenticated`, `anon`, and `service_role` SQL connections cannot bypass `DELETE`/`UPDATE`/`TRUNCATE` protections. Only `postgres`/superuser migration roles could execute `ALTER TABLE ... DISABLE TRIGGER`, which is never exposed to any application function.

### 2.4 Isolated Staging Procedure & Unexecuted Two-Session Concurrency Tests (`[PROPOSED-UNEXECUTED]`)
- **Staging Procedure:** Create ephemeral Supabase preview branch (`create_branch`) on `PostgreSQL 17.12` -> apply `0012` -> seed 2 synthetic test `auth.users` & 2 `public.admin_users` (`u1='...0001'`, `u2='...0002'`, both `role='founder', is_active=true`) -> open two separate TCP `psql` / Node `pg` sessions -> capture exact SQL outputs -> delete staging branch.

1. **Test 1 — `READ COMMITTED` (2 Concurrent Sessions):**
   - Session 1: `BEGIN ISOLATION LEVEL READ COMMITTED; UPDATE public.admin_users SET is_active = false WHERE user_id = '...0001';` (pauses before `COMMIT`).
   - Session 2: `BEGIN ISOLATION LEVEL READ COMMITTED; UPDATE public.admin_users SET is_active = false WHERE user_id = '...0002';`
   - Session 1: `COMMIT;` -> Session 2 resumes, then `ROLLBACK` on error.
   - **EXPECTED RESULT — PENDING ISOLATED TEST EXECUTION:** Session 2 blocks on `pg_advisory_xact_lock` until Session 1 commits; Session 1 succeeds (`1` founder left); Session 2 resumes, its `VOLATILE` `AFTER UPDATE` inner `SELECT ... FOR UPDATE` sees committed `u1 = false` and outer `u2 = false` (`count = 0`), failing with **`ERROR: P0001: LAST_ADMIN_PROTECTED`**. Active founders remaining = `1` (`u2`).
2. **Test 2 — `REPEATABLE READ` (2 Concurrent Sessions + Auth Retry):**
   - Both Session 1 and Session 2 run `BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT user_id, is_active FROM public.admin_users;` (establishing snapshot `t0`).
   - Session 1 updates `u1` -> `false`; Session 2 concurrently updates `u2` -> `false` (blocks on advisory lock); Session 1 executes `COMMIT;`.
   - **EXPECTED RESULT — PENDING ISOLATED TEST EXECUTION:** Session 1 commits (`u1 = false, u2 = true`); Session 2 resumes, `AFTER UPDATE` `SELECT ... FOR UPDATE` hits Session 1's committed change on `u1` and fails with **`ERROR: 40001: could not serialize access due to concurrent update`**; after `ROLLBACK`, re-authorising caller (`u2`) and retrying `UPDATE u2` in a fresh transaction fails with **`ERROR: P0001: LAST_ADMIN_PROTECTED`**. Active founders remaining = `1` (`u2`).
3. **Test 3 — `SERIALIZABLE` (2 Concurrent Sessions + Auth Retry):**
   - Session 1 & Session 2 both run `BEGIN ISOLATION LEVEL SERIALIZABLE;` and update `u1` and `u2` respectively (Session 2's snapshot `t0` taken at `UPDATE` start before advisory lock wait). Session 1 commits.
   - **EXPECTED RESULT — PENDING ISOLATED TEST EXECUTION:** Session 1 commits; Session 2 fails with **`SQLSTATE 40001`** on `FOR UPDATE`; controlled `ROLLBACK` -> fresh caller re-auth -> retry fails with **`ERROR: P0001: LAST_ADMIN_PROTECTED`**. Active founders remaining = `1` (`u2`).
4. **Test 4 — `TRUNCATE`, Multi-Row Role Downgrade & Bootstrap:**
   - **EXPECTED RESULT — PENDING ISOLATED TEST EXECUTION:**
     - `SET ROLE service_role; TRUNCATE public.admin_users;` -> **`ERROR: 42501: permission denied for table admin_users`**.
     - Privileged SQL `TRUNCATE public.admin_users;` -> **`ERROR: P0001: TRUNCATE_FORBIDDEN`** (via `admin_users_before_truncate_guard`).
     - `UPDATE public.admin_users SET role = 'support_admin';` -> **`ERROR: P0001: LAST_ADMIN_PROTECTED`**.
     - `INSERT` of initial founder on empty `admin_users` & reactivating deactivated founder (`is_active = true`) -> **SUCCEED**.

---

## 3. Razorpay Refund Safety, Strict Matching & Founder Manual Reconciliation

### 3.1 Request Spec & Strict Matching Hierarchy (`[VERIFIED-DOCS]` + `[PROPOSED-UNEXECUTED]`)
- **Authoritative Refund ID:** `public.payment_refund_operations.provider_refund_id` (`payment_transactions.refund_id` omitted as redundant).
- **Pre-Gateway Persistence:** `private.begin_refund_operation(...)` commits `payment_refund_operations` (`status = 'initiated'`, `amount_paise = tx.amount_paise`, `currency = 'INR'`, `idempotency_key = UUIDv4`) returning immutable `op.id` (`42`) **before** calling Razorpay.
- **Exact Request:** `POST https://api.razorpay.com/v1/payments/{pay_id}/refund` with header `X-Refund-Idempotency: <op.idempotency_key>` (`[VERIFIED-DOCS]`), omitted `amount` (full refund only `[VERIFIED-DOCS]`), `"receipt": "rfnd-op-42"`, and `"notes": { "op_id": "42", "booking_id": "108", "booking_reference": "...", "payment_transaction_id": "77", "idempotency_key": "..." }`. Retries on `'initiated'`/`'reconciliation_required'` reuse the exact same `op.id`, `idempotency_key`, and JSON body.
- **Strict Matching Hierarchy (`GET /v1/payments/{id}/refunds` & Webhooks):**
  - Pre-filter invariant: `r.payment_id === tx.provider_payment_id && r.amount === tx.amount_paise && r.currency === tx.currency` (amount-only and receipt-only matching **strictly prohibited**).
  - **Rule 1 (`op.provider_refund_id` present):** MUST match `r.id === op.provider_refund_id`. Halt -> `'reconciliation_required'` if `r.notes?.op_id` conflicts (`!== String(op.id)`) or `receipt` references another op.
  - **Rule 2 (`op.provider_refund_id` null):** Require exact `r.notes?.op_id === String(op.id)`. `receipt === 'rfnd-op-' + op.id` is corroborating evidence only (cannot promote missing `notes.op_id`, and cannot override a conflicting `op_id` or `provider_refund_id`).
  - **Rule 3 (Multiplicity):** `> 1` non-failed refund (`pending`/`processed`) or `> 1` sharing `notes.op_id` halts in `'reconciliation_required'`.

### 3.2 Founder Manual Refund Reconciliation (`link_verified_gateway_refund` `[PROPOSED-UNEXECUTED]`)
Used **only** when automatic reconciliation halts in `'reconciliation_required'` (e.g., manual Razorpay Dashboard refund or stripped `notes` on a live gateway refund):

1. **Authorization & Required Founder Input:** Restricted strictly to active **`founder`** role (never `support_admin` or `booking_admin`). Requires `bookingId`, `refundOpId`, explicit entry of `confirmRefundId` (`^rfnd_[A-Za-z0-9]+$`), explicit `confirmedGatewayEvidence = true`, and mandatory `reason` (`10..500` non-whitespace chars).
2. **Mandatory Live Razorpay API Verification (Never Trusts Manual Input Alone):**
   - Calls Razorpay directly: `GET https://api.razorpay.com/v1/refunds/{confirmRefundId}` **AND** `GET https://api.razorpay.com/v1/payments/{tx.provider_payment_id}/refunds`.
   - **Validation Checks (reject HTTP `409` / `400` if ANY fails):**
     - `r.id === confirmRefundId`
     - `r.payment_id === tx.provider_payment_id`
     - `r.amount === tx.amount_paise` (full payment refund required; partial amounts rejected `409 PARTIAL_REFUND_UNSUPPORTED`)
     - `r.currency === tx.currency` (`'INR'`)
     - **Duplicate-refund check:** `confirmRefundId` MUST NOT already exist on any other `payment_refund_operations` row (`provider_refund_id` `UNIQUE` constraint), and `op.provider_refund_id` must be either `null` or equal to `confirmRefundId`. If `GET /payments/{id}/refunds` contains `> 1` non-failed (`pending`/`processed`) refund -> reject `409 MULTIPLE_ACTIVE_REFUNDS_DETECTED`.
     - **Contradictory evidence check:** If `r.notes?.op_id` is non-empty AND `r.notes.op_id !== String(op.id)`, OR `r.receipt` matches `rfnd-op-<other_id>` (`other_id !== String(op.id)`) -> reject **`409 CONTRADICTORY_GATEWAY_EVIDENCE`**. (Manual link only bridges **missing/untagged** metadata on the exact payment, never steals an ID mapped to another op.)
3. **Deterministic State Update & Immutable Audit Trail:**
   - Verified Razorpay `status === 'processed'` -> atomically sets `op.status = 'processed'`, `op.provider_refund_id = r.id`, `op.processed_at = now()`, `tx.status = 'refunded'`, `booking.status = 'cancelled'`.
   - Verified Razorpay `status === 'pending'` -> sets `op.status = 'processing'`, stores `provider_refund_id = r.id`, preserves `tx.status = 'refund_pending'`, `booking.status = 'refund_required'`.
   - Verified Razorpay `status === 'failed'` -> sets `op.status = 'failed'`, `tx.status = 'refund_failed'`, preserves `booking.status = 'refund_required'`.
   - Inserts **both** immutable `booking_events` (`actor_type = 'admin'`, `actor_user_id = founderUid`, `event_type`, `previous_state`, `new_state`, `note = reason`) **AND** `admin_audit_logs` (`action = 'manual_link_gateway_refund'`, `admin_user_id = founderUid`, timestamp, `entity_id = op.id`, sanitized `previous_state`/`new_state`, `reason`).

---

## 4. Media Replacement — Durable Operation Lifecycle & Ambiguous Commit Recovery (`[PROPOSED-UNEXECUTED]`)

### 4.1 Persistent Operation Table (`public.media_replacement_operations`)
To eliminate the risk of deleting a Storage object whose database RPC actually committed (lost response / timeout):
- **Columns:** `id bigint PK`, `operation_uuid uuid not null unique`, `media_asset_id bigint not null references media_assets(id) on delete restrict`, `initiated_by uuid not null`, `target_bucket text not null`, `old_storage_path text not null`, `new_storage_path text not null`, `new_public_url text null`, `new_file_type text not null`, `new_mime_type text not null`, `new_file_size integer not null check (new_file_size >= 0)`, `new_width integer null`, `new_height integer null`, `new_alt_text text not null default ''`, `new_description text not null default ''`, `status text not null check (status in ('uploaded','committing','committed','failed','reconciliation_required'))`, `cleanup_status text not null default 'not_needed' check (cleanup_status in ('not_needed','pending_delete','deleted','delete_failed'))`, `committed_version_id bigint null references media_asset_versions(id) on delete restrict`, `error_message text not null default ''`, `created_at`, `updated_at`, `completed_at`.
- **Same-Asset Concurrency Lock:**
  ```sql
  create unique index media_replacement_one_active_uidx
    on public.media_replacement_operations (media_asset_id)
    where status in ('uploaded', 'committing', 'reconciliation_required');
  ```

### 4.2 Media Replacement State Diagram & Lifecycle

```mermaid
stateDiagram-v2
    [*] --> uploaded : Storage 200 (versioned path) + op row persisted (operation_uuid)
    uploaded --> committing : private.commit_media_replacement(operation_uuid) starts
    committing --> committed : atomic DB swap + archive + 4 mirror URLs synced (cleanup='not_needed')
    committing --> failed : DB exception rolled back -> verify 0 DB refs -> Storage.remove (pending_delete -> deleted|delete_failed)
    uploaded --> reconciliation_required : RPC timeout / lost HTTP response (guarded WHERE status IN ('uploaded','committing'))
    committing --> reconciliation_required : RPC timeout / lost HTTP response
    reconciliation_required --> committed : inspect DB finds op='committed' OR media_assets.storage_path=new_storage_path
    reconciliation_required --> committed : retry idempotent commit_media_replacement succeeds
    reconciliation_required --> failed : confirmed uncommitted -> safe orphan cleanup (pending_delete -> deleted|delete_failed)
```

### 4.3 Mandatory Recovery & Orphan Safety Rules
1. **Idempotent Database Commit (`private.commit_media_replacement(p_operation_uuid)`):** Locks `op` & `media_assets` (`FOR UPDATE`). If `op.status = 'committed'`, immediately returns `{ outcome: 'ALREADY_COMMITTED', asset, versionId }` cleanly with zero duplicate version rows.
2. **Inspect DB Before Cleanup on Any Timeout/Ambiguity:** After RPC timeout or lost response, Edge Function NEVER triggers Storage deletion immediately! It runs `UPDATE ... SET status = 'reconciliation_required' WHERE operation_uuid = $1 AND status IN ('uploaded', 'committing')` (never overwriting `'committed'`). Reconciler inspects `op.status` and canonical `media_assets.storage_path`:
   - If `op.status = 'committed'` OR `media_assets.storage_path = op.new_storage_path` -> sync op `'committed'`, `cleanup_status = 'not_needed'`, **do NOT delete the file**.
3. **Never Delete Referenced Files:** Before ANY `Storage.remove([path])`, server runs a hard SQL reference check verifying `path` does **not** appear in `public.media_assets.storage_path` OR `public.media_asset_versions.storage_path`.
4. **Retryable Cleanup & Orphan Detection:** Failed Storage removals set `cleanup_status = 'delete_failed'` (preserving full bucket/path metadata for one-click **Retry Storage Cleanup** in Admin Media Library + scheduled reconciliation scanning `storage.objects` against `media_assets ∪ media_asset_versions`).

### 4.4 Complete 5-Scenario Failure Recovery Matrix (`[PROPOSED-UNEXECUTED]`)

| Failure Scenario | Immediate DB & Storage State | Recovery Behaviour & Invariant Preserved |
|---|---|---|
| **1. Upload succeeds, RPC fails before commit** (e.g. validation error / PG roll back) | `new_storage_path` in Storage; `op` fails back -> `status='failed', cleanup_status='pending_delete'`; `media_assets` still points to `old_storage_path`. | DB check verifies `0` refs to `new_storage_path` -> `Storage.remove([new_storage_path])` -> `cleanup_status='deleted'`. Zero impact on live site. |
| **2. RPC commits in Postgres, response is lost / Edge times out** | `media_assets` + mirror columns already point to `new_storage_path`; `op.status='committed'` (`WHERE status IN ('uploaded','committing')` guard prevents downgrade). | Admin/client reconciliation queries DB, sees `op.status='committed'` (or re-calls idempotent `commit_media_replacement` -> `'ALREADY_COMMITTED'`). New file is **never** deleted. |
| **3. RPC fails AND Storage cleanup `remove()` also fails** | `op.status='failed'`, **`cleanup_status='delete_failed'`**; `media_assets` untouched on `old_storage_path`. | Admin Overview Alert & Media Library "Pending Cleanups" surfaces `op.id` with retryable **Clean Up Orphan Object** button (or Storage re-scan detects unreferenced path). |
| **4. Two concurrent replacements target same `media_asset_id`** | First inserts `op #1` (`uploaded`); second violates `media_replacement_one_active_uidx` (`23505`). | Second request fails cleanly **before or immediately on lock** (`409 REPLACEMENT_IN_PROGRESS`), preventing Storage upload overwrite or version race. |
| **5. Old asset still needed for rollback** | `old_storage_path` remains in Storage untouched; archived cleanly in `media_asset_versions` (`ON DELETE RESTRICT`). | Founder clicks **Rollback to Version** -> verifies `old_storage_path` still exists in Storage -> creates new rollback `op` calling `commit_media_replacement` to swap `media_assets` + all 4 mirror URLs back safely. |

*(Preserved from Rev 5.2: React readers in `Header.tsx:18`, `HeroSection.tsx:88`, `ProductCard.tsx:18`, `AboutPage.tsx:84`, `App.tsx:70-73`, `RemoteSvgIcon.tsx`, `LessonCard.tsx:213`, and v1 format decision in Section 7.)*

---

## 5. Complete Account Deletion Lock Coverage & Table Inventory

### 5.1 Authoritative Evaluator & Reconciliation Rules (`[PROPOSED-UNEXECUTED]`)
- `public.account_deletion_requests` is system of record (`status`, `challenge_expires_at`, `consumed_at`); `public.learner_profiles.deletion_status` is cached summary (`INSERT/UPDATE/DELETE` revoked from `authenticated`).
- Single shared evaluator **`private.get_effective_deletion_lock(p_user_id uuid)`** enforces precedence `'failed'` > `'processing'` (or `consumed_at IS NOT NULL`) > active `'requested'` (`consumed_at IS NULL AND challenge_expires_at > now()`) > `'none'`. Neither `'processing'` nor `'failed'` may ever be unlocked automatically without verified founder `reconcile_deletion`.
- *(6-Scenario Reconciliation Matrix retained cleanly from Rev 5.2 Section 5.1.)*

### 5.2 Full Inventory: Every Learner-Owned & Learner-Linked Table (`[VERIFIED-DB]` + `[PROPOSED-UNEXECUTED]`)

| Table (`schema.name`) | `SELECT` Perms (`anon` / `auth` `[VERIFIED-DB]`) | `INSERT/UPDATE/DELETE` Perms (`[VERIFIED-DB]` -> `0012` `[PROPOSED]`) | RLS Lock Enforcement (`0012` `[PROPOSED]`) | Edge Function & `service_role` Access | Direct REST Bypass Test (`authenticated` JWT) | Expected State Behaviour (`requested` / `processing` / `failed` / `completed`) |
|---|---|---|---|---|---|---|
| **`public.learner_profiles`** | `anon`: None; `auth`: `SELECT` own | **Live `[VERIFIED-DB]`:** `INSERT, UPDATE`. **0012:** **`REVOKE INSERT, UPDATE, DELETE`** | `SELECT` gated by `is_learner_readable()`. | `manage-account` (`service_role`): blocks `update_profile` on active lock; `handle_new_auth_user` inserts on signup. | `PATCH /rest/v1/learner_profiles` setting `deletion_status='none'` -> **`42501`**. | `requested`: read OK, write `403`/`42501`; `processing`/`failed`: `0` rows & `403`; `completed`: **deleted**. |
| **`public.learner_lesson_progress`** | `anon`: None; `auth`: `SELECT` own | **Live:** `INSERT, UPDATE, DELETE`. **0012:** **`REVOKE INSERT, UPDATE, DELETE`** | Write RLS `is_active_learner()`, `SELECT` `is_learner_readable()`. | `manage-progress` (`service_role`): enforces `get_effective_deletion_lock() = 'none'`. | Direct `POST`/`PATCH`/`DELETE /rest/v1/learner_lesson_progress` -> **`42501`**. | `requested`: read OK, write blocked; `processing`/`failed`: `0` rows & `403`; `completed`: **deleted**. |
| **`public.learner_topic_progress`** | `anon`: None; `auth`: `SELECT` own | **Live:** `INSERT, UPDATE, DELETE`. **0012:** **`REVOKE INSERT, UPDATE, DELETE`** | Write RLS `is_active_learner()`, `SELECT` `is_learner_readable()`. | `manage-progress` (`service_role`): checks lock. | Direct REST write -> **`42501`**. | `requested`: read OK, write blocked; `processing`/`failed`: `0` rows & `403`; `completed`: **deleted**. |
| **`public.learner_video_progress`** | `anon`: None; `auth`: `SELECT` own | **Live:** `INSERT, UPDATE, DELETE` *(called by `lmsService.ts:325` `[VERIFIED-CODE]`)*. **0012:** Keep write grant + enforce RLS lock (**or** move to `manage-progress` & revoke). | Write RLS `USING` + `WITH CHECK` require `auth.uid() = user_id AND is_active_learner()`; `SELECT` `is_learner_readable()`. | `service_role` in `manage-progress` checks lock (`reset_lesson`/`reset_all`). | Direct `POST /rest/v1/learner_video_progress` (`upsert` `[VERIFIED-CODE]`) during `requested` -> **RLS `42501`**. | `requested`: read OK, direct REST upsert **blocked**; `processing`/`failed`: `0` rows & `403`; `completed`: **deleted**. |
| **`public.consultation_bookings`** | `anon`: None; `auth`: `SELECT` (admin RLS only `[VERIFIED-DB]`) | `auth`: None (`[VERIFIED-DB]`). Unchanged. | Admin `SELECT`/`UPDATE` policy uses hardened `private.is_admin()`. | `create-booking`/`manage-booking`/`learner-dashboard` (`service_role`) check lock. | Direct REST `INSERT`/`UPDATE`/`DELETE` -> **`42501`**; `SELECT` -> `0` rows for learners. | `requested`: `create`/`reschedule`/`edit` `403`, `cancel` allowed; `processing`/`failed`: all `403`; `completed`: **retained & anonymised** (`user_id=NULL`). |
| **`public.booking_events`** | `anon`: None; `auth`: `SELECT` own (`own_or_admin` `[VERIFIED-DB]`) | `auth`: None (`[VERIFIED-DB]`). Unchanged. | `SELECT` RLS updated with `is_learner_readable()`. | `service_role` appends system/deletion events; reads in `learner-dashboard`. | Direct REST write -> **`42501`**; `SELECT` during `processing`/`failed` -> **`0` rows**. | `requested`: read own; `processing`/`failed`: `0` rows; `completed`: **retained & PII JSON scrubbed**. |
| **`public.course_certificates`** | `anon`: None; `auth`: `SELECT` own | `auth`: None (`[VERIFIED-DB]`). Unchanged. | `SELECT` RLS updated with `is_learner_readable()`. (`verify_certificate` RPC is public `SECURITY DEFINER` `[VERIFIED-DB]`.) | `issue-certificate` (`service_role`) blocks `'requested'|'processing'|'failed'`. | Direct REST write -> **`42501`**; `SELECT` during `processing`/`failed` -> **`0` rows**. | `requested`: `issue` `403`, read OK; `processing`/`failed`: `0` rows; `completed`: **deleted**. |
| **`public.account_deletion_requests`** | `anon`: None; `auth`: `SELECT` (admin RLS only `[VERIFIED-DB]`) | `auth`: None (`[VERIFIED-DB]`). Unchanged. | Admin `SELECT` uses `private.is_admin()`. | `manage-account` / `admin-users` (`service_role`) manage challenge & recovery state. | Direct REST read -> `0` rows; direct write -> **`42501`**. | Stores `status` & hashed IDs; `'processing'`/`'failed'` locked until recovery; `'completed'` logs retained. |
| **`public.admin_users`** | `anon`: None; `auth`: `SELECT` own (`admin_users_select_own` `[VERIFIED-DB]`) | `auth`: None (`[VERIFIED-DB]`). `TRUNCATE`/`TRIGGER` revoked from `service_role` too. | Statement triggers (`Sec 2`); `private.is_admin()` enforces `get_effective_deletion_lock()='none' AND is_suspended=false`. | `admin-settings` (`service_role`) gated by `requireAdminUser`. | Direct REST write -> **`42501`**. | Dual-role admin with active deletion/suspension loses all admin privileges across RLS & Edge immediately. |

### 5.3 Tables Intentionally NOT Blocked by Learner Deletion Lock (With Rationale)
1. **`public.payment_transactions` & proposed `public.payment_refund_operations`:** `authenticated` has zero write grants and zero learner RLS policies (`[VERIFIED-DB]`). Gateway capture callbacks (`confirm_booking_payment`), `payment.captured`/`refund.processed` webhooks, and founder refund reconciliations **must not fail or lock** when a booking owner starts or completes deletion; financial records are retained and PII-scrubbed (`event_payload`).
2. **`public.webhook_events`:** `anon`/`authenticated` have zero grants (`[VERIFIED-DB]`). Pure Razorpay event deduplication table (`service_role` only); must always accept external webhook events cleanly.
3. **`private.rate_limit_buckets`:** Resides in unexposed `private` schema with RLS disabled and zero PostgREST exposure (`[VERIFIED-DB]`). Rate limiting (`check_rate_limit`) must continue operating even on deletion challenge (`create`/`resend`/`cancel`) requests.
4. **21 Public CMS & Availability Tables** (`site_settings`, `navigation_items`, `social_links`, `hero_trust_benefits`, `products`, `product_screenshots`, `work_process_stages`, `consulting_topics`, `booking_steps`, `founder_*`, `course_lessons`, `course_topics`, `course_videos`, `course_workbooks`, `footer_links`, `media_assets`, `consultation_settings`, `availability_rules`, `availability_overrides`): Published public learning/site data must remain readable regardless of any individual learner's deletion status (`[VERIFIED-DB]`), while admin writes remain locked for dual-role admins via hardened `private.is_admin()`.

---

## 6. Preserved Verified Baselines (`[VERIFIED-DB]` / `[VERIFIED-CODE]` / `[PROPOSED-UNEXECUTED]`)

- **IST Active Learners KPI (`Section 4` of Rev 5.2):** `Active Learners (Last 30 Calendar Days · IST)` bounded `[ ((now() AT TIME ZONE 'Asia/Kolkata')::date - 29)::timestamp AT TIME ZONE 'Asia/Kolkata', now() ]` with explicit `<= now()` across `last_activity_at`, `updated_at`, `last_watched_at`.
- **Media Mirror Sync (`[VERIFIED-CODE]`):** Stage 2 `commit_media_replacement` atomically updates `media_assets` + `site_settings.logo_url` (`Header.tsx:18`), `site_settings.hero_image_url` (`HeroSection.tsx:88`), `products.image_url` (`ProductCard.tsx:18`), and `founder_profile.portrait_url` (`AboutPage.tsx:84`).
- **Support Audit Minimisation:** Non-PII diff scrubbing + role RLS + column-restricted `GRANT SELECT (id, admin_role, action, entity_table, entity_id, note, created_at)` + `support_admin` Edge DTO stripping.

---

## 7. Updated Acceptance Tests (`[PROPOSED-UNEXECUTED]`, Isolated Staging Branch Only)

| ID | Scope | Exact Verification & Pass Criteria (`PENDING ISOLATED TEST EXECUTION`) |
|---|---|---|
| **AT-01** | **Founder Guard Isolation Matrix (`Sec 2.4`)** | Execute 2-session `READ COMMITTED`, `REPEATABLE READ`, and `SERIALIZABLE` tests on isolated 2-founder preview branch; capture SQLSTATEs (`P0001` on `READ COMMITTED`, `40001` -> rollback -> fresh re-auth -> `P0001` on `REPEATABLE READ`/`SERIALIZABLE`) and confirm `active_founders = 1`. |
| **AT-02** | **Founder Guard `TRUNCATE` & Role Downgrade** | `TRUNCATE public.admin_users` fails `42501` (`service_role`) and `P0001 TRUNCATE_FORBIDDEN` (privileged SQL); multi-row role downgrade fails `P0001 LAST_ADMIN_PROTECTED`. |
| **AT-03** | **Razorpay Strict Correlation & Manual Founder Link (`Sec 3`)** | Verify all 6 automatic matching scenarios + test `link_verified_gateway_refund`: missing notes (`notes={}`) succeeds ONLY after live `GET /refunds` verifies `payment_id + amount + currency + processed` & founder reason; contradictory `notes.op_id` or `> 1` active refund fails `409`; `booking_events` & `admin_audit_logs` both written. |
| **AT-04** | **Media Replacement Durable Recovery (`Sec 4.4`, Scenarios 1–5)** | Simulate: (1) RPC error -> auto-deletes unreferenced upload (`cleanup='deleted'`); (2) lost response after RPC commit -> reconciler keeps `new_storage_path` (`'committed'`) without deleting; (3) RPC + remove fail -> `'delete_failed'` retry button cleans up safely; (4) concurrent replace -> `409`; (5) rollback restores archived version cleanly across `/`, `/about`, `/courses`. |
| **AT-05** | **Full-Inventory Deletion Lock & REST Bypass (`Sec 5.2`)** | During `requested`/`processing`/`failed`, test direct PostgREST writes against `learner_profiles`, `learner_lesson_progress`, `learner_topic_progress`, `learner_video_progress` (all fail `42501`), plus `consultation_bookings`, `booking_events`, `course_certificates`, and dual-role `admin_users` (admin ops `403`); verify webhook/payment tables stay operational; verify crash recovery `auth = 404` & `db_counts = 0`. |
| **AT-06** | **IST KPI Bounds & Support Audit Minimisation (`Sec 6`)** | Verify `<= now()` excludes future-dated progress rows; confirm `support_admin` REST & Edge responses omit `previous_state`, `new_state`, `admin_user_id`, and CMS logs. |

---

## 8. Remaining Unresolved Decisions & Prerequisites

| # | Item | Type | Current State | Decision / Action Needed |
|---|---|---|---|---|
| **1** | **v1 Admin Upload Format Policy** | Product / Security Decision | `19` SVGs live read-only `[VERIFIED-DB]`; regex in `admin-media-upload` `[VERIFIED-CODE]`. | Approve **(A — Recommended)** PNG/WebP/JPEG/ICO-only new Admin uploads in v1, **OR (B)** finite-grammar XML SVG parser + fuzz/unit suite before deployment. |
| **2** | **Supabase Auth Email Templates (`{{ .Token }}`) & Custom SMTP** | External Config | `EmailOtpForm.tsx` requires 6-digit OTP `[VERIFIED-CODE]`; default template sends `{{ .ConfirmationURL }}` `[VERIFIED-DOCS]`. | Confirm Auth Email Templates (**Magic Link** & **Confirm Signup**) include `{{ .Token }}`, and configure Custom SMTP + rate limits in Dashboard. |
| **3** | **Founder Bootstrap (`admin_users`)** | Manual SQL Setup | `0` live rows `[VERIFIED-DB]`. | Sign in once via Email OTP as founder, then insert initial `('founder', true)` row via SQL Editor prior to `/admin` testing. |
| **4** | **Razorpay Credentials & Refund Webhooks** | External Secrets | Running in `demo_verified` mode `[VERIFIED-CODE]`. | Provision `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and subscribe webhooks to `refund.processed` & `refund.failed`. |
| **5** | **`DELETION_HASH_PEPPER_V1` Secret** | Edge Secret | Not provisioned (`[PROPOSED-UNEXECUTED]`). | Provision dedicated 32+ byte secret in Edge Runtime secrets. |
| **6** | **Statutory Retention Window** | Legal / Policy | Placeholder 7-year horizon. | Confirm legal retention period before automated purge jobs exist. |
| **7** | **Optional Background `pg_cron` Sweep** | Infrastructure Choice | `pg_cron` not installed `[VERIFIED-DB]`. | Confirm atomic on-access cleanup suffices for v1 or authorize enabling `pg_cron` as a secondary sweep. |
