-- Build From BASE — Seed Approved Site Content, Navigation, Products, Work Stages & About Me

insert into public.site_settings (
  id,
  brand_name,
  logo_url,
  logo_alt,
  hero_headline_line_1,
  hero_headline_line_2,
  hero_headline_line_3_prefix,
  hero_highlight_pill,
  hero_image_url,
  hero_image_alt,
  products_section_title,
  work_section_title,
  connect_heading,
  connect_intro,
  connect_email_prefix,
  connect_email,
  footer_copyright_brand,
  footer_location_text,
  consulting_page_title,
  consulting_page_lead,
  consulting_step1_title,
  consulting_date_label,
  consulting_date_help,
  consulting_slots_heading,
  consulting_slots_hint,
  consulting_step1_cta,
  consulting_step2_title,
  consulting_step2_intro,
  consulting_step3_title,
  consulting_fee_label,
  consulting_payment_method_label,
  consulting_payment_method_value,
  consulting_demo_banner,
  consulting_agree_label,
  consulting_confirm_cta_prefix,
  consulting_summary_subtitle,
  consulting_summary_fee_note,
  consulting_summary_disclaimer,
  booking_success_eyebrow,
  booking_success_title,
  booking_success_lead,
  courses_page_title,
  courses_page_lead,
  courses_section_title,
  courses_workbooks_label,
  courses_locked_status_label,
  is_active
)
values (
  1,
  'Build From BASE',
  '/assets/bfb-logo.png',
  'Build From BASE',
  'I build apps.',
  'I teach you to build',
  'them —',
  'For free.',
  '/assets/hero-phone.png',
  'Build From BASE displayed on a smartphone',
  'Upcoming Apps',
  'How I Work - The 6D framework',
  'Connect Me',
  'Have a question, an idea, or want to work together? I''d love to hear from you.',
  'Email me at',
  'founder@buildfrombase.com',
  'Build From BASE',
  'Made with ❤️ in Tirunelveli, Tamilnadu.',
  'Book a consultation.',
  'Choose an available time, share your preparation notes and complete the booking in one simple flow.',
  'Select an available date',
  'Preferred date',
  'Live availability in IST (Asia/Kolkata). Past or blocked slots cannot be reserved.',
  'Available time slots',
  'Choose a date first',
  'Continue to details →',
  'Your details',
  'Tell us who is booking and what you would like to discuss.',
  'Review and payment',
  'Consultation fee',
  'Payment method',
  'Demo checkout',
  'Demo payment only. Clicking “Complete demo booking” reserves this slot in PostgreSQL and records a simulated payment confirmation. No real money is collected.',
  'I have reviewed my booking details and understand this uses demo payment verification.',
  'Complete demo booking',
  'Bring one question, idea or challenge you''d like to make progress on.',
  '(demo price)',
  'Availability and reservations are backed by Supabase PostgreSQL; payment is simulated in demo mode and no real charge is created.',
  'Booking confirmed · Demo',
  'Your booking is confirmed.',
  'Your consultation booking has been saved in Supabase with a simulated confirmation. No real payment was collected.',
  'Understand the foundations of building web and mobile apps.',
  'A structured learning path across people, design, business, product, technology and AI-assisted development. Browse the full curriculum and see what is coming next.',
  'Course curriculum',
  '17 practical workbooks',
  'Coming soon',
  true
)
on conflict (id) do update set
  brand_name = excluded.brand_name,
  logo_url = excluded.logo_url,
  logo_alt = excluded.logo_alt,
  hero_headline_line_1 = excluded.hero_headline_line_1,
  hero_headline_line_2 = excluded.hero_headline_line_2,
  hero_headline_line_3_prefix = excluded.hero_headline_line_3_prefix,
  hero_highlight_pill = excluded.hero_highlight_pill,
  hero_image_url = excluded.hero_image_url,
  hero_image_alt = excluded.hero_image_alt,
  products_section_title = excluded.products_section_title,
  work_section_title = excluded.work_section_title,
  connect_heading = excluded.connect_heading,
  connect_intro = excluded.connect_intro,
  connect_email_prefix = excluded.connect_email_prefix,
  connect_email = excluded.connect_email,
  footer_copyright_brand = excluded.footer_copyright_brand,
  footer_location_text = excluded.footer_location_text,
  consulting_page_title = excluded.consulting_page_title,
  consulting_page_lead = excluded.consulting_page_lead,
  consulting_step1_title = excluded.consulting_step1_title,
  consulting_date_label = excluded.consulting_date_label,
  consulting_date_help = excluded.consulting_date_help,
  consulting_slots_heading = excluded.consulting_slots_heading,
  consulting_slots_hint = excluded.consulting_slots_hint,
  consulting_step1_cta = excluded.consulting_step1_cta,
  consulting_step2_title = excluded.consulting_step2_title,
  consulting_step2_intro = excluded.consulting_step2_intro,
  consulting_step3_title = excluded.consulting_step3_title,
  consulting_fee_label = excluded.consulting_fee_label,
  consulting_payment_method_label = excluded.consulting_payment_method_label,
  consulting_payment_method_value = excluded.consulting_payment_method_value,
  consulting_demo_banner = excluded.consulting_demo_banner,
  consulting_agree_label = excluded.consulting_agree_label,
  consulting_confirm_cta_prefix = excluded.consulting_confirm_cta_prefix,
  consulting_summary_subtitle = excluded.consulting_summary_subtitle,
  consulting_summary_fee_note = excluded.consulting_summary_fee_note,
  consulting_summary_disclaimer = excluded.consulting_summary_disclaimer,
  booking_success_eyebrow = excluded.booking_success_eyebrow,
  booking_success_title = excluded.booking_success_title,
  booking_success_lead = excluded.booking_success_lead,
  courses_page_title = excluded.courses_page_title,
  courses_page_lead = excluded.courses_page_lead,
  courses_section_title = excluded.courses_section_title,
  courses_workbooks_label = excluded.courses_workbooks_label,
  courses_locked_status_label = excluded.courses_locked_status_label,
  is_active = excluded.is_active;

