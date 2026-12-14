-- Build From BASE — Migration 0007: Covering FK Indexes, Media Assets Seed,
-- Content Foreign Keys, Theme Tokens, Remaining UI Copy & 17 Workbook Records

-- ---------------------------------------------------------------------------
-- 1. Covering Indexes for Foreign Keys Introduced in 0006
-- ---------------------------------------------------------------------------

create index if not exists navigation_items_icon_asset_idx
  on public.navigation_items (icon_asset_id) where icon_asset_id is not null;
create index if not exists social_links_icon_asset_idx
  on public.social_links (icon_asset_id) where icon_asset_id is not null;
create index if not exists hero_trust_benefits_icon_asset_idx
  on public.hero_trust_benefits (icon_asset_id) where icon_asset_id is not null;
create index if not exists work_process_stages_icon_asset_idx
  on public.work_process_stages (icon_asset_id) where icon_asset_id is not null;
create index if not exists founder_social_profiles_icon_asset_idx
  on public.founder_social_profiles (icon_asset_id) where icon_asset_id is not null;

-- ---------------------------------------------------------------------------
-- 2. Seed All 25 Unique Verified Assets into public.media_assets
-- ---------------------------------------------------------------------------

insert into public.media_assets (
  slug,
  asset_name,
  storage_bucket,
  storage_path,
  public_url,
  file_type,
  mime_type,
  file_size,
  width,
  height,
  alt_text,
  description,
  category,
  is_active
)
values
  (
    'bfb-logo',
    'Build From BASE Logo',
    'brand-assets',
    'logos/bfb-logo.png',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/brand-assets/logos/bfb-logo.png',
    'image',
    'image/png',
    33642,
    312,
    156,
    'Build From BASE',
    'Primary Build From BASE header wordmark logo',
    'brand',
    true
  ),
  (
    'hero-phone',
    'Hero Smartphone Showcase',
    'interface-assets',
    'hero/hero-phone.png',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/hero/hero-phone.png',
    'image',
    'image/png',
    441147,
    480,
    611,
    'Build From BASE displayed on a smartphone',
    'Homepage hero smartphone showcase illustration',
    'interface',
    true
  ),
  (
    'product-build-from-base',
    'Build From BASE App Icon',
    'product-assets',
    'build-from-base/app-icon.png',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/product-assets/build-from-base/app-icon.png',
    'image',
    'image/png',
    43001,
    336,
    336,
    'Build From BASE square app icon',
    'Build From BASE product icon and shared square app favicon',
    'product',
    true
  ),
  (
    'product-camera-app',
    'Camera App Icon',
    'product-assets',
    'camera-app/app-icon.png',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/product-assets/camera-app/app-icon.png',
    'image',
    'image/png',
    93138,
    336,
    336,
    'Camera App icon',
    'Camera App upcoming product icon',
    'product',
    true
  ),
  (
    'product-vethalam',
    'Vethalam App Icon',
    'product-assets',
    'vethalam/app-icon.webp',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/product-assets/vethalam/app-icon.webp',
    'image',
    'image/webp',
    8026,
    256,
    256,
    'Vethalam app icon',
    'Vethalam upcoming gamified challenge product icon',
    'product',
    true
  ),
  (
    'founder-raji-portrait',
    'Raji Amula Portrait',
    'founder-assets',
    'portraits/founder-raji.png',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/founder-assets/portraits/founder-raji.png',
    'image',
    'image/png',
    150564,
    390,
    390,
    'Portrait of Raji Amula, founder of Build From BASE',
    'Circular founder portrait for About Me page',
    'founder',
    true
  ),
  (
    'icon-social-youtube',
    'YouTube Social Icon',
    'brand-assets',
    'social-icons/youtube.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/brand-assets/social-icons/youtube.svg',
    'icon',
    'image/svg+xml',
    350,
    24,
    24,
    'YouTube icon',
    'Header YouTube link emblem',
    'brand',
    true
  ),
  (
    'icon-social-instagram',
    'Instagram Social Icon',
    'brand-assets',
    'social-icons/instagram.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/brand-assets/social-icons/instagram.svg',
    'icon',
    'image/svg+xml',
    576,
    24,
    24,
    'Instagram icon',
    'Header Instagram gradient link emblem',
    'brand',
    true
  ),
  (
    'icon-founder-portfolio',
    'Portfolio Globe Icon',
    'interface-assets',
    'social-icons/portfolio.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/social-icons/portfolio.svg',
    'icon',
    'image/svg+xml',
    262,
    24,
    24,
    'Portfolio icon',
    'Founder portfolio card icon',
    'interface',
    true
  ),
  (
    'icon-founder-linkedin',
    'LinkedIn Icon',
    'interface-assets',
    'social-icons/linkedin.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/social-icons/linkedin.svg',
    'icon',
    'image/svg+xml',
    286,
    24,
    24,
    'LinkedIn icon',
    'Founder LinkedIn card icon',
    'interface',
    true
  ),
  (
    'icon-founder-instagram',
    'Founder Instagram Outline Icon',
    'interface-assets',
    'social-icons/instagram-outline.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/social-icons/instagram-outline.svg',
    'icon',
    'image/svg+xml',
    285,
    24,
    24,
    'Instagram outline icon',
    'Founder Instagram card icon',
    'interface',
    true
  ),
  (
    'icon-trust-free',
    'Free Learning Book Icon',
    'interface-assets',
    'trust-icons/free.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/trust-icons/free.svg',
    'icon',
    'image/svg+xml',
    251,
    48,
    48,
    'Free learning book icon',
    'Hero trust benefit icon for Free learning',
    'interface',
    true
  ),
  (
    'icon-trust-no-login',
    'No Login Person Icon',
    'interface-assets',
    'trust-icons/no-login.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/trust-icons/no-login.svg',
    'icon',
    'image/svg+xml',
    237,
    48,
    48,
    'No login required icon',
    'Hero trust benefit icon for No login required',
    'interface',
    true
  ),
  (
    'icon-trust-track-progress',
    'Progress Tracking Icon',
    'interface-assets',
    'trust-icons/track-progress.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/trust-icons/track-progress.svg',
    'icon',
    'image/svg+xml',
    244,
    48,
    48,
    'Track progress icon',
    'Hero trust benefit icon for optional progress login',
    'interface',
    true
  ),
  (
    'icon-process-discover',
    '6D Discover Icon',
    'interface-assets',
    'process-icons/discover.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/process-icons/discover.svg',
    'icon',
    'image/svg+xml',
    218,
    48,
    48,
    'Discover stage icon',
    '6D framework stage 1 Discover icon',
    'interface',
    true
  ),
  (
    'icon-process-define',
    '6D Define Icon',
    'interface-assets',
    'process-icons/define.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/process-icons/define.svg',
    'icon',
    'image/svg+xml',
    292,
    48,
    48,
    'Define stage icon',
    '6D framework stage 2 Define icon',
    'interface',
    true
  ),
  (
    'icon-process-design',
    '6D Design Icon',
    'interface-assets',
    'process-icons/design.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/process-icons/design.svg',
    'icon',
    'image/svg+xml',
    231,
    48,
    48,
    'Design stage icon',
    '6D framework stage 3 Design icon',
    'interface',
    true
  ),
  (
    'icon-process-demo',
    '6D Demo Icon',
    'interface-assets',
    'process-icons/demo.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/process-icons/demo.svg',
    'icon',
    'image/svg+xml',
    232,
    48,
    48,
    'Demo stage icon',
    '6D framework stage 4 Demo icon',
    'interface',
    true
  ),
  (
    'icon-process-development',
    '6D Development Icon',
    'interface-assets',
    'process-icons/development.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/process-icons/development.svg',
    'icon',
    'image/svg+xml',
    221,
    48,
    48,
    'Development stage icon',
    '6D framework stage 5 Development icon',
    'interface',
    true
  ),
  (
    'icon-process-delivery',
    '6D Delivery Icon',
    'interface-assets',
    'process-icons/delivery.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/process-icons/delivery.svg',
    'icon',
    'image/svg+xml',
    302,
    48,
    48,
    'Delivery stage icon',
    '6D framework stage 6 Delivery icon',
    'interface',
    true
  ),
  (
    'icon-nav-home',
    'Bottom Nav Our Products Icon',
    'interface-assets',
    'nav-icons/home.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/nav-icons/home.svg',
    'icon',
    'image/svg+xml',
    367,
    24,
    24,
    'Our Products navigation icon',
    'Mobile bottom navigation grid icon',
    'interface',
    true
  ),
  (
    'icon-nav-consulting',
    'Bottom Nav Consulting Icon',
    'interface-assets',
    'nav-icons/consulting.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/nav-icons/consulting.svg',
    'icon',
    'image/svg+xml',
    239,
    24,
    24,
    'Consulting navigation icon',
    'Mobile bottom navigation monitor icon',
    'interface',
    true
  ),
  (
    'icon-nav-courses',
    'Bottom Nav Free Course Icon',
    'interface-assets',
    'nav-icons/courses.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/nav-icons/courses.svg',
    'icon',
    'image/svg+xml',
    289,
    24,
    24,
    'Free Course navigation icon',
    'Mobile bottom navigation book icon',
    'interface',
    true
  ),
  (
    'icon-nav-about',
    'Bottom Nav About Me Icon',
    'interface-assets',
    'nav-icons/about.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/nav-icons/about.svg',
    'icon',
    'image/svg+xml',
    257,
    24,
    24,
    'About Me navigation icon',
    'Mobile bottom navigation person icon',
    'interface',
    true
  ),
  (
    'icon-ui-lock',
    'Lesson Locked Icon',
    'interface-assets',
    'ui-icons/lock.svg',
    'https://qoizqgeidjzdnoqxmrvk.supabase.co/storage/v1/object/public/interface-assets/ui-icons/lock.svg',
    'icon',
    'image/svg+xml',
    255,
    24,
    24,
    'Locked lesson padlock icon',
    'Coming soon locked course badge icon',
    'interface',
    true
  )
