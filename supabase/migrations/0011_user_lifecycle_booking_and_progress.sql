-- Build From BASE — Migration 0011: User Booking Lifecycle (Reschedule/Cancel/Edit/History),
-- Configurable Cancellation Policy, Lesson & Topic Progress, and OTP Account Deletion Audit

-- ---------------------------------------------------------------------------
-- 1. Configurable Cancellation & Reschedule Policy in consultation_settings
-- ---------------------------------------------------------------------------

alter table public.consultation_settings
  add column if not exists cancellation_cutoff_hours integer not null default 24
    check (cancellation_cutoff_hours >= 0 and cancellation_cutoff_hours <= 168),
  add column if not exists max_reschedules_per_booking smallint not null default 2
    check (max_reschedules_per_booking >= 0 and max_reschedules_per_booking <= 10);

-- ---------------------------------------------------------------------------
-- 2. Extend consultation_bookings Lifecycle & Active Slot Uniqueness
-- ---------------------------------------------------------------------------

alter table public.consultation_bookings
  drop constraint if exists consultation_bookings_status_check;

alter table public.consultation_bookings
  add constraint consultation_bookings_status_check check (
    status in (
      'pending_payment',
      'confirmed',
      'rescheduled',
      'cancelled',
      'completed',
      'expired',
      'refund_required'
    )
  );

drop index if exists public.consultation_bookings_active_slot_uidx;

create unique index consultation_bookings_active_slot_uidx
  on public.consultation_bookings (slot_start_utc)
  where status in ('pending_payment', 'confirmed', 'rescheduled');

alter table public.consultation_bookings
  add column if not exists reschedule_count smallint not null default 0 check (reschedule_count >= 0),
  add column if not exists last_rescheduled_at timestamptz null,
  add column if not exists cancellation_reason text not null default '' check (char_length(cancellation_reason) <= 500),
  add column if not exists cancelled_by text null check (cancelled_by is null or cancelled_by in ('user', 'admin', 'system')),
  add column if not exists anonymised_at timestamptz null;

-- ---------------------------------------------------------------------------
-- 3. Immutable Booking Audit History (booking_events)
-- ---------------------------------------------------------------------------

create table if not exists public.booking_events (
  id bigint generated always as identity primary key,
  booking_id bigint not null references public.consultation_bookings(id) on delete cascade,
  event_type text not null check (
    event_type in (
      'created',
      'payment_confirmed',
      'details_updated',
      'rescheduled',
      'cancelled',
      'completed',
      'expired',
      'refund_required',
      'anonymised'
    )
  ),
  actor_type text not null check (actor_type in ('user', 'admin', 'system')),
  actor_user_id uuid null,
  previous_state jsonb not null default '{}'::jsonb,
  new_state jsonb not null default '{}'::jsonb,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

alter table public.booking_events enable row level security;
alter table public.booking_events force row level security;

create index if not exists booking_events_booking_id_idx
  on public.booking_events (booking_id, created_at desc);

create policy "booking_events_select_own_or_admin"
  on public.booking_events
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.consultation_bookings b
      where b.id = booking_id
        and b.user_id = (select auth.uid())
    )
    or (select private.is_admin())
  );

revoke all on public.booking_events from public, anon, authenticated;
grant select on public.booking_events to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Update confirm_booking_payment & Add Atomic Reschedule / Cancel RPCs
-- ---------------------------------------------------------------------------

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
  select b.slot_start_utc into v_slot_start_utc
  from public.payment_transactions t
  join public.consultation_bookings b on b.id = t.booking_id
  where t.provider = p_provider
    and t.provider_order_id = p_provider_order_id;

  if not found then
    return query select 'ORDER_NOT_FOUND'::text, null::bigint, null::text;
    return;
  end if;

  perform pg_advisory_xact_lock(
    hashtext('bfb_slot_' || to_char(v_slot_start_utc at time zone 'UTC', 'YYYYMMDDHH24MISS'))
  );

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

  if v_tx.status = 'captured' and v_booking.status in ('confirmed', 'rescheduled') then
    return query select 'ALREADY_CONFIRMED'::text, v_booking.id, v_booking.reference_code;
    return;
  end if;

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
    select exists (
      select 1
      from public.consultation_bookings
      where slot_start_utc = v_booking.slot_start_utc
        and status in ('pending_payment', 'confirmed', 'rescheduled')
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

      insert into public.booking_events (
        booking_id, event_type, actor_type, previous_state, new_state, note
      ) values (
        v_booking.id,
        'refund_required',
        'system',
        jsonb_build_object('status', v_booking.status),
        jsonb_build_object('status', 'refund_required'),
        'Hold expired before payment confirmation and another booking claimed this slot.'
      );

      return query select 'SLOT_LOST_REFUND_REQUIRED'::text, v_booking.id, v_booking.reference_code;
      return;
    end if;
  end if;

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

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    'payment_confirmed',
    'user',
    v_booking.user_id,
    jsonb_build_object('status', v_booking.status),
    jsonb_build_object('status', 'confirmed', 'provider', p_provider),
    'Booking confirmed after verified payment.'
  );

  return query select 'CONFIRMED'::text, v_booking.id, v_booking.reference_code;
