-- Build From BASE — Migration 0006: Storage Buckets, Media Asset Metadata,
-- Product Screenshots, Course Workbooks, Footer Links & CMS Asset/Theme Extensions
-- Non-destructive additive migration; preserves 0001-0005 history & RLS.

-- ---------------------------------------------------------------------------
-- 1. Supabase Storage Buckets (5 public media buckets + 1 private documents bucket)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'brand-assets',
    'brand-assets',
    true,
    2097152,
    array['image/png', 'image/webp', 'image/svg+xml', 'image/x-icon']
  ),
  (
    'product-assets',
    'product-assets',
    true,
    5242880,
    array['image/png', 'image/webp', 'image/jpeg', 'image/svg+xml']
  ),
  (
    'founder-assets',
    'founder-assets',
    true,
    5242880,
    array['image/png', 'image/webp', 'image/jpeg']
  ),
  (
    'course-assets',
    'course-assets',
    true,
    5242880,
    array['image/png', 'image/webp', 'image/jpeg', 'image/svg+xml']
  ),
  (
    'interface-assets',
    'interface-assets',
    true,
    5242880,
    array['image/png', 'image/webp', 'image/jpeg', 'image/svg+xml']
  ),
  (
    'documents',
    'documents',
    false,
    26214400,
    array['application/pdf']
  )
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- 2. Central Media Assets Metadata Table
-- ---------------------------------------------------------------------------

