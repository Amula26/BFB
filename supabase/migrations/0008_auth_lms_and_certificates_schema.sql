-- Build From BASE — Migration 0008: Auth, Desktop Nav Hierarchy + Login,
-- 240-Video LMS Tables, Learner Progress, Certificates & Consultation User Link

-- ---------------------------------------------------------------------------
-- 1. Desktop Navigation Priority Order & Login Entry (Mobile untouched)
-- ---------------------------------------------------------------------------

alter table public.navigation_items
  drop constraint if exists navigation_items_nav_key_check;

alter table public.navigation_items
  add constraint navigation_items_nav_key_check
  check (nav_key in ('home', 'consulting', 'courses', 'about', 'login'));

update public.navigation_items
set sort_order = case nav_key
  when 'home' then 1
  when 'courses' then 2
  when 'consulting' then 3
  when 'about' then 4
  else sort_order
end
where placement = 'desktop';

insert into public.navigation_items (
  placement,
  nav_key,
  label,
  route_path,
  sort_order,
  is_active,
  visibility,
  icon_key,
  publish_status
)
values (
  'desktop',
  'login',
  'Login',
  '/login',
  5,
  true,
  'desktop',
  'login',
  'published'
)
on conflict (placement, nav_key) do update set
  label = excluded.label,
  route_path = excluded.route_path,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active,
  visibility = excluded.visibility,
  icon_key = excluded.icon_key,
  publish_status = excluded.publish_status;

-- ---------------------------------------------------------------------------
-- 2. Learner Profiles & Auto-Provision Trigger on auth.users
-- ---------------------------------------------------------------------------