end;
$$;

create or replace function private.reschedule_consultation_booking(
  p_booking_id bigint,
  p_user_id uuid,
  p_new_booking_date date,
  p_new_slot_time time
)
returns public.consultation_bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_settings public.consultation_settings;
  v_booking public.consultation_bookings;
  v_local_today date;
  v_weekday smallint;
  v_new_slot_start_utc timestamptz;
  v_new_slot_end_utc timestamptz;
  v_first_lock_ts timestamptz;
  v_second_lock_ts timestamptz;
  v_rule_active boolean := false;
  v_day_blocked boolean := null;
  v_slot_blocked boolean := null;
  v_updated public.consultation_bookings;
begin
  select * into v_settings
  from public.consultation_settings
  where id = 1;

  if not found then
    raise exception 'CONSULTATION_SETTINGS_MISSING' using errcode = 'P0001';
  end if;

  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id
    and user_id = p_user_id;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.status not in ('confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_RESCHEDULABLE' using errcode = 'P0001';
  end if;

  if v_booking.reschedule_count >= v_settings.max_reschedules_per_booking then
    raise exception 'RESCHEDULE_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  if v_booking.slot_start_utc <= now() + make_interval(hours => v_settings.cancellation_cutoff_hours) then
    raise exception 'CUTOFF_WINDOW_PASSED' using errcode = 'P0001';
  end if;

  v_local_today := (now() at time zone v_settings.timezone)::date;
  if p_new_booking_date <= v_local_today
     or p_new_booking_date > (v_local_today + v_settings.booking_window_days) then
    raise exception 'DATE_OUT_OF_WINDOW' using errcode = 'P0001';
  end if;

  v_new_slot_start_utc := ((p_new_booking_date + p_new_slot_time) at time zone v_settings.timezone);
  v_new_slot_end_utc := v_new_slot_start_utc + make_interval(mins => v_settings.slot_duration_minutes);

  if v_new_slot_start_utc <= now() then
    raise exception 'SLOT_IN_PAST' using errcode = 'P0001';
  end if;

  if v_new_slot_start_utc = v_booking.slot_start_utc then
    raise exception 'SAME_SLOT_SELECTED' using errcode = 'P0001';
  end if;

  -- Lock old & new slots in chronological order to prevent cross-booking deadlocks
  v_first_lock_ts := least(v_booking.slot_start_utc, v_new_slot_start_utc);
  v_second_lock_ts := greatest(v_booking.slot_start_utc, v_new_slot_start_utc);

  perform pg_advisory_xact_lock(
    hashtext('bfb_slot_' || to_char(v_first_lock_ts at time zone 'UTC', 'YYYYMMDDHH24MISS'))
  );
  if v_second_lock_ts <> v_first_lock_ts then
    perform pg_advisory_xact_lock(
      hashtext('bfb_slot_' || to_char(v_second_lock_ts at time zone 'UTC', 'YYYYMMDDHH24MISS'))
    );
  end if;

  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id
    and user_id = p_user_id
  for update;

  if v_booking.status not in ('confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_RESCHEDULABLE' using errcode = 'P0001';
  end if;

  -- Verify availability rule + overrides for the target slot
  v_weekday := extract(dow from p_new_booking_date)::smallint;

  select exists (
    select 1
    from public.availability_rules
    where weekday = v_weekday
      and slot_time = p_new_slot_time
      and is_active = true
  ) into v_rule_active;

  select is_blocked into v_day_blocked
  from public.availability_overrides
  where override_date = p_new_booking_date
    and slot_time is null;

  select is_blocked into v_slot_blocked
  from public.availability_overrides
  where override_date = p_new_booking_date
    and slot_time = p_new_slot_time;

  if coalesce(v_day_blocked, false) = true then
    raise exception 'SLOT_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  if v_slot_blocked is not null then
    if v_slot_blocked = true then
      raise exception 'SLOT_NOT_AVAILABLE' using errcode = 'P0001';
    end if;
  elsif not v_rule_active then
    raise exception 'SLOT_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  -- Clear expired pending holds on the destination slot
  update public.consultation_bookings
  set status = 'expired',
      updated_at = now()
  where status = 'pending_payment'
    and hold_expires_at is not null
    and hold_expires_at <= now()
    and slot_start_utc = v_new_slot_start_utc;

  update public.consultation_bookings
  set booking_date = p_new_booking_date,
      slot_time = p_new_slot_time,
      slot_start_utc = v_new_slot_start_utc,
      slot_end_utc = v_new_slot_end_utc,
      status = 'rescheduled',
      reschedule_count = v_booking.reschedule_count + 1,
      last_rescheduled_at = now(),
      updated_at = now()
  where id = v_booking.id
  returning * into v_updated;

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    'rescheduled',
    'user',
    p_user_id,
    jsonb_build_object(
      'booking_date', v_booking.booking_date,
      'slot_time', v_booking.slot_time,
      'status', v_booking.status
    ),
    jsonb_build_object(
      'booking_date', v_updated.booking_date,
      'slot_time', v_updated.slot_time,
      'status', v_updated.status,
      'reschedule_count', v_updated.reschedule_count
    ),
    'Rescheduled by booking owner.'
  );

  return v_updated;
end;
$$;

create or replace function private.cancel_consultation_booking(
  p_booking_id bigint,
  p_user_id uuid,
  p_reason text default ''
)
returns public.consultation_bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_settings public.consultation_settings;
  v_booking public.consultation_bookings;
  v_has_real_captured_payment boolean := false;
  v_next_status text;
  v_updated public.consultation_bookings;
begin
  select * into v_settings
  from public.consultation_settings
  where id = 1;

  if not found then
    raise exception 'CONSULTATION_SETTINGS_MISSING' using errcode = 'P0001';
  end if;

  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id
    and user_id = p_user_id
  for update;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.status not in ('pending_payment', 'confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_CANCELLABLE' using errcode = 'P0001';
  end if;

  if v_booking.status in ('confirmed', 'rescheduled')
     and v_booking.slot_start_utc <= now() + make_interval(hours => v_settings.cancellation_cutoff_hours) then
    raise exception 'CUTOFF_WINDOW_PASSED' using errcode = 'P0001';
  end if;

  select exists (
    select 1
    from public.payment_transactions t
    where t.booking_id = v_booking.id
      and t.provider = 'razorpay'
      and t.status = 'captured'
  ) into v_has_real_captured_payment;

  v_next_status := case when v_has_real_captured_payment then 'refund_required' else 'cancelled' end;

  if v_has_real_captured_payment then
    update public.payment_transactions
    set status = 'refund_pending',
        updated_at = now()
    where booking_id = v_booking.id
      and provider = 'razorpay'
      and status = 'captured';
  end if;

  update public.consultation_bookings
  set status = v_next_status,
      hold_expires_at = null,
      cancelled_at = now(),
      cancelled_by = 'user',
      cancellation_reason = left(trim(coalesce(p_reason, '')), 500),
      updated_at = now()
  where id = v_booking.id
  returning * into v_updated;

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    case when v_next_status = 'refund_required' then 'refund_required' else 'cancelled' end,
    'user',
    p_user_id,
    jsonb_build_object('status', v_booking.status),
    jsonb_build_object(
      'status', v_updated.status,
      'cancellation_reason', v_updated.cancellation_reason
    ),
    'Cancelled by booking owner.'
  );

  return v_updated;
end;
$$;

create or replace function public.reschedule_consultation_booking(
  p_booking_id bigint,
  p_user_id uuid,
  p_new_booking_date date,
  p_new_slot_time time
)
returns public.consultation_bookings
language sql
set search_path = ''
as $$
  select * from private.reschedule_consultation_booking(
    p_booking_id,
    p_user_id,
    p_new_booking_date,
    p_new_slot_time
  );
$$;

create or replace function public.cancel_consultation_booking(
  p_booking_id bigint,
  p_user_id uuid,
  p_reason text default ''
)
returns public.consultation_bookings
language sql
set search_path = ''
as $$
  select * from private.cancel_consultation_booking(
    p_booking_id,
    p_user_id,
    p_reason
  );
$$;

revoke all on function private.reschedule_consultation_booking(bigint, uuid, date, time) from public, anon, authenticated;
grant execute on function private.reschedule_consultation_booking(bigint, uuid, date, time) to service_role;

revoke all on function public.reschedule_consultation_booking(bigint, uuid, date, time) from public, anon, authenticated;
grant execute on function public.reschedule_consultation_booking(bigint, uuid, date, time) to service_role;

revoke all on function private.cancel_consultation_booking(bigint, uuid, text) from public, anon, authenticated;
grant execute on function private.cancel_consultation_booking(bigint, uuid, text) to service_role;

revoke all on function public.cancel_consultation_booking(bigint, uuid, text) from public, anon, authenticated;
grant execute on function public.cancel_consultation_booking(bigint, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Learner Profiles Contact Fields + Lesson & Topic Progress Tables
-- ---------------------------------------------------------------------------

alter table public.learner_profiles
  add column if not exists contact_phone text not null default '' check (char_length(contact_phone) <= 40),
  add column if not exists contact_note text not null default '' check (char_length(contact_note) <= 300);

create table if not exists public.learner_lesson_progress (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id bigint not null references public.course_lessons(id) on delete cascade,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed')),
  last_topic_id bigint null references public.course_topics(id) on delete set null,
  completed_at timestamptz null,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learner_lesson_progress_user_lesson_unique unique (user_id, lesson_id)
);

alter table public.learner_lesson_progress enable row level security;
alter table public.learner_lesson_progress force row level security;

create index if not exists learner_lesson_progress_lesson_idx
  on public.learner_lesson_progress (lesson_id);

create index if not exists learner_lesson_progress_last_topic_idx
  on public.learner_lesson_progress (last_topic_id)
  where last_topic_id is not null;

create trigger set_learner_lesson_progress_updated_at
  before update on public.learner_lesson_progress
  for each row execute function private.set_updated_at();

create policy "learner_lesson_progress_select_own_or_admin"
  on public.learner_lesson_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

create policy "learner_lesson_progress_insert_own"
  on public.learner_lesson_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "learner_lesson_progress_update_own"
  on public.learner_lesson_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "learner_lesson_progress_delete_own"
  on public.learner_lesson_progress
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.learner_lesson_progress from public, anon, authenticated;
grant select, insert, update, delete on public.learner_lesson_progress to authenticated;

create table if not exists public.learner_topic_progress (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id bigint not null references public.course_lessons(id) on delete cascade,
  topic_id bigint not null references public.course_topics(id) on delete cascade,
  is_completed boolean not null default false,
  completed_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learner_topic_progress_user_topic_unique unique (user_id, topic_id)
);

alter table public.learner_topic_progress enable row level security;
alter table public.learner_topic_progress force row level security;

create index if not exists learner_topic_progress_user_lesson_idx
  on public.learner_topic_progress (user_id, lesson_id);

create index if not exists learner_topic_progress_lesson_idx
  on public.learner_topic_progress (lesson_id);

create index if not exists learner_topic_progress_topic_idx
  on public.learner_topic_progress (topic_id);

create trigger set_learner_topic_progress_updated_at
  before update on public.learner_topic_progress
  for each row execute function private.set_updated_at();

create policy "learner_topic_progress_select_own_or_admin"
  on public.learner_topic_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

create policy "learner_topic_progress_insert_own"
  on public.learner_topic_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "learner_topic_progress_update_own"
  on public.learner_topic_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "learner_topic_progress_delete_own"
  on public.learner_topic_progress
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.learner_topic_progress from public, anon, authenticated;
grant select, insert, update, delete on public.learner_topic_progress to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Account Deletion Audit Log (Privacy-Preserving Retention Log)
-- ---------------------------------------------------------------------------

create table if not exists public.account_deletion_requests (
  id bigint generated always as identity primary key,
  user_id_hash text not null check (char_length(user_id_hash) = 64),
  email_hash text not null check (char_length(email_hash) = 64),
  status text not null check (status in ('requested', 'completed')),
  reason text not null default '' check (char_length(reason) <= 500),
  retained_booking_count integer not null default 0 check (retained_booking_count >= 0),
  requested_at timestamptz not null default now(),
  completed_at timestamptz null
);

alter table public.account_deletion_requests enable row level security;
alter table public.account_deletion_requests force row level security;

create policy "account_deletion_requests_admin_select"
  on public.account_deletion_requests
  for select
  to authenticated
  using ((select private.is_admin()));

revoke all on public.account_deletion_requests from public, anon, authenticated;
grant select on public.account_deletion_requests to authenticated;
