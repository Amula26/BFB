-- Build From BASE — Migration 0012: Founder-Only Security, Booking Ops & Full Public/Admin Course Management
-- NOTE: Prepared for review / staging execution. Do NOT apply blindly to live production without review.
-- Preserves all existing tables, data, and RLS policies from 0001-0011.

-- ---------------------------------------------------------------------------
-- 1. Single-Founder Auth Enforcement, Last-Active-Founder Guards & TRUNCATE Protection
-- ---------------------------------------------------------------------------

-- Enforce strictly ONE administrator role: 'founder'. Reject any multi-role expansion.
alter table public.admin_users
  drop constraint if exists admin_users_role_check;

alter table public.admin_users
  add constraint admin_users_role_check
  check (role = 'founder');

revoke all on public.admin_users from public, anon;
revoke insert, update, delete, truncate, trigger on public.admin_users from authenticated, service_role;
grant select on public.admin_users to authenticated;

create or replace function private.is_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users a
    where a.user_id = (select auth.uid())
      and a.is_active = true
      and a.role = 'founder'
  );
$$;

create or replace function private.has_admin_role(p_allowed_roles text[])
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users a
    where a.user_id = (select auth.uid())
      and a.is_active = true
      and a.role = 'founder'
      and a.role = any(p_allowed_roles)
  );
$$;

revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

revoke execute on function private.has_admin_role(text[]) from public, anon;
grant execute on function private.has_admin_role(text[]) to authenticated;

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

-- ---------------------------------------------------------------------------
-- 2. Extend consultation_bookings & booking_events for Admin Notes / History
-- ---------------------------------------------------------------------------

alter table public.consultation_bookings
  add column if not exists admin_notes text not null default ''
    check (char_length(admin_notes) <= 2000);

alter table public.booking_events
  drop constraint if exists booking_events_event_type_check;