insert into public.navigation_items (placement, nav_key, label, route_path, sort_order, is_active)
values
  ('desktop', 'home', 'Our Products', '/', 1, true),
  ('desktop', 'consulting', 'Consulting', '/consulting', 2, true),
  ('desktop', 'courses', 'Free Course', '/courses', 3, true),
  ('desktop', 'about', 'About Me', '/about', 4, true),
  ('mobile_bottom', 'home', 'Our Products', '/', 1, true),
  ('mobile_bottom', 'consulting', 'Consulting', '/consulting', 2, true),
  ('mobile_bottom', 'courses', 'Free Course', '/courses', 3, true),
  ('mobile_bottom', 'about', 'About Me', '/about', 4, true)
on conflict (placement, nav_key) do update set
  label = excluded.label,
  route_path = excluded.route_path,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.social_links (platform_key, label, aria_label, href, sort_order, is_active)
values
  ('youtube', 'YouTube', 'Build From BASE on YouTube', 'https://www.youtube.com/channel/UCXlSJnuCtvwEnmYyy7OXfKg', 1, true),
  ('instagram', 'Instagram', 'Build From BASE on Instagram', 'https://www.instagram.com/buildfrombase', 2, true)
on conflict (platform_key) do update set
  label = excluded.label,
  aria_label = excluded.aria_label,
  href = excluded.href,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.hero_trust_benefits (benefit_key, line_1, line_2, sort_order, is_active)
values
  ('free', 'Free', 'learning', 1, true),
  ('no-login', 'No login', 'required', 2, true),
  ('track-progress', 'Login only if you', 'want to track progress', 3, true)
