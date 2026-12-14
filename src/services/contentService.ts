import { supabase } from '../lib/supabaseClient';
import type {
  AboutContentBundle,
  ConsultingContentBundle,
  CourseWorkbookInfo,
  CoursesContentBundle,
  CurriculumLesson,
  CurriculumTopic,
  FooterLink,
  FounderSocialKey,
  HomeContentBundle,
  MediaAssetRef,
  NavDestination,
  NavKey,
  ProcessStage,
  ProcessStageKey,
  ProductItem,
  ShellConfigBundle,
  SiteSettings,
  SocialLink,
  SocialPlatformKey,
  TrustBenefit,
  TrustBenefitKey,
  UiCopyMap,
} from '../types/cms';

interface RawMediaAsset {
  id: number;
  slug: string;
  storage_bucket: string;
  storage_path: string;
  public_url: string | null;
  alt_text: string;
  width: number | null;
  height: number | null;
  mime_type: string;
}

function mapMediaAsset(raw: RawMediaAsset | RawMediaAsset[] | null | undefined): MediaAssetRef | null {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    storageBucket: row.storage_bucket,
    storagePath: row.storage_path,
    publicUrl: row.public_url,
    altText: row.alt_text,
    width: row.width,
    height: row.height,
    mimeType: row.mime_type,
  };
}

const ASSET_SELECT =
  'id, slug, storage_bucket, storage_path, public_url, alt_text, width, height, mime_type';