alter table public.booking_events
  add constraint booking_events_event_type_check check (
    event_type in (
      'created',
      'payment_confirmed',
      'details_updated',
      'rescheduled',
      'cancelled',
      'completed',
      'expired',
      'refund_required',
      'refund_initiated',
      'refund_reconciliation_required',
      'refund_failed',
      'refunded',
      'admin_note_updated',
      'status_updated',
      'anonymised'
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Immutable Founder Audit Logs (Bookings, Availability & Course Ops)
-- ---------------------------------------------------------------------------

create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  admin_user_id uuid not null,
  admin_role text not null check (admin_role = 'founder'),
  action text not null check (char_length(trim(action)) between 1 and 80),
  entity_table text not null check (char_length(trim(entity_table)) between 1 and 80),
  entity_id text not null default '' check (char_length(entity_id) <= 120),
  previous_state jsonb not null default '{}'::jsonb,
  new_state jsonb not null default '{}'::jsonb,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

alter table public.admin_audit_logs enable row level security;
alter table public.admin_audit_logs force row level security;

create index if not exists admin_audit_logs_created_idx
  on public.admin_audit_logs (created_at desc);

create index if not exists admin_audit_logs_entity_idx
  on public.admin_audit_logs (entity_table, entity_id, created_at desc);

drop policy if exists "admin_audit_logs_role_scoped_select" on public.admin_audit_logs;
create policy "admin_audit_logs_founder_select"
  on public.admin_audit_logs
  for select
  to authenticated
  using ((select private.is_admin()));

revoke all on public.admin_audit_logs from public, anon, authenticated;
grant select (id, admin_role, action, entity_table, entity_id, note, created_at)
  on public.admin_audit_logs to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Multi-Course Hierarchy & Founder Publication / Lock Controls
--    States: draft | published | unpublished | archived + is_locked boolean
-- ---------------------------------------------------------------------------

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table if not exists public.courses (
  id bigint generated by default as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) between 2 and 120),
  title text not null check (char_length(trim(title)) between 2 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  thumbnail_asset_id bigint references public.media_assets(id) on delete set null,
  sort_order smallint not null default 1 check (sort_order > 0),
  publish_status text not null default 'draft' check (publish_status in ('draft', 'published', 'unpublished', 'archived')),
  is_locked boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists courses_touch_updated_at on public.courses;
create trigger courses_touch_updated_at
  before update on public.courses
  for each row
  execute function private.touch_updated_at();

create index if not exists courses_public_order_idx
  on public.courses (sort_order asc, id asc)
  where publish_status = 'published' and is_active = true;

-- Seed default Build From BASE public Free Course linking all existing 17 lessons
insert into public.courses (id, slug, title, description, sort_order, publish_status, is_locked, is_active)
values (
  1,
  'build-from-base-foundations',
  'Understand the foundations of building web and mobile apps.',
  'A structured learning path across people, design, business, product, technology and AI-assisted development. Browse the full curriculum and see what is coming next.',
  1,
  'published',
  false,
  true
)
on conflict (id) do nothing;

select setval(
  pg_get_serial_sequence('public.courses', 'id'),
  greatest((select coalesce(max(id), 1) from public.courses), 1),
  true
);

alter table public.courses enable row level security;
alter table public.courses force row level security;

drop policy if exists "courses_public_select" on public.courses;
create policy "courses_public_select"
  on public.courses
  for select
  to anon, authenticated
  using (
    publish_status = 'published'
    and is_active = true
  );

drop policy if exists "courses_admin_all" on public.courses;
create policy "courses_admin_all"
  on public.courses
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

revoke all on public.courses from public, anon, authenticated;
grant select on public.courses to anon, authenticated;
grant insert, update, delete on public.courses to authenticated;

-- Extend course_lessons cleanly (reusing all existing 17 rows under course_id = 1)
alter table public.course_lessons
  add column if not exists course_id bigint not null default 1
    references public.courses(id) on delete restrict,
  add column if not exists content_markdown text not null default ''
    check (char_length(content_markdown) <= 40000);

alter table public.course_lessons
  drop constraint if exists course_lessons_lesson_number_key;
alter table public.course_lessons
  drop constraint if exists course_lessons_slug_key;
alter table public.course_lessons
  drop constraint if exists course_lessons_publish_status_check;

alter table public.course_lessons
  add constraint course_lessons_course_number_unique unique (course_id, lesson_number),
  add constraint course_lessons_course_slug_unique unique (course_id, slug),
  add constraint course_lessons_publish_status_check
    check (publish_status in ('draft', 'published', 'unpublished'));

-- Extend course_topics cleanly (reusing all existing 245 rows)
alter table public.course_topics
  add column if not exists publish_status text not null default 'published'
    check (publish_status in ('draft', 'published', 'unpublished')),
  add column if not exists content_markdown text not null default ''
    check (char_length(content_markdown) <= 20000),
  add column if not exists media_asset_id bigint
    references public.media_assets(id) on delete set null;

create index if not exists course_lessons_course_order_idx
  on public.course_lessons (course_id, lesson_number);

create index if not exists course_topics_lesson_order_pub_idx
  on public.course_topics (lesson_id, topic_number)
  where is_active = true and publish_status = 'published' and is_locked = false;

-- ---------------------------------------------------------------------------
-- 5. Backend-Enforced Course Lock & Publication Access Policies (No Leak)
-- ---------------------------------------------------------------------------

-- Lessons: public visitors see published lessons of published courses only;
-- content_markdown is revoked from direct SELECT unless retrieved via unlocked RPC or founder role.
drop policy if exists "course_lessons_public_select" on public.course_lessons;
create policy "course_lessons_public_select"
  on public.course_lessons
  for select
  to anon, authenticated
  using (
    is_active = true
    and publish_status = 'published'
    and exists (
      select 1
      from public.courses c
      where c.id = course_lessons.course_id
        and c.publish_status = 'published'
        and c.is_active = true
    )
  );

revoke all on public.course_lessons from public, anon;
revoke insert, update, delete on public.course_lessons from authenticated;
revoke select on public.course_lessons from authenticated;
grant select (
  id, course_id, slug, lesson_number, title, description,
  is_locked, status_label, has_workbook, thumbnail_asset_id,
  publish_status, is_active, created_at, updated_at
) on public.course_lessons to anon, authenticated;

-- Topics: public visitors can ONLY select published, unlocked topics whose parent lesson & course are ALSO published, active, and unlocked.
drop policy if exists "course_topics_public_select" on public.course_topics;
create policy "course_topics_public_select"
  on public.course_topics
  for select
  to anon, authenticated
  using (
    is_active = true
    and publish_status = 'published'
    and is_locked = false
    and exists (
      select 1
      from public.course_lessons l
      join public.courses c on c.id = l.course_id
      where l.id = course_topics.lesson_id
        and l.is_active = true
        and l.publish_status = 'published'
        and l.is_locked = false
        and c.is_active = true
        and c.publish_status = 'published'
        and c.is_locked = false
    )
  );

revoke all on public.course_topics from public, anon;
revoke insert, update, delete on public.course_topics from authenticated;
grant select on public.course_topics to anon, authenticated;

-- Videos: free public videos require published + unlocked parent hierarchy (course + lesson + optional topic).
drop policy if exists "course_videos_anon_select" on public.course_videos;
drop policy if exists "course_videos_auth_select" on public.course_videos;

create policy "course_videos_anon_select"
  on public.course_videos
  for select
  to anon
  using (
    is_published = true
    and is_free_open = true
    and exists (
      select 1
      from public.course_lessons l
      join public.courses c on c.id = l.course_id
      where l.id = course_videos.lesson_id
        and l.is_active = true
        and l.publish_status = 'published'
        and l.is_locked = false
        and c.is_active = true
        and c.publish_status = 'published'
        and c.is_locked = false
    )
    and (
      course_videos.topic_id is null
      or exists (
        select 1
        from public.course_topics t
        where t.id = course_videos.topic_id
          and t.is_active = true
          and t.publish_status = 'published'
          and t.is_locked = false
      )
    )
  );

create policy "course_videos_auth_select"
  on public.course_videos
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (
      is_published = true
      and is_free_open = true
      and exists (
        select 1
        from public.course_lessons l
        join public.courses c on c.id = l.course_id
        where l.id = course_videos.lesson_id
          and l.is_active = true
          and l.publish_status = 'published'
          and l.is_locked = false
          and c.is_active = true
          and c.publish_status = 'published'
          and c.is_locked = false
      )
      and (
        course_videos.topic_id is null
        or exists (
          select 1
          from public.course_topics t
          where t.id = course_videos.topic_id
            and t.is_active = true
            and t.publish_status = 'published'
            and t.is_locked = false
        )
      )
    )
  );

-- Workbooks: published parent hierarchy only
drop policy if exists "course_workbooks_anon_select" on public.course_workbooks;
drop policy if exists "course_workbooks_auth_select" on public.course_workbooks;

create policy "course_workbooks_anon_select"
  on public.course_workbooks
  for select
  to anon
  using (
    is_active = true
    and exists (
      select 1
      from public.course_lessons l
      join public.courses c on c.id = l.course_id
      where l.id = course_workbooks.lesson_id
        and l.is_active = true
        and l.publish_status = 'published'
        and c.is_active = true
        and c.publish_status = 'published'
    )
  );

create policy "course_workbooks_auth_select"
  on public.course_workbooks
  for select
  to authenticated
  using (
    (select private.is_admin())
    or (
      is_active = true
      and exists (
        select 1
        from public.course_lessons l
        join public.courses c on c.id = l.course_id
        where l.id = course_workbooks.lesson_id
          and l.is_active = true
          and l.publish_status = 'published'
          and c.is_active = true
          and c.publish_status = 'published'
      )
    )
  );

-- Aggregate topic counts RPC so locked published lessons can show "7 TOPICS" without exposing locked topic titles or content.
create or replace function public.get_public_course_lesson_stats(p_course_id bigint default null)
returns table (
  lesson_id bigint,
  total_published_topics integer,
  unlocked_topics integer
)
language sql
security definer
stable
set search_path = ''
as $$
  select
    l.id as lesson_id,
    count(t.id) filter (where t.id is not null)::integer as total_published_topics,
    case
      when c.is_locked = false and l.is_locked = false
        then count(t.id) filter (where t.id is not null and t.is_locked = false)::integer
      else 0
    end as unlocked_topics
  from public.course_lessons l
  join public.courses c on c.id = l.course_id
  left join public.course_topics t
    on t.lesson_id = l.id
   and t.is_active = true
   and t.publish_status = 'published'
  where l.is_active = true
    and l.publish_status = 'published'
    and c.is_active = true
    and c.publish_status = 'published'
    and (p_course_id is null or c.id = p_course_id)
  group by l.id, c.is_locked, l.is_locked;
$$;

revoke execute on function public.get_public_course_lesson_stats(bigint) from public;
grant execute on function public.get_public_course_lesson_stats(bigint) to anon, authenticated;

-- Lesson detail RPC enforcing backend publication & lock checks before returning content_markdown.
create or replace function public.get_public_course_lesson_detail(p_lesson_id bigint)
returns table (
  lesson_id bigint,
  content_markdown text
)
language sql
security definer
stable
set search_path = ''
as $$
  select
    l.id as lesson_id,
    l.content_markdown
  from public.course_lessons l
  join public.courses c on c.id = l.course_id
  where l.id = p_lesson_id
    and l.is_active = true
    and l.publish_status = 'published'
    and l.is_locked = false
    and c.is_active = true
    and c.publish_status = 'published'
    and c.is_locked = false;
$$;

revoke execute on function public.get_public_course_lesson_detail(bigint) from public;
grant execute on function public.get_public_course_lesson_detail(bigint) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Atomic Admin Booking Management RPCs (private schema, service_role only)
-- ---------------------------------------------------------------------------

create or replace function private.admin_confirm_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_note text default ''
)
returns public.consultation_bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_booking public.consultation_bookings;
  v_tx public.payment_transactions;
  v_updated public.consultation_bookings;
  v_slot_taken boolean := false;
  v_clean_note text := left(trim(coalesce(p_note, '')), 500);