create table if not exists public.media_assets (
  id bigint generated always as identity primary key,
  slug text not null unique,
  asset_name text not null,
  storage_bucket text not null check (
    storage_bucket in (
      'brand-assets',
      'product-assets',
      'founder-assets',
      'course-assets',
      'interface-assets',
      'documents'
    )
  ),
  storage_path text not null,
  public_url text null,
  file_type text not null check (file_type in ('image', 'icon', 'document')),
  mime_type text not null,
  file_size integer not null check (file_size >= 0),
  width integer null check (width is null or width > 0),
  height integer null check (height is null or height > 0),
  alt_text text not null default '',
  description text not null default '',
  category text not null check (
    category in ('brand', 'product', 'founder', 'course', 'interface', 'document')
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_assets_bucket_path_unique unique (storage_bucket, storage_path)
);

alter table public.media_assets enable row level security;
alter table public.media_assets force row level security;

create index if not exists media_assets_category_active_idx
  on public.media_assets (category, is_active);

create trigger set_media_assets_updated_at
  before update on public.media_assets
  for each row execute function private.set_updated_at();

create policy "media_assets_anon_select"
  on public.media_assets for select to anon
  using (is_active = true and storage_bucket <> 'documents');

create policy "media_assets_auth_select"
  on public.media_assets for select to authenticated
  using ((is_active = true and storage_bucket <> 'documents') or (select private.is_admin()));

create policy "media_assets_admin_insert"
  on public.media_assets for insert to authenticated
  with check ((select private.is_admin()));

create policy "media_assets_admin_update"
  on public.media_assets for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "media_assets_admin_delete"
  on public.media_assets for delete to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- 3. Product Screenshots, Course Workbooks & Footer Links
-- ---------------------------------------------------------------------------

create table if not exists public.product_screenshots (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products(id) on delete cascade,
  media_asset_id bigint not null references public.media_assets(id) on delete restrict,
  caption text not null default '',
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_screenshots_order_unique unique (product_id, sort_order)
);

alter table public.product_screenshots enable row level security;
alter table public.product_screenshots force row level security;

create index if not exists product_screenshots_product_idx
  on public.product_screenshots (product_id, sort_order) where is_active = true;
create index if not exists product_screenshots_asset_idx
  on public.product_screenshots (media_asset_id);

create trigger set_product_screenshots_updated_at
  before update on public.product_screenshots
  for each row execute function private.set_updated_at();

create policy "product_screenshots_anon_select"
  on public.product_screenshots for select to anon using (is_active = true);
create policy "product_screenshots_auth_select"
  on public.product_screenshots for select to authenticated
  using (is_active = true or (select private.is_admin()));
create policy "product_screenshots_admin_insert"
  on public.product_screenshots for insert to authenticated with check ((select private.is_admin()));
create policy "product_screenshots_admin_update"
  on public.product_screenshots for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "product_screenshots_admin_delete"
  on public.product_screenshots for delete to authenticated using ((select private.is_admin()));

create table if not exists public.course_workbooks (
  id bigint generated always as identity primary key,
  lesson_id bigint not null unique references public.course_lessons(id) on delete cascade,
  slug text not null unique,
  title text not null,
  description text not null default '',
  media_asset_id bigint null references public.media_assets(id) on delete set null,
  availability_state text not null default 'coming_soon' check (
    availability_state in ('coming_soon', 'published')
  ),
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.course_workbooks enable row level security;
alter table public.course_workbooks force row level security;

create index if not exists course_workbooks_media_asset_idx
  on public.course_workbooks (media_asset_id) where media_asset_id is not null;

create trigger set_course_workbooks_updated_at
  before update on public.course_workbooks
  for each row execute function private.set_updated_at();

create policy "course_workbooks_anon_select"
  on public.course_workbooks for select to anon using (is_active = true);
create policy "course_workbooks_auth_select"
  on public.course_workbooks for select to authenticated
  using (is_active = true or (select private.is_admin()));
create policy "course_workbooks_admin_insert"
  on public.course_workbooks for insert to authenticated with check ((select private.is_admin()));
create policy "course_workbooks_admin_update"
  on public.course_workbooks for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "course_workbooks_admin_delete"
  on public.course_workbooks for delete to authenticated using ((select private.is_admin()));

create table if not exists public.footer_links (
  id bigint generated always as identity primary key,
  slug text not null unique,
  label text not null,
  href text not null,
  is_external boolean not null default false,
  sort_order smallint not null check (sort_order > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.footer_links enable row level security;
alter table public.footer_links force row level security;

create trigger set_footer_links_updated_at
  before update on public.footer_links
  for each row execute function private.set_updated_at();

create policy "footer_links_anon_select"
  on public.footer_links for select to anon using (is_active = true);
create policy "footer_links_auth_select"
  on public.footer_links for select to authenticated
  using (is_active = true or (select private.is_admin()));
create policy "footer_links_admin_insert"
  on public.footer_links for insert to authenticated with check ((select private.is_admin()));
create policy "footer_links_admin_update"
  on public.footer_links for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "footer_links_admin_delete"
  on public.footer_links for delete to authenticated using ((select private.is_admin()));

revoke all on
  public.media_assets,
  public.product_screenshots,
  public.course_workbooks,
  public.footer_links
from public, anon, authenticated;

grant select on
  public.media_assets,
  public.product_screenshots,
  public.course_workbooks,
  public.footer_links
to anon, authenticated;

grant insert, update, delete on
  public.media_assets,
  public.product_screenshots,
  public.course_workbooks,
  public.footer_links
to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Additive Asset FK, Theme, Draft/Publish & UI Copy Extensions on Existing CMS Tables
-- ---------------------------------------------------------------------------

alter table public.site_settings
  add column if not exists site_description text not null default 'Build From BASE — free learning in design, product thinking and building web and mobile apps.',
  add column if not exists theme_color text not null default '#0F0F10',
  add column if not exists theme_tokens jsonb not null default '{}'::jsonb,
  add column if not exists ui_copy jsonb not null default '{}'::jsonb,
  add column if not exists logo_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists favicon_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists hero_image_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

alter table public.products
  add column if not exists icon_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists cta_label text null,
  add column if not exists cta_href text null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

alter table public.founder_profile
  add column if not exists portrait_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

alter table public.course_lessons
  add column if not exists slug text null unique,
  add column if not exists thumbnail_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

alter table public.navigation_items
  add column if not exists visibility text not null default 'both' check (visibility in ('desktop', 'mobile', 'both')),
  add column if not exists icon_key text null,
  add column if not exists icon_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

alter table public.social_links
  add column if not exists icon_key text null,
  add column if not exists icon_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

alter table public.hero_trust_benefits
  add column if not exists icon_key text null,
  add column if not exists icon_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

alter table public.work_process_stages
  add column if not exists icon_key text null,
  add column if not exists icon_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

alter table public.founder_social_profiles
  add column if not exists icon_key text null,
  add column if not exists icon_asset_id bigint null references public.media_assets(id) on delete set null,
  add column if not exists publish_status text not null default 'published' check (publish_status in ('draft', 'published'));

create index if not exists site_settings_logo_asset_idx on public.site_settings (logo_asset_id) where logo_asset_id is not null;
create index if not exists site_settings_favicon_asset_idx on public.site_settings (favicon_asset_id) where favicon_asset_id is not null;
create index if not exists site_settings_hero_asset_idx on public.site_settings (hero_image_asset_id) where hero_image_asset_id is not null;
create index if not exists products_icon_asset_idx on public.products (icon_asset_id) where icon_asset_id is not null;
create index if not exists founder_profile_portrait_asset_idx on public.founder_profile (portrait_asset_id) where portrait_asset_id is not null;
create index if not exists course_lessons_thumb_asset_idx on public.course_lessons (thumbnail_asset_id) where thumbnail_asset_id is not null;
