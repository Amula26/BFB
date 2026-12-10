-- Build From BASE — Finalised Consulting, Availability & Security Schema
-- Prepared for Phase 2 review. Do NOT execute until a Supabase project is provisioned.
-- Security & concurrency guarantees:
--   - bigint identity PKs, timestamptz, lowercase snake_case identifiers
--   - private schema for internal helper / transactional RPC functions
--   - RLS + FORCE ROW LEVEL SECURITY enabled on all public tables (zero anon policies)
--   - DB-side Asia/Kolkata -> UTC conversion and availability rule/override validation
--   - Partial unique index on active slots + SELECT ... FOR UPDATE on payment confirmation
--   - Payment amount/currency verification, webhook event deduplication, and refund-pending safety
--   - Privacy-preserving IP-hash rate limit buckets & 1 active hold per visitor email

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. Utility & Authorization Helper Functions
-- ---------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Founder Admin Allowlist (never trust user_metadata for authorization)
-- ---------------------------------------------------------------------------

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'founder' check (role in ('founder')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.admin_users force row level security;

create trigger set_admin_users_updated_at
  before update on public.admin_users
  for each row
  execute function private.set_updated_at();

create or replace function private.is_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
      and is_active = true
  );
$$;

revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

create policy "admin_users_select_own"
  on public.admin_users
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 3. Consultation Settings (singleton configuration row)
-- ---------------------------------------------------------------------------