create table if not exists public.learner_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '' check (char_length(display_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.learner_profiles enable row level security;
alter table public.learner_profiles force row level security;

create trigger set_learner_profiles_updated_at
  before update on public.learner_profiles
  for each row execute function private.set_updated_at();

create policy "learner_profiles_select_own_or_admin"
  on public.learner_profiles
  for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

create policy "learner_profiles_insert_own"
  on public.learner_profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "learner_profiles_update_own"
  on public.learner_profiles
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.learner_profiles from public, anon, authenticated;
grant select, insert, update on public.learner_profiles to authenticated;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.learner_profiles (user_id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'display_name', '')
  )
  on conflict (user_id) do update set
    email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- 3. Open Curriculum Videos (~240 Video Architecture)
-- ---------------------------------------------------------------------------

create table if not exists public.course_videos (
  id bigint generated always as identity primary key,
  lesson_id bigint not null references public.course_lessons(id) on delete cascade,
  topic_id bigint null references public.course_topics(id) on delete set null,
  slug text not null unique,
  title text not null,
  description text not null default '',
  video_provider text not null default 'youtube' check (
    video_provider in ('youtube', 'cloudflare_stream', 'bunny', 'external_embed')
  ),
  external_video_id text not null,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  sort_order smallint not null check (sort_order > 0),
  is_free_open boolean not null default true,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_videos_lesson_order_unique unique (lesson_id, sort_order)
);

alter table public.course_videos enable row level security;
alter table public.course_videos force row level security;

create index if not exists course_videos_lesson_order_idx
  on public.course_videos (lesson_id, sort_order) where is_published = true;
create index if not exists course_videos_topic_id_idx
  on public.course_videos (topic_id) where topic_id is not null;

create trigger set_course_videos_updated_at
  before update on public.course_videos
  for each row execute function private.set_updated_at();

create policy "course_videos_anon_select"
  on public.course_videos
  for select
  to anon
  using (is_published = true and is_free_open = true);

create policy "course_videos_auth_select"
  on public.course_videos
  for select
  to authenticated
  using ((is_published = true and is_free_open = true) or (select private.is_admin()));

create policy "course_videos_admin_insert"
  on public.course_videos
  for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "course_videos_admin_update"
  on public.course_videos
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "course_videos_admin_delete"
  on public.course_videos
  for delete
  to authenticated
  using ((select private.is_admin()));

revoke all on public.course_videos from public, anon, authenticated;
grant select on public.course_videos to anon, authenticated;
grant insert, update, delete on public.course_videos to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Authenticated Learner Video Progress
-- ---------------------------------------------------------------------------

create table if not exists public.learner_video_progress (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id bigint not null references public.course_videos(id) on delete cascade,
  watched_seconds integer not null default 0 check (watched_seconds >= 0),
  completion_percent smallint not null default 0 check (completion_percent between 0 and 100),
  is_completed boolean not null default false,
  completed_at timestamptz null,
  last_watched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learner_video_progress_user_video_unique unique (user_id, video_id)
);

alter table public.learner_video_progress enable row level security;
alter table public.learner_video_progress force row level security;

create index if not exists learner_video_progress_video_idx
  on public.learner_video_progress (video_id);

create trigger set_learner_video_progress_updated_at
  before update on public.learner_video_progress
  for each row execute function private.set_updated_at();

create policy "learner_video_progress_select_own_or_admin"
  on public.learner_video_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

create policy "learner_video_progress_insert_own"
  on public.learner_video_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "learner_video_progress_update_own"
  on public.learner_video_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "learner_video_progress_delete_own"
  on public.learner_video_progress
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.learner_video_progress from public, anon, authenticated;
grant select, insert, update, delete on public.learner_video_progress to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Course Certificates (Server-Issued Only) & Public Verification RPC
-- ---------------------------------------------------------------------------

create table if not exists public.course_certificates (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_slug text not null default 'build-from-base-foundations',
  recipient_name text not null check (char_length(trim(recipient_name)) between 1 and 120),
  certificate_code text not null unique check (certificate_code ~ '^BFB-CERT-[0-9]{8}-[A-Z0-9]{6}$'),
  total_videos_completed integer not null check (total_videos_completed > 0),
  verification_hash text not null check (char_length(verification_hash) = 64),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_certificates_user_course_unique unique (user_id, course_slug)
);

alter table public.course_certificates enable row level security;
alter table public.course_certificates force row level security;

create trigger set_course_certificates_updated_at
  before update on public.course_certificates
  for each row execute function private.set_updated_at();

create policy "course_certificates_select_own_or_admin"
  on public.course_certificates
  for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

revoke all on public.course_certificates from public, anon, authenticated;
grant select on public.course_certificates to authenticated;

create or replace function public.verify_certificate(p_certificate_code text)
returns table (
  certificate_code text,
  recipient_name text,
  course_slug text,
  total_videos_completed integer,
  issued_at timestamptz,
  is_valid boolean
)
language sql
security definer
stable
set search_path = ''
as $$
  select
    c.certificate_code,
    c.recipient_name,
    c.course_slug,
    c.total_videos_completed,
    c.issued_at,
    (c.revoked_at is null) as is_valid
  from public.course_certificates c
  where c.certificate_code = upper(trim(p_certificate_code))
  limit 1;
$$;

revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Link Consultation Bookings to Optional / Verified auth.users
-- ---------------------------------------------------------------------------

alter table public.consultation_bookings
  add column if not exists user_id uuid null references auth.users(id) on delete set null;

create index if not exists consultation_bookings_user_id_idx
  on public.consultation_bookings (user_id) where user_id is not null;

-- ---------------------------------------------------------------------------
-- 7. Seed Auth, Account Hub & Booking OTP UI Copy in site_settings
-- ---------------------------------------------------------------------------

update public.site_settings
set ui_copy = coalesce(ui_copy, '{}'::jsonb) || jsonb_build_object(
  'navAccountLabel', 'Account',
  'loginTitle', 'Sign in to Build From BASE',
  'loginLead', 'Use your email to verify bookings, save video progress across ~240 planned lessons, download workbooks, and earn your certificate of completion.',
  'loginEmailLabel', 'Email address',
  'loginEmailPlaceholder', 'you@example.com',
  'loginSendOtpBtn', 'Send 6-digit login code',
  'loginSendingOtpBtn', 'Sending code…',
  'loginOtpLabel', '6-digit verification code',
  'loginOtpPlaceholder', 'Enter 6-digit code',
  'loginVerifyOtpBtn', 'Verify & sign in',
  'loginVerifyingOtpBtn', 'Verifying…',
  'loginResendOtpBtn', 'Send a new code',
  'loginOtpSentHint', 'We emailed a 6-digit verification code. Check your inbox (and spam folder) and enter it below.',
  'accountTitle', 'Your learning & booking account',
  'accountSignOutBtn', 'Sign out',
  'accountDisplayNameLabel', 'Certificate display name',
  'accountSaveProfileBtn', 'Save name',
  'accountProgressHeading', 'Learning progress & LMS',
  'accountWorkbooksHeading', 'Course workbooks (PDF)',
  'accountBookingsHeading', 'Your consultation bookings',
  'accountCertHeading', 'Certificate of completion',
  'bookingAuthTitle', 'Verify your email to complete payment',
  'bookingAuthLead', 'Sign in with a 6-digit code sent to your booking email so your appointment and confirmation are saved securely.',
  'bookingAuthVerifiedPrefix', 'Verified account:',
  'bookingAuthSwitchLink', 'Use a different email'
)
where id = 1;
