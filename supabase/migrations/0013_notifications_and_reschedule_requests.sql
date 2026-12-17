-- 0013_notifications_and_reschedule_requests.sql
-- Additive schema for:
-- 1. Two-way reschedule proposals (Admin <-> Client consent, counter-request, or decline+refund)
-- 2. In-app notification feed for both Founder Admin and Consulting Clients
-- 3. Demo & Razorpay refund reflection metadata on cancellation / declined reschedule

create table if not exists public.booking_reschedule_requests (
  id bigserial primary key,
  booking_id bigint not null references public.consultation_bookings(id) on delete cascade,
  initiated_by text not null check (initiated_by in ('admin', 'user')),
  initiator_user_id uuid null,
  from_booking_date date not null,
  from_slot_time time without time zone not null,
  proposed_booking_date date not null,
  proposed_slot_time time without time zone not null,
  proposed_slot_start_utc timestamp with time zone not null,
  reason text not null default '' check (char_length(reason) <= 500),
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'declined', 'countered', 'superseded', 'cancelled', 'expired')
  ),
  responded_by text null check (responded_by is null or responded_by in ('admin', 'user', 'system')),
  responded_user_id uuid null,
  response_note text not null default '' check (char_length(response_note) <= 500),
  responded_at timestamp with time zone null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists booking_reschedule_requests_booking_idx
  on public.booking_reschedule_requests (booking_id, created_at desc);

create unique index if not exists booking_reschedule_requests_one_pending_uidx
  on public.booking_reschedule_requests (booking_id)
  where (status = 'pending');

alter table public.booking_reschedule_requests enable row level security;
revoke all on table public.booking_reschedule_requests from anon, authenticated;
grant select, insert, update, delete on table public.booking_reschedule_requests to service_role;
grant usage, select on sequence public.booking_reschedule_requests_id_seq to service_role;

create table if not exists public.booking_notifications (
  id bigserial primary key,
  recipient_role text not null check (recipient_role in ('admin', 'user')),
  recipient_user_id uuid null,
  booking_id bigint not null references public.consultation_bookings(id) on delete cascade,
  notification_type text not null check (
    notification_type in (
      'booking_confirmed',
      'booking_cancelled',
      'reschedule_proposed',
      'reschedule_accepted',
      'reschedule_declined',
      'reschedule_countered',
      'reschedule_withdrawn',
      'refund_initiated',
      'refund_completed',
      'session_completed'
    )
  ),
  severity text not null default 'info' check (severity in ('info', 'success', 'warning', 'danger')),
  title text not null check (char_length(title) between 1 and 160),
  message text not null check (char_length(message) between 1 and 600),
  metadata jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  read_at timestamp with time zone null,
  created_at timestamp with time zone not null default now()
);

create index if not exists booking_notifications_admin_unread_idx
  on public.booking_notifications (recipient_role, is_read, created_at desc);

create index if not exists booking_notifications_user_idx
  on public.booking_notifications (recipient_user_id, is_read, created_at desc)
  where recipient_role = 'user';

alter table public.booking_notifications enable row level security;
revoke all on table public.booking_notifications from anon, authenticated;
grant select, insert, update, delete on table public.booking_notifications to service_role;
grant usage, select on sequence public.booking_notifications_id_seq to service_role;

-- Extend booking_events event_type allowlist non-destructively (idempotent replacement of CHECK)
alter table public.booking_events
  drop constraint if exists booking_events_event_type_check;

alter table public.booking_events
  add constraint booking_events_event_type_check check (
    event_type in (
      'created',
      'payment_confirmed',
      'details_updated',
      'rescheduled',
      'reschedule_requested',
      'reschedule_declined',
      'cancelled',
      'completed',
      'expired',
      'refund_required',
      'refunded',
      'anonymised'
    )
  );

-- Extend payment_transactions with clean refund tracking fields ready for Razorpay Refunds API
alter table public.payment_transactions
  add column if not exists refund_amount_paise integer null check (refund_amount_paise is null or refund_amount_paise >= 0),
  add column if not exists provider_refund_id text null,
  add column if not exists refund_initiated_at timestamp with time zone null,
  add column if not exists refunded_at timestamp with time zone null,
  add column if not exists refund_reason text not null default '' check (char_length(refund_reason) <= 500);