begin
  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(
    hashtext('bfb_slot_' || to_char(v_booking.slot_start_utc at time zone 'UTC', 'YYYYMMDDHH24MISS'))
  );

  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id
  for update;

  if v_booking.status <> 'pending_payment' then
    raise exception 'BOOKING_NOT_CONFIRMABLE' using errcode = 'P0001';
  end if;

  select exists (
    select 1
    from public.consultation_bookings b
    where b.slot_start_utc = v_booking.slot_start_utc
      and b.status in ('pending_payment', 'confirmed', 'rescheduled')
      and b.id <> v_booking.id
  ) into v_slot_taken;

  if v_slot_taken then
    raise exception 'SLOT_ALREADY_TAKEN' using errcode = 'P0001';
  end if;

  select * into v_tx
  from public.payment_transactions
  where booking_id = v_booking.id
  order by created_at desc
  limit 1
  for update;

  if found and v_tx.provider = 'demo' and v_tx.status = 'created' then
    update public.payment_transactions
    set status = 'captured',
        verified_at = now(),
        updated_at = now()
    where id = v_tx.id;
  end if;

  update public.consultation_bookings
  set status = 'confirmed',
      hold_expires_at = null,
      confirmed_at = coalesce(confirmed_at, now()),
      updated_at = now()
  where id = v_booking.id
  returning * into v_updated;

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    'status_updated',
    'admin',
    p_admin_id,
    jsonb_build_object('status', v_booking.status),
    jsonb_build_object('status', v_updated.status),
    case when v_clean_note <> '' then v_clean_note else 'Pending hold manually confirmed by founder.' end
  );

  return v_updated;
