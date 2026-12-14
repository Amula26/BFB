-- Build From BASE — Clean Fresh-Setup CMS Content Schema & service_role RPC Wrappers
-- Designed for brand-new PostgreSQL / Supabase environments:
--   - Zero DROP, DELETE, TRUNCATE, or destructive ALTER operations
--   - Explicit REVOKE ALL before granting least-privilege SELECT (anon/authenticated)
--     and INSERT/UPDATE/DELETE (authenticated admin via private.is_admin())
--   - Non-overlapping RLS policies to avoid multiple_permissive_policies warnings

-- ---------------------------------------------------------------------------
-- 1. Site Settings (Singleton Copy, Asset URLs & Page Headings)
-- ---------------------------------------------------------------------------

create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null,
  logo_url text not null,
  logo_alt text not null,
  hero_headline_line_1 text not null,
  hero_headline_line_2 text not null,
  hero_headline_line_3_prefix text not null,
  hero_highlight_pill text not null,
  hero_image_url text not null,
  hero_image_alt text not null,
  products_section_title text not null,
  work_section_title text not null,
  connect_heading text not null,
  connect_intro text not null,
  connect_email_prefix text not null,
  connect_email text not null,
  footer_copyright_brand text not null,
  footer_location_text text not null,
  consulting_page_title text not null,
  consulting_page_lead text not null,
  consulting_step1_title text not null,
  consulting_date_label text not null,
  consulting_date_help text not null,
  consulting_slots_heading text not null,
  consulting_slots_hint text not null,
  consulting_step1_cta text not null,
  consulting_step2_title text not null,
  consulting_step2_intro text not null,
  consulting_step3_title text not null,
  consulting_fee_label text not null,
  consulting_payment_method_label text not null,
  consulting_payment_method_value text not null,
  consulting_demo_banner text not null,
  consulting_agree_label text not null,
  consulting_confirm_cta_prefix text not null,
  consulting_summary_subtitle text not null,
  consulting_summary_fee_note text not null,
  consulting_summary_disclaimer text not null,
  booking_success_eyebrow text not null,
  booking_success_title text not null,
  booking_success_lead text not null,
  courses_page_title text not null,
  courses_page_lead text not null,
  courses_section_title text not null,
  courses_workbooks_label text not null,
  courses_locked_status_label text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
alter table public.site_settings force row level security;

create trigger set_site_settings_updated_at
  before update on public.site_settings
  for each row
  execute function private.set_updated_at();

create policy "site_settings_anon_select"
  on public.site_settings for select to anon using (is_active = true);
create policy "site_settings_auth_select"
  on public.site_settings for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "site_settings_admin_update"
  on public.site_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 2. Navigation Items (Desktop Top Nav & Mobile Bottom Nav)
-- ---------------------------------------------------------------------------

create table if not exists public.navigation_items (
  id bigint generated always as identity primary key,
  placement text not null check (placement in ('desktop', 'mobile_bottom')),
  nav_key text not null check (nav_key in ('home', 'consulting', 'courses', 'about')),
  label text not null,
  route_path text not null,
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint navigation_items_placement_key_unique unique (placement, nav_key)
);

alter table public.navigation_items enable row level security;
alter table public.navigation_items force row level security;

create index if not exists navigation_items_active_order_idx
  on public.navigation_items (placement, sort_order) where is_active = true;

create trigger set_navigation_items_updated_at
  before update on public.navigation_items
  for each row execute function private.set_updated_at();

create policy "navigation_items_anon_select"
  on public.navigation_items for select to anon using (is_active = true);
create policy "navigation_items_auth_select"
  on public.navigation_items for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "navigation_items_admin_insert"
  on public.navigation_items for insert to authenticated with check ((select private.is_admin()));
create policy "navigation_items_admin_update"
  on public.navigation_items for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "navigation_items_admin_delete"
  on public.navigation_items for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 3. Social Links
-- ---------------------------------------------------------------------------