-- Ensure legacy/test confirmed booking #1 has a captured demo transaction so refund reflection works end-to-end
insert into public.payment_transactions (
  booking_id, provider, provider_order_id, provider_payment_id, amount_paise, currency, status, verified_at, event_payload
)
select
  cb.id,
  'demo',
  'demo_order_legacy_' || cb.id::text,
  'demo_pay_legacy_' || cb.id::text,
  cb.fee_paise,
  cb.currency,
  'captured',
  coalesce(cb.confirmed_at, cb.created_at),
  jsonb_build_object('mode', 'demo_verified', 'seeded_legacy', true)
from public.consultation_bookings cb
where cb.id = 1
  and not exists (
    select 1 from public.payment_transactions pt where pt.booking_id = cb.id
  );

-- Updated cancellation RPCs supporting:
-- 1) Cutoff waiver when user declines an active admin-initiated reschedule proposal
-- 2) Refund reflection for both live Razorpay (refund_pending -> refund_required) and demo captured payments (refunded)
-- 3) Automatic closing of any pending reschedule requests on cancellation
create or replace function private.cancel_consultation_booking(
  p_booking_id bigint,
  p_user_id uuid,
  p_reason text default ''::text
)
returns public.consultation_bookings
language plpgsql
set search_path to ''
as $function$
declare
  v_settings public.consultation_settings;
  v_booking public.consultation_bookings;
  v_has_pending_admin_proposal boolean := false;
  v_has_razorpay_captured boolean := false;
  v_has_demo_captured boolean := false;
  v_next_status text;
  v_updated public.consultation_bookings;
  v_clean_reason text := left(trim(coalesce(p_reason, '')), 500);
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

  select exists (
    select 1
    from public.booking_reschedule_requests r
    where r.booking_id = v_booking.id
      and r.status = 'pending'
      and r.initiated_by = 'admin'
  ) into v_has_pending_admin_proposal;

  if not v_has_pending_admin_proposal
     and v_booking.status in ('confirmed', 'rescheduled')
     and v_booking.slot_start_utc <= now() + make_interval(hours => v_settings.cancellation_cutoff_hours) then
    raise exception 'CUTOFF_WINDOW_PASSED' using errcode = 'P0001';
  end if;

  select exists (
    select 1
    from public.payment_transactions t
    where t.booking_id = v_booking.id
      and t.provider = 'razorpay'
      and t.status = 'captured'
  ) into v_has_razorpay_captured;

  select exists (
    select 1
    from public.payment_transactions t
    where t.booking_id = v_booking.id
      and t.provider = 'demo'
      and t.status = 'captured'
  ) into v_has_demo_captured;

  v_next_status := case when v_has_razorpay_captured then 'refund_required' else 'cancelled' end;

  if v_has_razorpay_captured then
    update public.payment_transactions
    set status = 'refund_pending',
        refund_amount_paise = amount_paise,
        refund_initiated_at = now(),
        refund_reason = v_clean_reason,
        updated_at = now()
    where booking_id = v_booking.id
      and provider = 'razorpay'
      and status = 'captured';
  elsif v_has_demo_captured then
    update public.payment_transactions
    set status = 'refunded',
        refund_amount_paise = amount_paise,
        provider_refund_id = 'demo_rfnd_' || v_booking.id::text,
        refund_initiated_at = now(),
        refunded_at = now(),
        refund_reason = v_clean_reason,
        updated_at = now()
    where booking_id = v_booking.id
      and provider = 'demo'
      and status = 'captured';
  end if;

  update public.booking_reschedule_requests
  set status = case when initiated_by = 'admin' then 'declined' else 'cancelled' end,
      responded_by = 'user',
      responded_user_id = p_user_id,
      response_note = v_clean_reason,
      responded_at = now(),
      updated_at = now()
  where booking_id = v_booking.id
    and status = 'pending';

  update public.consultation_bookings
  set status = v_next_status,
      hold_expires_at = null,
      cancelled_at = now(),
      cancelled_by = 'user',
      cancellation_reason = v_clean_reason,
      updated_at = now()
  where id = v_booking.id
  returning * into v_updated;

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    case
      when v_has_razorpay_captured then 'refund_required'
      else 'cancelled'
    end,
    'user',
    p_user_id,
    jsonb_build_object('status', v_booking.status),
    jsonb_build_object(
      'status', v_updated.status,
      'cancellation_reason', v_updated.cancellation_reason,
      'refund_status', case when v_has_razorpay_captured then 'refund_pending' when v_has_demo_captured then 'refunded' else 'none' end
    ),
    case
      when v_has_pending_admin_proposal then 'Client declined reschedule proposal and cancelled with full refund.'
      else 'Cancelled by booking owner.'
    end
  );

  return v_updated;