export async function fetchShellConfig(): Promise<ShellConfigBundle> {
  const [settingsRes, navRes, socialsRes, footerRes, lockIconRes] = await Promise.all([
    supabase
      .from('site_settings')
      .select(
        `
        *,
        logo_asset:media_assets!site_settings_logo_asset_id_fkey(${ASSET_SELECT}),
        favicon_asset:media_assets!site_settings_favicon_asset_id_fkey(${ASSET_SELECT}),
        hero_image_asset:media_assets!site_settings_hero_image_asset_id_fkey(${ASSET_SELECT})
      `
      )
      .eq('id', 1)
      .eq('publish_status', 'published')
      .single(),
    supabase
      .from('navigation_items')
      .select(`placement, nav_key, label, route_path, sort_order, icon_key, icon_asset:media_assets(${ASSET_SELECT})`)
      .eq('publish_status', 'published')
      .order('sort_order', { ascending: true }),
    supabase
      .from('social_links')
      .select(`platform_key, label, aria_label, href, sort_order, icon_key, icon_asset:media_assets(${ASSET_SELECT})`)
      .eq('publish_status', 'published')
      .order('sort_order', { ascending: true }),
    supabase
      .from('footer_links')
      .select('id, slug, label, href, is_external, sort_order')
      .order('sort_order', { ascending: true }),
    supabase
      .from('media_assets')
      .select(ASSET_SELECT)
      .eq('slug', 'icon-ui-lock')
      .maybeSingle(),
  ]);

  const errors = [settingsRes.error, navRes.error, socialsRes.error, footerRes.error].filter(Boolean);
  if (errors.length > 0 || !settingsRes.data) {
    throw new Error(errors[0]?.message || 'Failed to load site configuration from Supabase.');
  }

  const row = settingsRes.data;
  const logoAsset = mapMediaAsset(row.logo_asset);
  const faviconAsset = mapMediaAsset(row.favicon_asset);
  const heroImageAsset = mapMediaAsset(row.hero_image_asset);

  const settings: SiteSettings = {
    brandName: row.brand_name,
    siteDescription: row.site_description,
    themeColor: row.theme_color,
    themeTokens: (row.theme_tokens ?? {}) as Record<string, string>,
    uiCopy: (row.ui_copy ?? {}) as UiCopyMap,
    logoUrl: row.logo_url,
    logoAlt: logoAsset?.altText || row.logo_alt,
    logoAsset,
    faviconAsset,
    heroHeadlineLine1: row.hero_headline_line_1,
    heroHeadlineLine2: row.hero_headline_line_2,
    heroHeadlineLine3Prefix: row.hero_headline_line_3_prefix,
    heroHighlightPill: row.hero_highlight_pill,
    heroImageUrl: row.hero_image_url,
    heroImageAlt: heroImageAsset?.altText || row.hero_image_alt,
    heroImageAsset,
    productsSectionTitle: row.products_section_title,
    workSectionTitle: row.work_section_title,
    connectHeading: row.connect_heading,
    connectIntro: row.connect_intro,
    connectEmailPrefix: row.connect_email_prefix,
    connectEmail: row.connect_email,
    footerCopyrightBrand: row.footer_copyright_brand,
    footerLocationText: row.footer_location_text,
    consultingPageTitle: row.consulting_page_title,
    consultingPageLead: row.consulting_page_lead,
    consultingStep1Title: row.consulting_step1_title,
    consultingDateLabel: row.consulting_date_label,
    consultingDateHelp: row.consulting_date_help,
    consultingSlotsHeading: row.consulting_slots_heading,
    consultingSlotsHint: row.consulting_slots_hint,
    consultingStep1Cta: row.consulting_step1_cta,
    consultingStep2Title: row.consulting_step2_title,
    consultingStep2Intro: row.consulting_step2_intro,
    consultingStep3Title: row.consulting_step3_title,
    consultingFeeLabel: row.consulting_fee_label,
    consultingPaymentMethodLabel: row.consulting_payment_method_label,
    consultingPaymentMethodValue: row.consulting_payment_method_value,
    consultingDemoBanner: row.consulting_demo_banner,
    consultingAgreeLabel: row.consulting_agree_label,
    consultingConfirmCtaPrefix: row.consulting_confirm_cta_prefix,
    consultingSummarySubtitle: row.consulting_summary_subtitle,
    consultingSummaryFeeNote: row.consulting_summary_fee_note,
    consultingSummaryDisclaimer: row.consulting_summary_disclaimer,
    bookingSuccessEyebrow: row.booking_success_eyebrow,
    bookingSuccessTitle: row.booking_success_title,
    bookingSuccessLead: row.booking_success_lead,
    coursesPageTitle: row.courses_page_title,
    coursesPageLead: row.courses_page_lead,
    coursesSectionTitle: row.courses_section_title,
    coursesWorkbooksLabel: row.courses_workbooks_label,
    coursesLockedStatusLabel: row.courses_locked_status_label,
  };

  const navRows = navRes.data ?? [];
  const desktopNav: NavDestination[] = navRows
    .filter((item) => item.placement === 'desktop')
    .map((item) => ({
      id: item.nav_key as NavKey,
      label: item.label,
      to: item.route_path,
      iconKey: item.icon_key ?? item.nav_key,
      iconAsset: mapMediaAsset(item.icon_asset),
    }));

  const mobileNav: NavDestination[] = navRows
    .filter((item) => item.placement === 'mobile_bottom')
    .map((item) => ({
      id: item.nav_key as NavKey,
      label: item.label,
      to: item.route_path,
      iconKey: item.icon_key ?? item.nav_key,
      iconAsset: mapMediaAsset(item.icon_asset),
    }));

  const socialLinks: SocialLink[] = (socialsRes.data ?? []).map((item) => ({
    id: item.platform_key as SocialPlatformKey,
    label: item.label,
    ariaLabel: item.aria_label,
    href: item.href,
    iconKey: item.icon_key ?? item.platform_key,
    iconAsset: mapMediaAsset(item.icon_asset),
  }));

  const footerLinks: FooterLink[] = (footerRes.data ?? []).map((item) => ({
    id: item.id,
    slug: item.slug,
    label: item.label,
    href: item.href,
    isExternal: Boolean(item.is_external),
  }));

  return {
    settings,
    desktopNav,
    mobileNav,
    socialLinks,
    footerLinks,
    lockIconAsset: mapMediaAsset(lockIconRes.data),
  };
}