end;
$$;

create or replace function private.admin_reschedule_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_new_booking_date date,
  p_new_slot_time time,
  p_note text default ''
)
returns public.consultation_bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_settings public.consultation_settings;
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
  select * into v_settings
  from public.consultation_settings
  where id = 1;

  if not found then
    raise exception 'CONSULTATION_SETTINGS_MISSING' using errcode = 'P0001';
  end if;

  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.status not in ('confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_RESCHEDULABLE' using errcode = 'P0001';
  end if;

  v_new_slot_start_utc := ((p_new_booking_date + p_new_slot_time) at time zone v_settings.timezone);
  v_new_slot_end_utc := v_new_slot_start_utc + make_interval(mins => v_settings.slot_duration_minutes);

  if v_new_slot_start_utc <= now() then
    raise exception 'SLOT_IN_PAST' using errcode = 'P0001';
  end if;

  if v_new_slot_start_utc = v_booking.slot_start_utc then
    raise exception 'SAME_SLOT_SELECTED' using errcode = 'P0001';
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
  where id = p_booking_id
  for update;

  if v_booking.status not in ('confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_RESCHEDULABLE' using errcode = 'P0001';
  end if;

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
    'admin',
    p_admin_id,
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
    case when v_clean_note <> '' then v_clean_note else 'Rescheduled by founder.' end
  );

  return v_updated;
end;
$$;

create or replace function private.admin_cancel_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_reason text default ''
)
returns public.consultation_bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_booking public.consultation_bookings;
  v_has_real_captured_payment boolean := false;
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
      'cancellation_reason', v_updated.cancellation_reason
    ),
    case when v_clean_reason <> '' then v_clean_reason else 'Cancelled by founder.' end
  );

  return v_updated;