end;
$function$;

create or replace function private.admin_cancel_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_reason text default ''::text
)
returns public.consultation_bookings
language plpgsql
set search_path to ''
as $function$
declare
  v_booking public.consultation_bookings;
  v_has_razorpay_captured boolean := false;
  v_has_demo_captured boolean := false;
  v_next_status text;
  v_updated public.consultation_bookings;
  v_clean_reason text := left(trim(coalesce(p_reason, '')), 500);
begin
  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.status not in ('pending_payment', 'confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_CANCELLABLE' using errcode = 'P0001';
  end if;

  select exists (
    select 1
    from public.payment_transactions t
    where t.booking_id = v_booking.id
      and t.provider = 'razorpay'
      and t.status = 'captured'
  ) into v_has_razorpay_captured;

  select exists (
    select 1
    from public.payment_transactions t
    where t.booking_id = v_booking.id
      and t.provider = 'demo'
      and t.status = 'captured'
  ) into v_has_demo_captured;

  v_next_status := case when v_has_razorpay_captured then 'refund_required' else 'cancelled' end;

  if v_has_razorpay_captured then
    update public.payment_transactions
    set status = 'refund_pending',
        refund_amount_paise = amount_paise,
        refund_initiated_at = now(),
        refund_reason = v_clean_reason,
        updated_at = now()
    where booking_id = v_booking.id
      and provider = 'razorpay'
      and status = 'captured';
  elsif v_has_demo_captured then
    update public.payment_transactions
    set status = 'refunded',
        refund_amount_paise = amount_paise,
        provider_refund_id = 'demo_rfnd_' || v_booking.id::text,
        refund_initiated_at = now(),
        refunded_at = now(),
        refund_reason = v_clean_reason,
        updated_at = now()
    where booking_id = v_booking.id
      and provider = 'demo'
      and status = 'captured';
  end if;

  update public.booking_reschedule_requests
  set status = 'cancelled',
      responded_by = 'admin',
      responded_user_id = p_admin_id,
      response_note = v_clean_reason,
      responded_at = now(),
      updated_at = now()
  where booking_id = v_booking.id
    and status = 'pending';

  update public.consultation_bookings
  set status = v_next_status,
      hold_expires_at = null,
      cancelled_at = now(),
      cancelled_by = 'admin',
      cancellation_reason = v_clean_reason,
      updated_at = now()
  where id = v_booking.id
  returning * into v_updated;

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    case when v_next_status = 'refund_required' then 'refund_required' else 'cancelled' end,
    'admin',
    p_admin_id,
    jsonb_build_object('status', v_booking.status),
    jsonb_build_object(
      'status', v_updated.status,
      'cancellation_reason', v_updated.cancellation_reason,
      'refund_status', case when v_has_razorpay_captured then 'refund_pending' when v_has_demo_captured then 'refunded' else 'none' end
    ),
    case when v_clean_reason <> '' then v_clean_reason else 'Cancelled by founder.' end
  );

  return v_updated;
end;
$function$;