on conflict (slug) do update set
  asset_name = excluded.asset_name,
  storage_bucket = excluded.storage_bucket,
  storage_path = excluded.storage_path,
  public_url = excluded.public_url,
  file_type = excluded.file_type,
  mime_type = excluded.mime_type,
  file_size = excluded.file_size,
  width = excluded.width,
  height = excluded.height,
  alt_text = excluded.alt_text,
  description = excluded.description,
  category = excluded.category,
  is_active = excluded.is_active;

-- ---------------------------------------------------------------------------
-- 3. Wire Media Asset Foreign Keys, Theme Tokens & Complete UI Copy
-- ---------------------------------------------------------------------------

update public.site_settings
set
  logo_asset_id = (select id from public.media_assets where slug = 'bfb-logo'),
  favicon_asset_id = (select id from public.media_assets where slug = 'product-build-from-base'),
  hero_image_asset_id = (select id from public.media_assets where slug = 'hero-phone'),
  site_description = 'Build From BASE — free learning in design, product thinking and building web and mobile apps.',
  theme_color = '#0F0F10',
  theme_tokens = jsonb_build_object(
    '--color-bg', '#0F0F10',
    '--color-surface', '#212121',
    '--color-surface-2', '#262626',
    '--color-panel', '#171719',
    '--color-text', '#F1F1F1',
    '--color-text-secondary', '#bcbabe',
    '--color-muted', '#AAAAAA',
    '--color-line', '#303030',
    '--color-brand', '#E6122A',
    '--color-brand-hover', '#C90F25',
    '--color-highlight', '#E6122A'
  ),
  ui_copy = jsonb_build_object(
    'skipToContent', 'Skip to content',
    'loadingApp', 'Loading Build From BASE…',
    'errorHeading', 'Unable to load content',
    'errorRetry', 'Try again',
    'fieldOptionalTag', '(optional)',
    'bookingNameLabel', 'Full name',
    'bookingNamePlaceholder', 'Your name',
    'bookingEmailLabel', 'Email address',
    'bookingEmailPlaceholder', 'you@example.com',
    'bookingTopicLabel', 'What would you like to discuss?',
    'bookingTopicPlaceholder', 'Select a topic',
    'bookingChallengeLabel', 'Briefly describe your current challenge',
    'bookingChallengePlaceholder', 'What are you working on?',
    'bookingGoalLabel', 'What would you like to achieve in this session?',
    'bookingGoalPlaceholder', 'What would make this conversation useful?',
    'bookingReferenceLabel', 'Reference link',
    'bookingReferencePlaceholder', 'https://',
    'bookingBackBtn', '← Back',
    'bookingToPaymentBtn', 'Continue to payment →',
    'bookingConfirmingBtn', 'Confirming booking…',
    'bookingAgreeRequiredError', 'Please confirm that you have reviewed your booking details.',
    'bookingAvailabilityErrorFallback', 'Unable to load live consultation availability.',
    'bookingRetryAvailabilityBtn', 'Retry loading availability',
    'slotCheckingHint', 'Checking live availability…',
    'slotClosedHint', 'Closed on this date',
    'slotSelectedLabel', 'Selected',
    'slotBookedLabel', 'Booked',
    'slotUnavailableLabel', 'Unavailable',
    'slotPopularLabel', 'Popular',
    'summaryDateLabel', 'Date',
    'summaryTimeLabel', 'Time',
    'summaryFormatLabel', 'Format',
    'summaryFeeLabel', 'Fee',
    'summaryTimeEmpty', 'Not selected',
    'successRefLabel', 'Booking reference',
    'successNameLabel', 'Name',
    'successEmailLabel', 'Email',
    'successDateLabel', 'Date',
    'successTimeLabel', 'Time',
    'successTopicLabel', 'Topic',
    'successPaymentLabel', 'Payment',
    'successHomeBtn', 'Back to homepage',
    'successBookAnotherBtn', 'Book another session',
    'courseOverviewAria', 'Course overview',
    'courseLessonsUnit', 'lessons',
    'courseTopicsUnit', 'documented topics'
  ),
  publish_status = 'published'