create table if not exists public.consultation_settings (
  id integer primary key default 1 check (id = 1),
  session_title text not null default 'One-to-one online session',
  session_format text not null default 'Online · Video call',
  timezone text not null default 'Asia/Kolkata' check (timezone = 'Asia/Kolkata'),
  slot_duration_minutes smallint not null default 60 check (slot_duration_minutes between 15 and 180),
  booking_window_days smallint not null default 10 check (booking_window_days between 1 and 60),
  fee_paise integer not null default 99900 check (fee_paise >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  hold_minutes smallint not null default 15 check (hold_minutes between 5 and 60),
  updated_at timestamptz not null default now()
);

alter table public.consultation_settings enable row level security;
alter table public.consultation_settings force row level security;

create trigger set_consultation_settings_updated_at
  before update on public.consultation_settings
  for each row
  execute function private.set_updated_at();

create policy "consultation_settings_admin_select"
  on public.consultation_settings
  for select
  to authenticated
  using ((select private.is_admin()));

create policy "consultation_settings_admin_update"
  on public.consultation_settings
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 4. Weekly Recurring Availability Rules
-- ---------------------------------------------------------------------------

create table if not exists public.availability_rules (
  id bigint generated always as identity primary key,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = Sunday .. 6 = Saturday
  slot_time time not null,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint availability_rules_weekday_slot_unique unique (weekday, slot_time)
);

alter table public.availability_rules enable row level security;
alter table public.availability_rules force row level security;

create index if not exists availability_rules_active_weekday_idx
  on public.availability_rules (weekday, slot_time)
  where is_active = true;

create trigger set_availability_rules_updated_at
  before update on public.availability_rules
  for each row
  execute function private.set_updated_at();

create policy "availability_rules_admin_select"
  on public.availability_rules
  for select
  to authenticated
  using ((select private.is_admin()));

create policy "availability_rules_admin_insert"
  on public.availability_rules
  for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "availability_rules_admin_update"
  on public.availability_rules
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "availability_rules_admin_delete"
  on public.availability_rules
  for delete
  to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 5. Date-Specific Availability Overrides (full-day or single-slot blocks/opens)
-- ---------------------------------------------------------------------------

create table if not exists public.availability_overrides (
  id bigint generated always as identity primary key,
  override_date date not null,
  slot_time time null, -- NULL applies to the full day; non-NULL applies to one slot
  is_blocked boolean not null default true,
  reason text not null default '' check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.availability_overrides enable row level security;
alter table public.availability_overrides force row level security;

create unique index if not exists availability_overrides_day_uidx
  on public.availability_overrides (override_date)
  where slot_time is null;

create unique index if not exists availability_overrides_day_slot_uidx
  on public.availability_overrides (override_date, slot_time)
  where slot_time is not null;

create trigger set_availability_overrides_updated_at
  before update on public.availability_overrides
  for each row
  execute function private.set_updated_at();

create policy "availability_overrides_admin_all"
  on public.availability_overrides
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 6. Consultation Bookings
-- ---------------------------------------------------------------------------

create table if not exists public.consultation_bookings (
  id bigint generated always as identity primary key,
  reference_code text not null unique check (reference_code ~ '^BFB-[0-9]{8}-[A-Z0-9]{6}$'),
  lookup_token_hash text not null check (char_length(lookup_token_hash) = 64),
  lookup_token_expires_at timestamptz not null,
  booking_date date not null,
  slot_time time not null,
  slot_start_utc timestamptz not null,
  slot_end_utc timestamptz not null,
  visitor_name text not null check (char_length(trim(visitor_name)) between 1 and 120),
  visitor_email text not null check (
    char_length(trim(visitor_email)) between 3 and 254
    and visitor_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  topic text not null check (char_length(trim(topic)) between 1 and 120),
  challenge text not null default '' check (char_length(challenge) <= 2000),
  goal text not null default '' check (char_length(goal) <= 2000),
  reference_url text null check (reference_url is null or reference_url ~* '^https?://'),
  fee_paise integer not null check (fee_paise >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null check (
    status in (
      'pending_payment',
      'confirmed',
      'cancelled',
      'completed',
      'expired',
      'refund_required'
    )
  ),
  hold_expires_at timestamptz null,
  confirmed_at timestamptz null,
  cancelled_at timestamptz null,
  privacy_acknowledged_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint consultation_bookings_slot_order_check check (slot_end_utc > slot_start_utc),
  constraint consultation_bookings_pending_hold_check check (
    status <> 'pending_payment' or hold_expires_at is not null
  )
);

alter table public.consultation_bookings enable row level security;
alter table public.consultation_bookings force row level security;

-- Guarantees zero double-booking across concurrent reservations
create unique index if not exists consultation_bookings_active_slot_uidx
  on public.consultation_bookings (slot_start_utc)
  where status in ('pending_payment', 'confirmed');

-- Prevents one visitor email from hoarding multiple unpaid slots simultaneously
create unique index if not exists consultation_bookings_pending_email_uidx
  on public.consultation_bookings (lower(visitor_email))
  where status = 'pending_payment';

create index if not exists consultation_bookings_date_status_idx
  on public.consultation_bookings (booking_date, status);

create index if not exists consultation_bookings_pending_expiry_idx
  on public.consultation_bookings (hold_expires_at)
  where status = 'pending_payment' and hold_expires_at is not null;

create trigger set_consultation_bookings_updated_at
  before update on public.consultation_bookings
  for each row
  execute function private.set_updated_at();

create policy "consultation_bookings_admin_select"
  on public.consultation_bookings
  for select
  to authenticated
  using ((select private.is_admin()));

create policy "consultation_bookings_admin_update"
  on public.consultation_bookings
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 7. Payment Transactions & Webhook Event Deduplication
-- ---------------------------------------------------------------------------

create table if not exists public.payment_transactions (
  id bigint generated always as identity primary key,
  booking_id bigint not null references public.consultation_bookings(id) on delete restrict,
  provider text not null check (provider in ('razorpay', 'demo')),
  provider_order_id text null unique,
  provider_payment_id text null unique,
  amount_paise integer not null check (amount_paise >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null check (
    status in ('created', 'captured', 'failed', 'refund_pending', 'refunded')
  ),
  verified_at timestamptz null,
  event_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payment_transactions enable row level security;
alter table public.payment_transactions force row level security;

create index if not exists payment_transactions_booking_id_idx
  on public.payment_transactions (booking_id);

create trigger set_payment_transactions_updated_at
  before update on public.payment_transactions
  for each row
  execute function private.set_updated_at();

create policy "payment_transactions_admin_select"
  on public.payment_transactions
  for select
  to authenticated
  using ((select private.is_admin()));

create table if not exists public.webhook_events (
  provider text not null check (provider in ('razorpay')),
  event_id text not null,
  event_type text not null,
  processed_at timestamptz not null default now(),
  primary key (provider, event_id)
);

alter table public.webhook_events enable row level security;
alter table public.webhook_events force row level security;

-- ---------------------------------------------------------------------------
-- 8. Rate-Limit Buckets (server-only, stores hashed client keys)
-- ---------------------------------------------------------------------------

create table if not exists private.rate_limit_buckets (
  bucket_key text primary key,
  request_count integer not null default 1 check (request_count >= 0),
  window_ends_at timestamptz not null
);

-- ---------------------------------------------------------------------------
-- 9. Least-Privilege Grants
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from public, anon, authenticated;
grant select, update on public.consultation_settings to authenticated;
grant select, insert, update, delete on public.availability_rules to authenticated;
grant select, insert, update, delete on public.availability_overrides to authenticated;
-- Admin updates via PostgREST are column-restricted to booking lifecycle status only
grant select on public.consultation_bookings to authenticated;
grant update (status, cancelled_at) on public.consultation_bookings to authenticated;
grant select on public.payment_transactions to authenticated;
grant select on public.admin_users to authenticated;
-- webhook_events has zero grants to anon/authenticated (service_role only)

-- ---------------------------------------------------------------------------
-- 10. Server-Only Transactional Functions (called via service_role / DB pooler)
-- ---------------------------------------------------------------------------

create or replace function private.check_rate_limit(
  p_bucket_key text,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into private.rate_limit_buckets (bucket_key, request_count, window_ends_at)
  values (p_bucket_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (bucket_key) do update
  set
    request_count = case
      when private.rate_limit_buckets.window_ends_at <= now() then 1
      else private.rate_limit_buckets.request_count + 1
    end,
    window_ends_at = case
      when private.rate_limit_buckets.window_ends_at <= now()
        then now() + make_interval(secs => p_window_seconds)
      else private.rate_limit_buckets.window_ends_at
    end
  returning request_count into v_count;

  return v_count <= p_max_requests;
end;
$$;

create or replace function private.expire_stale_booking_holds()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_expired_count integer;
begin
  update public.consultation_bookings
  set status = 'expired',
      updated_at = now()
  where status = 'pending_payment'
    and hold_expires_at is not null
    and hold_expires_at <= now();

  get diagnostics v_expired_count = row_count;
  return v_expired_count;
end;
$$;

create or replace function private.reserve_consultation_slot(
  p_reference_code text,
  p_lookup_token_hash text,
  p_booking_date date,
  p_slot_time time,
  p_visitor_name text,
  p_visitor_email text,
  p_topic text,
  p_challenge text,
  p_goal text,
  p_reference_url text
)
returns public.consultation_bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_settings public.consultation_settings;
  v_local_today date;
  v_weekday smallint;
  v_slot_start_utc timestamptz;
  v_slot_end_utc timestamptz;
  v_rule_active boolean := false;
  v_day_blocked boolean := null;
  v_slot_blocked boolean := null;
  v_normalized_email text := lower(trim(p_visitor_email));
  v_booking public.consultation_bookings;
begin
  select * into v_settings
  from public.consultation_settings
  where id = 1;

  if not found then
    raise exception 'CONSULTATION_SETTINGS_MISSING';
  end if;

  -- Compute IST date boundaries and UTC timestamps inside PostgreSQL
  v_local_today := (now() at time zone v_settings.timezone)::date;

  if p_booking_date <= v_local_today
     or p_booking_date > (v_local_today + v_settings.booking_window_days) then
    raise exception 'DATE_OUT_OF_WINDOW' using errcode = 'P0001';
  end if;

  v_slot_start_utc := ((p_booking_date + p_slot_time) at time zone v_settings.timezone);
  v_slot_end_utc := v_slot_start_utc + make_interval(mins => v_settings.slot_duration_minutes);

  if v_slot_start_utc <= now() then
    raise exception 'SLOT_IN_PAST' using errcode = 'P0001';
  end if;

  -- Serialize concurrent operations for this exact slot timestamp (same lock order as confirm_booking_payment)
  perform pg_advisory_xact_lock(
    hashtext('bfb_slot_' || to_char(v_slot_start_utc at time zone 'UTC', 'YYYYMMDDHH24MISS'))
  );

  -- Check recurring weekday rule + date/slot overrides inside transaction
  v_weekday := extract(dow from p_booking_date)::smallint;

  select exists (
    select 1
    from public.availability_rules
    where weekday = v_weekday
      and slot_time = p_slot_time
      and is_active = true
  ) into v_rule_active;

  select is_blocked into v_day_blocked
  from public.availability_overrides
  where override_date = p_booking_date
    and slot_time is null;

  select is_blocked into v_slot_blocked
  from public.availability_overrides
  where override_date = p_booking_date
    and slot_time = p_slot_time;

  if coalesce(v_day_blocked, false) = true then
    raise exception 'SLOT_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  -- Explicit slot override wins; otherwise require active weekly rule
  if v_slot_blocked is not null then
    if v_slot_blocked = true then
      raise exception 'SLOT_NOT_AVAILABLE' using errcode = 'P0001';
    end if;
  elsif not v_rule_active then
    raise exception 'SLOT_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  -- Expire any lapsed pending holds on this slot or by this email before inserting
  update public.consultation_bookings
  set status = 'expired',
      updated_at = now()
  where status = 'pending_payment'
    and hold_expires_at is not null
    and hold_expires_at <= now()
    and (slot_start_utc = v_slot_start_utc or lower(visitor_email) = v_normalized_email);

  insert into public.consultation_bookings (
    reference_code,
    lookup_token_hash,
    lookup_token_expires_at,
    booking_date,
    slot_time,
    slot_start_utc,
    slot_end_utc,
    visitor_name,
    visitor_email,
    topic,
    challenge,
    goal,
    reference_url,
    fee_paise,
    currency,
    status,
    hold_expires_at,
    privacy_acknowledged_at
  )
  values (
    p_reference_code,
    p_lookup_token_hash,
    now() + interval '24 hours',
    p_booking_date,
    p_slot_time,
    v_slot_start_utc,
    v_slot_end_utc,
    trim(p_visitor_name),
    v_normalized_email,
    trim(p_topic),
    coalesce(trim(p_challenge), ''),
    coalesce(trim(p_goal), ''),
    nullif(trim(coalesce(p_reference_url, '')), ''),
    v_settings.fee_paise,
    v_settings.currency,
    'pending_payment',
    now() + make_interval(mins => v_settings.hold_minutes),
    now()
  )
  returning * into v_booking;

  return v_booking;
end;
$$;

create or replace function private.confirm_booking_payment(
  p_provider text,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_paise integer,
  p_currency text,
  p_event_payload jsonb default '{}'::jsonb
)
returns table (
  outcome text,
  booking_id bigint,
  reference_code text
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_slot_start_utc timestamptz;
  v_tx public.payment_transactions;
  v_booking public.consultation_bookings;
  v_slot_taken boolean := false;
begin
  -- Read slot timestamp without locking first so lock order matches reserve_consultation_slot
  select b.slot_start_utc into v_slot_start_utc
  from public.payment_transactions t
  join public.consultation_bookings b on b.id = t.booking_id
  where t.provider = p_provider
    and t.provider_order_id = p_provider_order_id;

  if not found then
    return query select 'ORDER_NOT_FOUND'::text, null::bigint, null::text;
    return;
  end if;

  -- Serialize against concurrent reservations on the same slot
  perform pg_advisory_xact_lock(
    hashtext('bfb_slot_' || to_char(v_slot_start_utc at time zone 'UTC', 'YYYYMMDDHH24MISS'))
  );

  -- Lock transaction row and booking row in deterministic order
  select * into v_tx
  from public.payment_transactions
  where provider = p_provider
    and provider_order_id = p_provider_order_id
  for update;

  if not found then
    return query select 'ORDER_NOT_FOUND'::text, null::bigint, null::text;
    return;
  end if;

  select * into v_booking
  from public.consultation_bookings
  where id = v_tx.booking_id
  for update;

  -- Idempotent replay check
  if v_tx.status = 'captured' and v_booking.status = 'confirmed' then
    return query select 'ALREADY_CONFIRMED'::text, v_booking.id, v_booking.reference_code;
    return;
  end if;

  -- Verify authoritative fee and currency
  if p_amount_paise <> v_booking.fee_paise or p_currency <> v_booking.currency then
    update public.payment_transactions
    set status = 'failed',
        event_payload = p_event_payload,
        updated_at = now()
    where id = v_tx.id;

    return query select 'AMOUNT_MISMATCH'::text, v_booking.id, v_booking.reference_code;
    return;
  end if;

  if v_booking.status = 'cancelled' then
    update public.payment_transactions
    set provider_payment_id = p_provider_payment_id,
        status = 'refund_pending',
        verified_at = now(),
        event_payload = p_event_payload,
        updated_at = now()
    where id = v_tx.id;

    return query select 'REFUND_REQUIRED'::text, v_booking.id, v_booking.reference_code;
    return;
  end if;

  if v_booking.status = 'expired' then
    -- Check if another active booking claimed the slot after our hold expired
    select exists (
      select 1
      from public.consultation_bookings
      where slot_start_utc = v_booking.slot_start_utc
        and status in ('pending_payment', 'confirmed')
        and id <> v_booking.id
    ) into v_slot_taken;

    if v_slot_taken then
      update public.consultation_bookings
      set status = 'refund_required',
          hold_expires_at = null,
          updated_at = now()
      where id = v_booking.id;

      update public.payment_transactions
      set provider_payment_id = p_provider_payment_id,
          status = 'refund_pending',
          verified_at = now(),
          event_payload = p_event_payload,
          updated_at = now()
      where id = v_tx.id;

      return query select 'SLOT_LOST_REFUND_REQUIRED'::text, v_booking.id, v_booking.reference_code;
      return;
    end if;
  end if;

  -- Safe to capture payment and confirm booking
  update public.payment_transactions
  set provider_payment_id = p_provider_payment_id,
      status = 'captured',
      verified_at = now(),
      event_payload = p_event_payload,
      updated_at = now()
  where id = v_tx.id;

  update public.consultation_bookings
  set status = 'confirmed',
      hold_expires_at = null,
      confirmed_at = coalesce(confirmed_at, now()),
      updated_at = now()
  where id = v_booking.id;

  return query select 'CONFIRMED'::text, v_booking.id, v_booking.reference_code;
end;
$$;

revoke all on function private.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function private.check_rate_limit(text, integer, integer) to service_role;

revoke all on function private.expire_stale_booking_holds() from public, anon, authenticated;
grant execute on function private.expire_stale_booking_holds() to service_role;

revoke all on function private.reserve_consultation_slot(
  text, text, date, time, text, text, text, text, text, text
) from public, anon, authenticated;
grant execute on function private.reserve_consultation_slot(
  text, text, date, time, text, text, text, text, text, text
) to service_role;

revoke all on function private.confirm_booking_payment(
  text, text, text, integer, text, jsonb
) from public, anon, authenticated;
grant execute on function private.confirm_booking_payment(
  text, text, text, integer, text, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- 11. Initial Seed Data (matches Build From BASE's approved 6 slots)
-- ---------------------------------------------------------------------------

insert into public.consultation_settings (id)
values (1)
on conflict (id) do nothing;

insert into public.availability_rules (weekday, slot_time, is_popular, is_active)
select d.weekday, s.slot_time, s.is_popular, true
from (values (1), (2), (3), (4), (5), (6)) as d(weekday) -- Mon-Sat active by default
cross join (
  values
    (time '09:30:00', false),
    (time '11:00:00', false),
    (time '14:00:00', true),
    (time '15:30:00', false),
    (time '17:00:00', false),
    (time '18:30:00', false)
) as s(slot_time, is_popular)
on conflict (weekday, slot_time) do nothing;