-- Two-way reschedule RPCs:
-- 1. Propose a reschedule (by admin or user) after verifying target slot availability
create or replace function private.propose_booking_reschedule(
  p_booking_id bigint,
  p_actor_type text,
  p_actor_user_id uuid,
  p_proposed_booking_date date,
  p_proposed_slot_time time without time zone,
  p_reason text default ''::text
)
returns public.booking_reschedule_requests
language plpgsql
set search_path to ''
as $function$
declare
  v_settings public.consultation_settings;
  v_booking public.consultation_bookings;
  v_local_today date;
  v_weekday smallint;
  v_new_slot_start_utc timestamptz;
  v_rule_active boolean := false;
  v_day_blocked boolean := null;
  v_slot_blocked boolean := null;
  v_slot_taken boolean := false;
  v_created public.booking_reschedule_requests;
  v_clean_reason text := left(trim(coalesce(p_reason, '')), 500);
begin
  if p_actor_type not in ('admin', 'user') then
    raise exception 'INVALID_ACTOR' using errcode = 'P0001';
  end if;

  select * into v_settings
  from public.consultation_settings
  where id = 1;

  if not found then
    raise exception 'CONSULTATION_SETTINGS_MISSING' using errcode = 'P0001';
  end if;

  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if p_actor_type = 'user' and v_booking.user_id is distinct from p_actor_user_id then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.status not in ('confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_RESCHEDULABLE' using errcode = 'P0001';
  end if;

  -- Check self-service limits for user-initiated requests ONLY if there is NO active admin proposal being countered
  if p_actor_type = 'user' then
    if not exists (
      select 1
      from public.booking_reschedule_requests r
      where r.booking_id = v_booking.id
        and r.status = 'pending'
        and r.initiated_by = 'admin'
    ) then
      if v_booking.reschedule_count >= v_settings.max_reschedules_per_booking then
        raise exception 'RESCHEDULE_LIMIT_REACHED' using errcode = 'P0001';
      end if;

      if v_booking.slot_start_utc <= now() + make_interval(hours => v_settings.cancellation_cutoff_hours) then
        raise exception 'CUTOFF_WINDOW_PASSED' using errcode = 'P0001';
      end if;
    end if;

    v_local_today := (now() at time zone v_settings.timezone)::date;
    if p_proposed_booking_date <= v_local_today
       or p_proposed_booking_date > (v_local_today + v_settings.booking_window_days) then
      raise exception 'DATE_OUT_OF_WINDOW' using errcode = 'P0001';
    end if;
  end if;

  v_new_slot_start_utc := ((p_proposed_booking_date + p_proposed_slot_time) at time zone v_settings.timezone);

  if v_new_slot_start_utc <= now() then
    raise exception 'SLOT_IN_PAST' using errcode = 'P0001';
  end if;

  if v_new_slot_start_utc = v_booking.slot_start_utc then
    raise exception 'SAME_SLOT_SELECTED' using errcode = 'P0001';
  end if;

  v_weekday := extract(dow from p_proposed_booking_date)::smallint;

  select exists (
    select 1
    from public.availability_rules
    where weekday = v_weekday
      and slot_time = p_proposed_slot_time
      and is_active = true
  ) into v_rule_active;

  select is_blocked into v_day_blocked
  from public.availability_overrides
  where override_date = p_proposed_booking_date
    and slot_time is null;

  select is_blocked into v_slot_blocked
  from public.availability_overrides
  where override_date = p_proposed_booking_date
    and slot_time = p_proposed_slot_time;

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

  select exists (
    select 1
    from public.consultation_bookings b
    where b.slot_start_utc = v_new_slot_start_utc
      and b.status in ('confirmed', 'rescheduled', 'pending_payment')
      and (b.status <> 'pending_payment' or b.hold_expires_at is null or b.hold_expires_at > now())
      and b.id <> v_booking.id
  ) into v_slot_taken;

  if v_slot_taken then
    raise exception 'SLOT_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  -- Close any prior pending proposal (countered if other side responds, superseded if same side updates)
  update public.booking_reschedule_requests
  set status = case when initiated_by <> p_actor_type then 'countered' else 'superseded' end,
      responded_by = p_actor_type,
      responded_user_id = p_actor_user_id,
      response_note = v_clean_reason,
      responded_at = now(),
      updated_at = now()
  where booking_id = v_booking.id
    and status = 'pending';

  insert into public.booking_reschedule_requests (
    booking_id,
    initiated_by,
    initiator_user_id,
    from_booking_date,
    from_slot_time,
    proposed_booking_date,
    proposed_slot_time,
    proposed_slot_start_utc,
    reason,
    status
  ) values (
    v_booking.id,
    p_actor_type,
    p_actor_user_id,
    v_booking.booking_date,
    v_booking.slot_time,
    p_proposed_booking_date,
    p_proposed_slot_time,
    v_new_slot_start_utc,
    v_clean_reason,
    'pending'
  ) returning * into v_created;

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    'reschedule_requested',
    p_actor_type,
    p_actor_user_id,
    jsonb_build_object('booking_date', v_booking.booking_date, 'slot_time', v_booking.slot_time),
    jsonb_build_object(
      'proposed_booking_date', v_created.proposed_booking_date,
      'proposed_slot_time', v_created.proposed_slot_time,
      'initiated_by', p_actor_type
    ),
    case
      when v_clean_reason <> '' then v_clean_reason
      when p_actor_type = 'admin' then 'Founder proposed a new consultation time awaiting client approval.'
      else 'Client requested a new consultation time awaiting founder confirmation.'
    end
  );

  return v_created;