where id = 1;

update public.products
set
  icon_asset_id = (
    select id from public.media_assets
    where slug = case products.slug
      when 'build-from-base' then 'product-build-from-base'
      when 'camera-app' then 'product-camera-app'
      when 'vethalam' then 'product-vethalam'
    end
  ),
  publish_status = 'published';

update public.founder_profile
set
  portrait_asset_id = (select id from public.media_assets where slug = 'founder-raji-portrait'),
  publish_status = 'published'
where id = 1;

update public.navigation_items
set
  visibility = case placement when 'desktop' then 'desktop' else 'mobile' end,
  icon_key = nav_key,
  icon_asset_id = (
    select id from public.media_assets
    where slug = 'icon-nav-' || navigation_items.nav_key
  ),
  publish_status = 'published';

update public.social_links
set
  icon_key = platform_key,
  icon_asset_id = (
    select id from public.media_assets
    where slug = 'icon-social-' || social_links.platform_key
  ),
  publish_status = 'published';

update public.hero_trust_benefits
set
  icon_key = benefit_key,
  icon_asset_id = (
    select id from public.media_assets
    where slug = 'icon-trust-' || hero_trust_benefits.benefit_key
  ),
  publish_status = 'published';

update public.work_process_stages
set
  icon_key = stage_key,
  icon_asset_id = (
    select id from public.media_assets
    where slug = 'icon-process-' || work_process_stages.stage_key
  ),
  publish_status = 'published';

update public.founder_social_profiles
set
  icon_key = platform_key,
  icon_asset_id = (
    select id from public.media_assets
    where slug = 'icon-founder-' || founder_social_profiles.platform_key
  ),
  publish_status = 'published';

update public.course_lessons
set
  slug = 'lesson-' || lpad(lesson_number::text, 2, '0'),
  publish_status = 'published'
where slug is null;

-- Seed 17 Planned Course Workbooks (ready to attach private PDF media_assets when authored)
insert into public.course_workbooks (
  lesson_id,
  slug,
  title,
  description,
  media_asset_id,
  availability_state,
  sort_order,
  is_active
)
select
  l.id,
  'workbook-lesson-' || lpad(l.lesson_number::text, 2, '0'),
  'Lesson ' || lpad(l.lesson_number::text, 2, '0') || ' Workbook: ' || l.title,
  'Practical exercises and templates for Lesson ' || lpad(l.lesson_number::text, 2, '0') || '.',
  null,
  'coming_soon',
  l.lesson_number,
  l.has_workbook
from public.course_lessons l
where l.has_workbook = true
on conflict (lesson_id) do update set
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;
