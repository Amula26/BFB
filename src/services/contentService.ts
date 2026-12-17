import { supabase } from '../lib/supabaseClient';
import type {
  AboutContentBundle,
  ConsultingContentBundle,
  CourseVideoItem,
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

export async function fetchCoursesContent(requestedSlug?: string): Promise<CoursesContentBundle> {
  // Query published courses if 0012 multi-course table is live; gracefully fallback pre-0012.
  let coursesList: CoursesContentBundle['courses'] = [];
  let coursesTableAvailable = true;

  const coursesRes = await supabase
    .from('courses')
    .select(
      `id, slug, title, description, sort_order, is_locked, thumbnail_asset:media_assets(${ASSET_SELECT})`
    )
    .eq('publish_status', 'published')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });

  if (coursesRes.error) {
    coursesTableAvailable = false;
  } else {
    coursesList = (coursesRes.data ?? []).map((row) => ({
      id: Number(row.id),
      slug: row.slug,
      title: row.title,
      description: row.description ?? '',
      thumbnailAsset: mapMediaAsset(row.thumbnail_asset),
      sortOrder: Number(row.sort_order ?? 1),
      isLocked: Boolean(row.is_locked),
    }));
  }

  let selectedCourse: CoursesContentBundle['selectedCourse'] = null;
  let requestedCourseUnavailable = false;

  if (coursesTableAvailable) {
    if (requestedSlug) {
      selectedCourse = coursesList.find((c) => c.slug === requestedSlug) ?? null;
      if (!selectedCourse) {
        requestedCourseUnavailable = true;
      }
    } else {
      selectedCourse = coursesList[0] ?? null;
    }

    if (requestedCourseUnavailable || !selectedCourse) {
      return {
        courses: coursesList,
        selectedCourse: null,
        requestedCourseUnavailable,
        curriculumLessons: [],
        totalTopicsCount: 0,
        plannedWorkbooksCount: 0,
        publishedVideosCount: 0,
      };
    }
  } else if (requestedSlug && requestedSlug !== 'build-from-base-foundations') {
    return {
      courses: [],
      selectedCourse: null,
      requestedCourseUnavailable: true,
      curriculumLessons: [],
      totalTopicsCount: 0,
      plannedWorkbooksCount: 0,
      publishedVideosCount: 0,
    };
  }

  let lessonsQuery = supabase
    .from('course_lessons')
    .select(
      `id, slug, lesson_number, title, description, is_locked, status_label, has_workbook, thumbnail_asset:media_assets(${ASSET_SELECT})`
    )
    .eq('publish_status', 'published')
    .eq('is_active', true)
    .order('lesson_number', { ascending: true });

  if (coursesTableAvailable && selectedCourse) {
    lessonsQuery = lessonsQuery.eq('course_id', selectedCourse.id);
  }

  const topicsSelect = coursesTableAvailable
    ? `id, lesson_id, topic_number, title, is_locked, content_markdown, media_asset:media_assets(${ASSET_SELECT})`
    : 'id, lesson_id, topic_number, title, is_locked';

  const [lessonsRes, topicsRes, workbooksRes, videosRes, statsRes] = await Promise.all([
    lessonsQuery,
    supabase
      .from('course_topics')
      .select(topicsSelect)
      .order('topic_number', { ascending: true }),
    supabase
      .from('course_workbooks')
      .select('id, lesson_id, slug, title, availability_state, sort_order')
      .order('sort_order', { ascending: true }),
    supabase
      .from('course_videos')
      .select(
        'id, lesson_id, topic_id, slug, title, description, video_provider, external_video_id, duration_seconds, sort_order, is_free_open'
      )
      .eq('is_published', true)
      .eq('is_free_open', true)
      .order('sort_order', { ascending: true }),
    coursesTableAvailable && selectedCourse
      ? supabase.rpc('get_public_course_lesson_stats', { p_course_id: selectedCourse.id })
      : Promise.resolve({ data: null, error: { message: 'pre-0012' } }),
  ]);

  const errors = [lessonsRes.error, topicsRes.error, workbooksRes.error, videosRes.error].filter(
    Boolean
  );
  if (errors.length > 0) {
    throw new Error(errors[0]?.message || 'Failed to load course curriculum.');
  }

  const statsMap = new Map<number, number>();
  if (!statsRes.error && Array.isArray(statsRes.data)) {
    for (const s of statsRes.data as Array<{ lesson_id: number; total_published_topics: number }>) {
      statsMap.set(Number(s.lesson_id), Number(s.total_published_topics ?? 0));
    }
  }

  const courseLocked = Boolean(selectedCourse?.isLocked);

  const topicsByLesson = new Map<number, CurriculumTopic[]>();
  for (const rawTopic of (topicsRes.data ?? []) as unknown as Array<Record<string, unknown>>) {
    const lessonId = Number(rawTopic.lesson_id);
    const isTopicLocked = Boolean(rawTopic.is_locked);
    if (courseLocked || isTopicLocked) {
      // Never expose locked topics on public UI even on pre-0012 RLS
      const prevCount = statsMap.get(lessonId);
      if (prevCount === undefined) {
        const list = topicsByLesson.get(lessonId) ?? [];
        list.push({
          id: Number(rawTopic.id),
          topicNumber: Number(rawTopic.topic_number),
          title: String(rawTopic.title ?? ''),
          isLocked: true,
        });
        topicsByLesson.set(lessonId, list);
      }
      continue;
    }

    const list = topicsByLesson.get(lessonId) ?? [];
    list.push({
      id: Number(rawTopic.id),
      topicNumber: Number(rawTopic.topic_number),
      title: String(rawTopic.title ?? ''),
      isLocked: false,
      contentMarkdown: typeof rawTopic.content_markdown === 'string' ? rawTopic.content_markdown : undefined,
      mediaAsset: mapMediaAsset(rawTopic.media_asset as RawMediaAsset | RawMediaAsset[] | null | undefined),
    });
    topicsByLesson.set(lessonId, list);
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

  const videosByLesson = new Map<number, CourseVideoItem[]>();
  const publishedVideosList = videosRes.data ?? [];
  for (const v of publishedVideosList) {
    const list = videosByLesson.get(v.lesson_id) ?? [];
    list.push({
      id: v.id,
      lessonId: v.lesson_id,
      topicId: v.topic_id ?? null,
      slug: v.slug,
      title: v.title,
      description: v.description,
      videoProvider: v.video_provider as CourseVideoItem['videoProvider'],
      externalVideoId: v.external_video_id,
      durationSeconds: v.duration_seconds ?? 0,
      sortOrder: v.sort_order,
      isFreeOpen: Boolean(v.is_free_open),
    });
    videosByLesson.set(v.lesson_id, list);
  }

  const curriculumLessons: CurriculumLesson[] = (lessonsRes.data ?? []).map((lesson) => {
    const lessonLocked = courseLocked || Boolean(lesson.is_locked);
    const rawTopics = topicsByLesson.get(lesson.id) ?? [];
    const unlockedTopics = lessonLocked ? [] : rawTopics.filter((t) => !t.isLocked);
    const topicCount = statsMap.get(lesson.id) ?? rawTopics.length;

    return {
      id: lesson.id,
      courseId: selectedCourse?.id ?? 1,
      slug: lesson.slug ?? null,
      lessonNumber: lesson.lesson_number,
      title: lesson.title,
      description: lesson.description,
      isLocked: lessonLocked,
      statusLabel: lessonLocked ? lesson.status_label || 'Locked' : lesson.status_label || 'Open',
      hasWorkbook: Boolean(lesson.has_workbook),
      topicCount,
      thumbnailAsset: mapMediaAsset(lesson.thumbnail_asset),
      workbook: lessonLocked ? null : (workbookByLesson.get(lesson.id) ?? null),
      topics: unlockedTopics,
      videos: lessonLocked ? [] : (videosByLesson.get(lesson.id) ?? []),
    };
  });

  const totalTopicsCount = curriculumLessons.reduce((sum, item) => sum + item.topicCount, 0);
  const plannedWorkbooksCount = curriculumLessons.filter((item) => item.hasWorkbook).length;

  return {
    courses: coursesList,
    selectedCourse,
    requestedCourseUnavailable: false,
    curriculumLessons,
    totalTopicsCount,
    plannedWorkbooksCount,
    publishedVideosCount: curriculumLessons.reduce((sum, item) => sum + item.videos.length, 0),
  };
}

export async function fetchPublicLessonDetail(lessonId: number): Promise<string> {
  const { data, error } = await supabase.rpc('get_public_course_lesson_detail', {
    p_lesson_id: lessonId,
  });

  if (error || !Array.isArray(data) || data.length === 0) {
    return '';
  }
  const row = data[0] as { content_markdown?: string };
  return typeof row.content_markdown === 'string' ? row.content_markdown : '';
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