end;
$function$;

-- 2. Accept a pending reschedule proposal atomically
create or replace function private.accept_booking_reschedule(
  p_request_id bigint,
  p_responder_type text,
  p_responder_user_id uuid,
  p_note text default ''::text
)
returns public.consultation_bookings
language plpgsql
set search_path to ''
as $function$
declare
  v_settings public.consultation_settings;
  v_req public.booking_reschedule_requests;
  v_booking public.consultation_bookings;
  v_weekday smallint;
  v_new_slot_start_utc timestamptz;
  v_new_slot_end_utc timestamptz;
  v_first_lock_ts timestamptz;
  v_second_lock_ts timestamptz;
  v_rule_active boolean := false;
  v_day_blocked boolean := null;
  v_slot_blocked boolean := null;
  v_updated public.consultation_bookings;
  v_clean_note text := left(trim(coalesce(p_note, '')), 500);
begin
  if p_responder_type not in ('admin', 'user') then
    raise exception 'INVALID_ACTOR' using errcode = 'P0001';
  end if;

  select * into v_settings
  from public.consultation_settings
  where id = 1;

  if not found then
    raise exception 'CONSULTATION_SETTINGS_MISSING' using errcode = 'P0001';
  end if;

  select * into v_req
  from public.booking_reschedule_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'REQUEST_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'REQUEST_NOT_PENDING' using errcode = 'P0001';
  end if;

  if v_req.initiated_by = p_responder_type then
    raise exception 'CANNOT_ACCEPT_OWN_PROPOSAL' using errcode = 'P0001';
  end if;

  select * into v_booking
  from public.consultation_bookings
  where id = v_req.booking_id;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if p_responder_type = 'user' and v_booking.user_id is distinct from p_responder_user_id then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.status not in ('confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_RESCHEDULABLE' using errcode = 'P0001';
  end if;

  v_new_slot_start_utc := ((v_req.proposed_booking_date + v_req.proposed_slot_time) at time zone v_settings.timezone);
  v_new_slot_end_utc := v_new_slot_start_utc + make_interval(mins => v_settings.slot_duration_minutes);

  if v_new_slot_start_utc <= now() then
    update public.booking_reschedule_requests
    set status = 'expired',
        responded_by = 'system',
        responded_at = now(),
        updated_at = now()
    where id = v_req.id;
    raise exception 'SLOT_IN_PAST' using errcode = 'P0001';
  end if;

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
  where id = v_req.booking_id
  for update;

  v_weekday := extract(dow from v_req.proposed_booking_date)::smallint;

  select exists (
    select 1
    from public.availability_rules
    where weekday = v_weekday
      and slot_time = v_req.proposed_slot_time
      and is_active = true
  ) into v_rule_active;

  select is_blocked into v_day_blocked
  from public.availability_overrides
  where override_date = v_req.proposed_booking_date
    and slot_time is null;

  select is_blocked into v_slot_blocked
  from public.availability_overrides
  where override_date = v_req.proposed_booking_date
    and slot_time = v_req.proposed_slot_time;

  if coalesce(v_day_blocked, false) = true or (v_slot_blocked is not null and v_slot_blocked = true) or (v_slot_blocked is null and not v_rule_active) then
    raise exception 'SLOT_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  update public.consultation_bookings
  set status = 'expired',
      updated_at = now()
  where status = 'pending_payment'
    and hold_expires_at is not null
    and hold_expires_at <= now()
    and slot_start_utc = v_new_slot_start_utc;

  update public.consultation_bookings
  set booking_date = v_req.proposed_booking_date,
      slot_time = v_req.proposed_slot_time,
      slot_start_utc = v_new_slot_start_utc,
      slot_end_utc = v_new_slot_end_utc,
      status = 'rescheduled',
      -- Only count user-initiated reschedules against self-service quota; admin-proposed moves are free
      reschedule_count = case when v_req.initiated_by = 'user' then v_booking.reschedule_count + 1 else v_booking.reschedule_count end,
      last_rescheduled_at = now(),
      updated_at = now()
  where id = v_booking.id
  returning * into v_updated;

  update public.booking_reschedule_requests
  set status = 'accepted',
      responded_by = p_responder_type,
      responded_user_id = p_responder_user_id,
      response_note = v_clean_note,
      responded_at = now(),
      updated_at = now()
  where id = v_req.id;

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    'rescheduled',
    p_responder_type,
    p_responder_user_id,
    jsonb_build_object('booking_date', v_booking.booking_date, 'slot_time', v_booking.slot_time, 'status', v_booking.status),
    jsonb_build_object(
      'booking_date', v_updated.booking_date,
      'slot_time', v_updated.slot_time,
      'status', v_updated.status,
      'initiated_by', v_req.initiated_by,
      'accepted_by', p_responder_type
    ),
    case
      when v_clean_note <> '' then v_clean_note
      when p_responder_type = 'user' then 'Client accepted founder reschedule proposal.'
      else 'Founder confirmed client reschedule request.'
    end
  );

  return v_updated;