export async function fetchHomeContent(): Promise<HomeContentBundle> {
  const [benefitsRes, productsRes, stagesRes] = await Promise.all([
    supabase
      .from('hero_trust_benefits')
      .select(`benefit_key, line_1, line_2, sort_order, icon_key, icon_asset:media_assets(${ASSET_SELECT})`)
      .eq('publish_status', 'published')
      .order('sort_order', { ascending: true }),
    supabase
      .from('products')
      .select(
        `slug, name, description, status_label, status_tone, image_url, image_alt, has_light_tile, sort_order, cta_label, cta_href, icon_asset:media_assets(${ASSET_SELECT})`
      )
      .eq('publish_status', 'published')
      .order('sort_order', { ascending: true }),
    supabase
      .from('work_process_stages')
      .select(`step_number, stage_key, title, description, icon_key, icon_asset:media_assets(${ASSET_SELECT})`)
      .eq('publish_status', 'published')
      .order('step_number', { ascending: true }),
  ]);

  const errors = [benefitsRes.error, productsRes.error, stagesRes.error].filter(Boolean);
  if (errors.length > 0) {
    throw new Error(errors[0]?.message || 'Failed to load homepage content.');
  }

  const heroTrustBenefits: TrustBenefit[] = (benefitsRes.data ?? []).map((row) => ({
    id: row.benefit_key as TrustBenefitKey,
    lines: [row.line_1, row.line_2],
    iconKey: row.icon_key ?? row.benefit_key,
    iconAsset: mapMediaAsset(row.icon_asset),
  }));

  const products: ProductItem[] = (productsRes.data ?? []).map((row) => {
    const iconAsset = mapMediaAsset(row.icon_asset);
    return {
      id: row.slug,
      name: row.name,
      description: row.description,
      status: row.status_label,
      statusTone:
        row.status_tone === 'amber' || row.status_tone === 'success' ? row.status_tone : 'brand',
      imageSrc: row.image_url,
      imageAlt: iconAsset?.altText || row.image_alt,
      imageWidth: iconAsset?.width ?? 112,
      imageHeight: iconAsset?.height ?? 112,
      hasLightTile: Boolean(row.has_light_tile),
      ctaLabel: row.cta_label ?? null,
      ctaHref: row.cta_href ?? null,
    };
  });

  const workStages: ProcessStage[] = (stagesRes.data ?? []).map((row) => ({
    step: row.step_number,
    id: row.stage_key as ProcessStageKey,
    title: row.title,
    description: row.description,
    iconKey: row.icon_key ?? row.stage_key,
    iconAsset: mapMediaAsset(row.icon_asset),
  }));

  return {
    heroTrustBenefits,
    products,
    workStages,
  };
}

export async function fetchConsultingContent(): Promise<ConsultingContentBundle> {
  const [topicsRes, stepsRes] = await Promise.all([
    supabase
      .from('consulting_topics')
      .select('label, sort_order')
      .order('sort_order', { ascending: true }),
    supabase
      .from('booking_steps')
      .select('step_number, label')
      .order('step_number', { ascending: true }),
  ]);

  const errors = [topicsRes.error, stepsRes.error].filter(Boolean);
  if (errors.length > 0) {
    throw new Error(errors[0]?.message || 'Failed to load consulting options.');
  }

  return {
    consultingTopics: (topicsRes.data ?? []).map((r) => r.label),
    bookingSteps: (stepsRes.data ?? []).map((r) => ({
      step: r.step_number as 1 | 2 | 3,
      label: r.label,
    })),
  };
}