end;
$$;

create or replace function private.admin_complete_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_note text default ''
)
returns public.consultation_bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_booking public.consultation_bookings;
  v_updated public.consultation_bookings;
  v_clean_note text := left(trim(coalesce(p_note, '')), 500);
begin
  select * into v_booking
  from public.consultation_bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.status not in ('confirmed', 'rescheduled') then
    raise exception 'BOOKING_NOT_COMPLETABLE' using errcode = 'P0001';
  end if;

  update public.consultation_bookings
  set status = 'completed',
      updated_at = now()
  where id = v_booking.id
  returning * into v_updated;

  insert into public.booking_events (
    booking_id, event_type, actor_type, actor_user_id, previous_state, new_state, note
  ) values (
    v_booking.id,
    'completed',
    'admin',
    p_admin_id,
    jsonb_build_object('status', v_booking.status),
    jsonb_build_object('status', 'completed'),
    case when v_clean_note <> '' then v_clean_note else 'Marked completed by founder.' end
  );

  return v_updated;
end;
$$;

revoke all on function private.admin_confirm_booking(bigint, uuid, text) from public, anon, authenticated;
grant execute on function private.admin_confirm_booking(bigint, uuid, text) to service_role;

revoke all on function private.admin_reschedule_booking(bigint, uuid, date, time, text) from public, anon, authenticated;
grant execute on function private.admin_reschedule_booking(bigint, uuid, date, time, text) to service_role;

revoke all on function private.admin_cancel_booking(bigint, uuid, text) from public, anon, authenticated;
grant execute on function private.admin_cancel_booking(bigint, uuid, text) to service_role;

revoke all on function private.admin_complete_booking(bigint, uuid, text) from public, anon, authenticated;
grant execute on function private.admin_complete_booking(bigint, uuid, text) to service_role;

-- Thin PostgREST RPC wrappers (restricted strictly to service_role)
create or replace function public.admin_confirm_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_note text default ''
)
returns public.consultation_bookings
language sql
security invoker
set search_path = ''
as $$
  select * from private.admin_confirm_booking(p_booking_id, p_admin_id, p_note);
$$;

create or replace function public.admin_reschedule_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_new_booking_date date,
  p_new_slot_time time,
  p_note text default ''
)
returns public.consultation_bookings
language sql
security invoker
set search_path = ''
as $$
  select * from private.admin_reschedule_booking(
    p_booking_id, p_admin_id, p_new_booking_date, p_new_slot_time, p_note
  );
$$;

create or replace function public.admin_cancel_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_reason text default ''
)
returns public.consultation_bookings
language sql
security invoker
set search_path = ''
as $$
  select * from private.admin_cancel_booking(p_booking_id, p_admin_id, p_reason);
$$;

create or replace function public.admin_complete_booking(
  p_booking_id bigint,
  p_admin_id uuid,
  p_note text default ''
)
returns public.consultation_bookings
language sql
security invoker
set search_path = ''
as $$
  select * from private.admin_complete_booking(p_booking_id, p_admin_id, p_note);
$$;

revoke all on function public.admin_confirm_booking(bigint, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_confirm_booking(bigint, uuid, text) to service_role;

revoke all on function public.admin_reschedule_booking(bigint, uuid, date, time, text) from public, anon, authenticated;
grant execute on function public.admin_reschedule_booking(bigint, uuid, date, time, text) to service_role;

revoke all on function public.admin_cancel_booking(bigint, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_cancel_booking(bigint, uuid, text) to service_role;

revoke all on function public.admin_complete_booking(bigint, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_complete_booking(bigint, uuid, text) to service_role;