end;
$function$;

create or replace function public.propose_booking_reschedule(
  p_booking_id bigint,
  p_actor_type text,
  p_actor_user_id uuid,
  p_proposed_booking_date date,
  p_proposed_slot_time time without time zone,
  p_reason text default ''::text
)
returns public.booking_reschedule_requests
language sql
set search_path to ''
as $function$
  select * from private.propose_booking_reschedule(
    p_booking_id, p_actor_type, p_actor_user_id, p_proposed_booking_date, p_proposed_slot_time, p_reason
  );
$function$;

create or replace function public.accept_booking_reschedule(
  p_request_id bigint,
  p_responder_type text,
  p_responder_user_id uuid,
  p_note text default ''::text
)
returns public.consultation_bookings
language sql
set search_path to ''
as $function$
  select * from private.accept_booking_reschedule(
    p_request_id, p_responder_type, p_responder_user_id, p_note
  );
$function$;

create or replace function public.cancel_consultation_booking(
  p_booking_id bigint,
  p_user_id uuid,
  p_reason text default ''::text
)
returns public.consultation_bookings
language sql
set search_path to ''
as $function$
  select * from private.cancel_consultation_booking(p_booking_id, p_user_id, p_reason);
$function$;

create or replace function public.admin_cancel_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_reason text default ''::text
)
returns public.consultation_bookings
language sql
set search_path to ''
as $function$
  select * from private.admin_cancel_booking(p_booking_id, p_admin_id, p_reason);
$function$;

revoke all on function public.propose_booking_reschedule(bigint, text, uuid, date, time without time zone, text) from public, anon, authenticated;
grant execute on function public.propose_booking_reschedule(bigint, text, uuid, date, time without time zone, text) to service_role;

revoke all on function public.accept_booking_reschedule(bigint, text, uuid, text) from public, anon, authenticated;
grant execute on function public.accept_booking_reschedule(bigint, text, uuid, text) to service_role;