export async function fetchCoursesContent(): Promise<CoursesContentBundle> {
  const [lessonsRes, topicsRes, workbooksRes] = await Promise.all([
    supabase
      .from('course_lessons')
      .select(
        `id, slug, lesson_number, title, description, is_locked, status_label, has_workbook, thumbnail_asset:media_assets(${ASSET_SELECT})`
      )
      .eq('publish_status', 'published')
      .order('lesson_number', { ascending: true }),
    supabase
      .from('course_topics')
      .select('id, lesson_id, topic_number, title, is_locked')
      .order('topic_number', { ascending: true }),
    supabase
      .from('course_workbooks')
      .select('id, lesson_id, slug, title, availability_state, sort_order')
      .order('sort_order', { ascending: true }),
  ]);

  const errors = [lessonsRes.error, topicsRes.error, workbooksRes.error].filter(Boolean);
  if (errors.length > 0) {
    throw new Error(errors[0]?.message || 'Failed to load course curriculum.');
  }

  const topicsByLesson = new Map<number, CurriculumTopic[]>();
  for (const t of topicsRes.data ?? []) {
    const list = topicsByLesson.get(t.lesson_id) ?? [];
    list.push({
      id: t.id,
      topicNumber: t.topic_number,
      title: t.title,
      isLocked: Boolean(t.is_locked),
    });
    topicsByLesson.set(t.lesson_id, list);
  }

  const workbookByLesson = new Map<number, CourseWorkbookInfo>();
  for (const w of workbooksRes.data ?? []) {
    workbookByLesson.set(w.lesson_id, {
      id: w.id,
      slug: w.slug,
      title: w.title,
      availabilityState: w.availability_state as 'coming_soon' | 'published',
    });
  }

  const curriculumLessons: CurriculumLesson[] = (lessonsRes.data ?? []).map((lesson) => ({
    id: lesson.id,
    slug: lesson.slug ?? null,
    lessonNumber: lesson.lesson_number,
    title: lesson.title,
    description: lesson.description,
    isLocked: Boolean(lesson.is_locked),
    statusLabel: lesson.status_label,
    hasWorkbook: Boolean(lesson.has_workbook),
    thumbnailAsset: mapMediaAsset(lesson.thumbnail_asset),
    workbook: workbookByLesson.get(lesson.id) ?? null,
    topics: topicsByLesson.get(lesson.id) ?? [],
  }));

  const totalTopicsCount = curriculumLessons.reduce((sum, item) => sum + item.topics.length, 0);
  const plannedWorkbooksCount = curriculumLessons.filter((item) => item.hasWorkbook).length;

  return {
    curriculumLessons,
    totalTopicsCount,
    plannedWorkbooksCount,
  };
}

export async function fetchAboutContent(): Promise<AboutContentBundle> {
  const [founderRes, bioRes, socialsRes] = await Promise.all([
    supabase
      .from('founder_profile')
      .select(`heading, statement, role_label, name, portrait_url, portrait_alt, portrait_asset:media_assets(${ASSET_SELECT})`)
      .eq('id', 1)
      .eq('publish_status', 'published')
      .single(),
    supabase
      .from('founder_bio_paragraphs')
      .select('body, sort_order')
      .order('sort_order', { ascending: true }),
    supabase
      .from('founder_social_profiles')
      .select(`platform_key, title, subtitle, href, aria_label, sort_order, icon_key, icon_asset:media_assets(${ASSET_SELECT})`)
      .eq('publish_status', 'published')
      .order('sort_order', { ascending: true }),
  ]);

  const errors = [founderRes.error, bioRes.error, socialsRes.error].filter(Boolean);
  if (errors.length > 0 || !founderRes.data) {
    throw new Error(errors[0]?.message || 'Failed to load founder profile.');
  }

  const portraitAsset = mapMediaAsset(founderRes.data.portrait_asset);

  return {
    founder: {
      heading: founderRes.data.heading,
      statement: founderRes.data.statement,
      roleLabel: founderRes.data.role_label,
      name: founderRes.data.name,
      portraitUrl: founderRes.data.portrait_url,
      portraitAlt: portraitAsset?.altText || founderRes.data.portrait_alt,
      portraitAsset,
      paragraphs: (bioRes.data ?? []).map((p) => p.body),
    },
    founderProfiles: (socialsRes.data ?? []).map((p) => ({
      id: p.platform_key as FounderSocialKey,
      title: p.title,
      subtitle: p.subtitle,
      href: p.href,
      ariaLabel: p.aria_label,
      iconKey: p.icon_key ?? p.platform_key,
      iconAsset: mapMediaAsset(p.icon_asset),
    })),
  };
}