create table if not exists public.social_links (
  id bigint generated always as identity primary key,
  platform_key text not null unique check (platform_key in ('youtube', 'instagram')),
  label text not null,
  aria_label text not null,
  href text not null check (href ~* '^https?://'),
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.social_links enable row level security;
alter table public.social_links force row level security;

create trigger set_social_links_updated_at
  before update on public.social_links
  for each row execute function private.set_updated_at();

create policy "social_links_anon_select"
  on public.social_links for select to anon using (is_active = true);
create policy "social_links_auth_select"
  on public.social_links for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "social_links_admin_insert"
  on public.social_links for insert to authenticated with check ((select private.is_admin()));
create policy "social_links_admin_update"
  on public.social_links for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "social_links_admin_delete"
  on public.social_links for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 4. Hero Trust Benefits
-- ---------------------------------------------------------------------------

create table if not exists public.hero_trust_benefits (
  id bigint generated always as identity primary key,
  benefit_key text not null unique check (benefit_key in ('free', 'no-login', 'track-progress')),
  line_1 text not null,
  line_2 text not null,
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.hero_trust_benefits enable row level security;
alter table public.hero_trust_benefits force row level security;

create trigger set_hero_trust_benefits_updated_at
  before update on public.hero_trust_benefits
  for each row execute function private.set_updated_at();

create policy "hero_trust_benefits_anon_select"
  on public.hero_trust_benefits for select to anon using (is_active = true);
create policy "hero_trust_benefits_auth_select"
  on public.hero_trust_benefits for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "hero_trust_benefits_admin_insert"
  on public.hero_trust_benefits for insert to authenticated with check ((select private.is_admin()));
create policy "hero_trust_benefits_admin_update"
  on public.hero_trust_benefits for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "hero_trust_benefits_admin_delete"
  on public.hero_trust_benefits for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 5. Products (Upcoming Apps Cards)
-- ---------------------------------------------------------------------------

create table if not exists public.products (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  description text not null,
  status_label text not null,
  status_tone text not null default 'brand' check (status_tone in ('brand', 'neutral')),
  image_url text not null,
  image_alt text not null,
  has_light_tile boolean not null default false,
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;
alter table public.products force row level security;

create index if not exists products_active_order_idx
  on public.products (sort_order) where is_active = true;

create trigger set_products_updated_at
  before update on public.products
  for each row execute function private.set_updated_at();

create policy "products_anon_select"
  on public.products for select to anon using (is_active = true);
create policy "products_auth_select"
  on public.products for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "products_admin_insert"
  on public.products for insert to authenticated with check ((select private.is_admin()));
create policy "products_admin_update"
  on public.products for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "products_admin_delete"
  on public.products for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 6. 6D Work Process Stages
-- ---------------------------------------------------------------------------

create table if not exists public.work_process_stages (
  id bigint generated always as identity primary key,
  step_number smallint not null unique check (step_number > 0),
  stage_key text not null unique check (
    stage_key in ('discover', 'define', 'design', 'demo', 'development', 'delivery')
  ),
  title text not null,
  description text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.work_process_stages enable row level security;
alter table public.work_process_stages force row level security;

create trigger set_work_process_stages_updated_at
  before update on public.work_process_stages
  for each row execute function private.set_updated_at();

create policy "work_process_stages_anon_select"
  on public.work_process_stages for select to anon using (is_active = true);
create policy "work_process_stages_auth_select"
  on public.work_process_stages for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "work_process_stages_admin_insert"
  on public.work_process_stages for insert to authenticated with check ((select private.is_admin()));
create policy "work_process_stages_admin_update"
  on public.work_process_stages for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "work_process_stages_admin_delete"
  on public.work_process_stages for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 7. Consulting Topics & Booking Stepper Labels
-- ---------------------------------------------------------------------------

create table if not exists public.consulting_topics (
  id bigint generated always as identity primary key,
  label text not null unique,
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.consulting_topics enable row level security;
alter table public.consulting_topics force row level security;

create trigger set_consulting_topics_updated_at
  before update on public.consulting_topics
  for each row execute function private.set_updated_at();

create policy "consulting_topics_anon_select"
  on public.consulting_topics for select to anon using (is_active = true);
create policy "consulting_topics_auth_select"
  on public.consulting_topics for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "consulting_topics_admin_insert"
  on public.consulting_topics for insert to authenticated with check ((select private.is_admin()));
create policy "consulting_topics_admin_update"
  on public.consulting_topics for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "consulting_topics_admin_delete"
  on public.consulting_topics for delete to authenticated using ((select private.is_admin()));

create table if not exists public.booking_steps (
  id bigint generated always as identity primary key,
  step_number smallint not null unique check (step_number between 1 and 5),
  label text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.booking_steps enable row level security;
alter table public.booking_steps force row level security;

create trigger set_booking_steps_updated_at
  before update on public.booking_steps
  for each row execute function private.set_updated_at();

create policy "booking_steps_anon_select"
  on public.booking_steps for select to anon using (is_active = true);
create policy "booking_steps_auth_select"
  on public.booking_steps for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "booking_steps_admin_insert"
  on public.booking_steps for insert to authenticated with check ((select private.is_admin()));
create policy "booking_steps_admin_update"
  on public.booking_steps for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "booking_steps_admin_delete"
  on public.booking_steps for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 8. About Me / Founder Profile, Bio Paragraphs & Social Cards
-- ---------------------------------------------------------------------------

create table if not exists public.founder_profile (
  id integer primary key default 1 check (id = 1),
  heading text not null,
  statement text not null,
  role_label text not null,
  name text not null,
  portrait_url text not null,
  portrait_alt text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.founder_profile enable row level security;
alter table public.founder_profile force row level security;

create trigger set_founder_profile_updated_at
  before update on public.founder_profile
  for each row execute function private.set_updated_at();

create policy "founder_profile_anon_select"
  on public.founder_profile for select to anon using (is_active = true);
create policy "founder_profile_auth_select"
  on public.founder_profile for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "founder_profile_admin_update"
  on public.founder_profile for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create table if not exists public.founder_bio_paragraphs (
  id bigint generated always as identity primary key,
  sort_order smallint not null unique check (sort_order > 0),
  body text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.founder_bio_paragraphs enable row level security;
alter table public.founder_bio_paragraphs force row level security;

create trigger set_founder_bio_paragraphs_updated_at
  before update on public.founder_bio_paragraphs
  for each row execute function private.set_updated_at();

create policy "founder_bio_paragraphs_anon_select"
  on public.founder_bio_paragraphs for select to anon using (is_active = true);
create policy "founder_bio_paragraphs_auth_select"
  on public.founder_bio_paragraphs for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "founder_bio_paragraphs_admin_insert"
  on public.founder_bio_paragraphs for insert to authenticated with check ((select private.is_admin()));
create policy "founder_bio_paragraphs_admin_update"
  on public.founder_bio_paragraphs for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "founder_bio_paragraphs_admin_delete"
  on public.founder_bio_paragraphs for delete to authenticated using ((select private.is_admin()));

create table if not exists public.founder_social_profiles (
  id bigint generated always as identity primary key,
  platform_key text not null unique check (platform_key in ('portfolio', 'linkedin', 'instagram')),
  title text not null,
  subtitle text not null,
  href text not null check (href ~* '^https?://'),
  aria_label text not null,
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.founder_social_profiles enable row level security;
alter table public.founder_social_profiles force row level security;

create trigger set_founder_social_profiles_updated_at
  before update on public.founder_social_profiles
  for each row execute function private.set_updated_at();

create policy "founder_social_profiles_anon_select"
  on public.founder_social_profiles for select to anon using (is_active = true);
create policy "founder_social_profiles_auth_select"
  on public.founder_social_profiles for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "founder_social_profiles_admin_insert"
  on public.founder_social_profiles for insert to authenticated with check ((select private.is_admin()));
create policy "founder_social_profiles_admin_update"
  on public.founder_social_profiles for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "founder_social_profiles_admin_delete"
  on public.founder_social_profiles for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 9. Free Course Lessons & Topics
-- ---------------------------------------------------------------------------

create table if not exists public.course_lessons (
  id bigint generated always as identity primary key,
  lesson_number smallint not null unique check (lesson_number > 0),
  title text not null,
  description text not null,
  is_locked boolean not null default true,
  status_label text not null default 'Coming soon',
  has_workbook boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.course_lessons enable row level security;
alter table public.course_lessons force row level security;

create index if not exists course_lessons_active_order_idx
  on public.course_lessons (lesson_number) where is_active = true;

create trigger set_course_lessons_updated_at
  before update on public.course_lessons
  for each row execute function private.set_updated_at();

create policy "course_lessons_anon_select"
  on public.course_lessons for select to anon using (is_active = true);
create policy "course_lessons_auth_select"
  on public.course_lessons for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "course_lessons_admin_insert"
  on public.course_lessons for insert to authenticated with check ((select private.is_admin()));
create policy "course_lessons_admin_update"
  on public.course_lessons for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "course_lessons_admin_delete"
  on public.course_lessons for delete to authenticated using ((select private.is_admin()));

create table if not exists public.course_topics (
  id bigint generated always as identity primary key,
  lesson_id bigint not null references public.course_lessons(id) on delete cascade,
  topic_number smallint not null check (topic_number > 0),
  title text not null,
  is_locked boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_topics_lesson_order_unique unique (lesson_id, topic_number)
);

alter table public.course_topics enable row level security;
alter table public.course_topics force row level security;

create index if not exists course_topics_lesson_id_idx
  on public.course_topics (lesson_id, topic_number) where is_active = true;

create trigger set_course_topics_updated_at
  before update on public.course_topics
  for each row execute function private.set_updated_at();

create policy "course_topics_anon_select"
  on public.course_topics for select to anon using (is_active = true);
create policy "course_topics_auth_select"
  on public.course_topics for select to authenticated using (is_active = true or (select private.is_admin()));
create policy "course_topics_admin_insert"
  on public.course_topics for insert to authenticated with check ((select private.is_admin()));
create policy "course_topics_admin_update"
  on public.course_topics for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "course_topics_admin_delete"
  on public.course_topics for delete to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 10. Least-Privilege Grants (explicit REVOKE before GRANT)
-- ---------------------------------------------------------------------------

revoke all on
  public.site_settings,
  public.navigation_items,
  public.social_links,
  public.hero_trust_benefits,
  public.products,
  public.work_process_stages,
  public.consulting_topics,
  public.booking_steps,
  public.founder_profile,
  public.founder_bio_paragraphs,
  public.founder_social_profiles,
  public.course_lessons,
  public.course_topics
from public, anon, authenticated;

grant select on
  public.site_settings,
  public.navigation_items,
  public.social_links,
  public.hero_trust_benefits,
  public.products,
  public.work_process_stages,
  public.consulting_topics,
  public.booking_steps,
  public.founder_profile,
  public.founder_bio_paragraphs,
  public.founder_social_profiles,
  public.course_lessons,
  public.course_topics
to anon, authenticated;

grant insert, update, delete on
  public.navigation_items,
  public.social_links,
  public.hero_trust_benefits,
  public.products,
  public.work_process_stages,
  public.consulting_topics,
  public.booking_steps,
  public.founder_bio_paragraphs,
  public.founder_social_profiles,
  public.course_lessons,
  public.course_topics
to authenticated;

grant update on
  public.site_settings,
  public.founder_profile
to authenticated;

-- ---------------------------------------------------------------------------
-- 11. service_role-Only PostgREST RPC Wrappers for Edge Functions
-- ---------------------------------------------------------------------------

create or replace function public.check_rate_limit(
  p_bucket_key text,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.check_rate_limit(p_bucket_key, p_max_requests, p_window_seconds);
$$;

create or replace function public.expire_stale_booking_holds()
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.expire_stale_booking_holds();
$$;

create or replace function public.reserve_consultation_slot(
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
language sql
security invoker
set search_path = ''
as $$
  select * from private.reserve_consultation_slot(
    p_reference_code,
    p_lookup_token_hash,
    p_booking_date,
    p_slot_time,
    p_visitor_name,
    p_visitor_email,
    p_topic,
    p_challenge,
    p_goal,
    p_reference_url
  );
$$;

create or replace function public.confirm_booking_payment(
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
language sql
security invoker
set search_path = ''
as $$
  select * from private.confirm_booking_payment(
    p_provider,
    p_provider_order_id,
    p_provider_payment_id,
    p_amount_paise,
    p_currency,
    p_event_payload
  );
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

revoke all on function public.expire_stale_booking_holds() from public, anon, authenticated;
grant execute on function public.expire_stale_booking_holds() to service_role;

revoke all on function public.reserve_consultation_slot(
  text, text, date, time, text, text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.reserve_consultation_slot(
  text, text, date, time, text, text, text, text, text, text
) to service_role;

revoke all on function public.confirm_booking_payment(
  text, text, text, integer, text, jsonb
) from public, anon, authenticated;
grant execute on function public.confirm_booking_payment(
  text, text, text, integer, text, jsonb
) to service_role;