on conflict (benefit_key) do update set
  line_1 = excluded.line_1,
  line_2 = excluded.line_2,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.products (
  slug,
  name,
  description,
  status_label,
  status_tone,
  image_url,
  image_alt,
  has_light_tile,
  sort_order,
  is_active
)
values
  (
    'build-from-base',
    'Build From BASE',
    'A free learning platform for web and mobile design and creative digital skills.',
    'In development',
    'brand',
    '/assets/product-bfb.png',
    'Build From BASE square app icon',
    true,
    1,
    true
  ),
  (
    'camera-app',
    'Camera App',
    'A simple, creative camera app for taking photos for everyday storytellers.',
    'In development',
    'brand',
    '/assets/product-camera.png',
    'Camera App icon',
    false,
    2,
    true
  ),
  (
    'vethalam',
    'Vethalam',
    'A gamified challenge experience to step out of your comfort zone.',
    'In development',
    'brand',
    '/assets/product-vethalam.webp',
    'Vethalam app icon',
    false,
    3,
    true
  )
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  status_label = excluded.status_label,
  status_tone = excluded.status_tone,
  image_url = excluded.image_url,
  image_alt = excluded.image_alt,
  has_light_tile = excluded.has_light_tile,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.work_process_stages (step_number, stage_key, title, description, is_active)
values
  (1, 'discover', 'Discover', 'Find the real problem', true),
  (2, 'define', 'Define', 'Turn research insight into direction', true),
  (3, 'design', 'Design', 'Build the experience', true),
  (4, 'demo', 'Demo', 'Prototype, test, gather feedback and iterate', true),
  (5, 'development', 'Development', 'Build and implement the approved experience', true),
  (6, 'delivery', 'Delivery', 'Make it ready for real-world use', true)
on conflict (step_number) do update set
  stage_key = excluded.stage_key,
  title = excluded.title,
  description = excluded.description,
  is_active = excluded.is_active;

insert into public.consulting_topics (label, sort_order, is_active)
values
  ('App or website idea', 1, true),
  ('Business and product strategy', 2, true),
  ('UX/UI design feedback', 3, true),
  ('Visual design', 4, true),
  ('AI-assisted product development', 5, true),
  ('Other', 6, true)
on conflict (label) do update set
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.booking_steps (step_number, label, is_active)
values
  (1, 'Choose time', true),
  (2, 'Details', true),
  (3, 'Payment', true)
on conflict (step_number) do update set
  label = excluded.label,
  is_active = excluded.is_active;

insert into public.founder_profile (
  id,
  heading,
  statement,
  role_label,
  name,
  portrait_url,
  portrait_alt,
  is_active
)
values (
  1,
  'About me',
  'I believe more people can make meaningful things when knowledge is shared clearly and openly.',
  'FOUNDER',
  'Raji Amula',
  '/assets/founder-raji.png',
  'Portrait of Raji Amula, founder of Build From BASE',
  true
)
on conflict (id) do update set
  heading = excluded.heading,
  statement = excluded.statement,
  role_label = excluded.role_label,
  name = excluded.name,
  portrait_url = excluded.portrait_url,
  portrait_alt = excluded.portrait_alt,
  is_active = excluded.is_active;

insert into public.founder_bio_paragraphs (sort_order, body, is_active)
values
  (1, 'I’m a UX educator, facilitator, and independent creator interested in design, technology, and learning. I enjoy teaching people, simplifying complex concepts, and helping them understand design through practical experiences.', true),
  (2, 'Alongside teaching, I’m exploring my own ideas and building digital products and apps. I also enjoy experimenting with small business ideas, travelling, and discovering new experiences.', true),
  (3, 'I like learning by doing, trying things out, and turning ideas into something real.', true)
on conflict (sort_order) do update set
  body = excluded.body,
  is_active = excluded.is_active;

insert into public.founder_social_profiles (platform_key, title, subtitle, href, aria_label, sort_order, is_active)
values
  ('portfolio', 'Portfolio', 'Explore my work', 'https://rajiamula.in/', 'View Raji Amula''s portfolio', 1, true),
  ('linkedin', 'LinkedIn', 'Connect professionally', 'https://linkedin.com/in/rajiamula', 'View Raji Amula on LinkedIn', 2, true),
  ('instagram', 'Instagram', 'Follow my updates', 'https://www.instagram.com/rajiamula/', 'View Raji Amula on Instagram', 3, true)
on conflict (platform_key) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  aria_label = excluded.aria_label,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;
