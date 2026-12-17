export type NavKey = 'home' | 'consulting' | 'courses' | 'about' | 'login';
export type SocialPlatformKey = 'youtube' | 'instagram';
export type TrustBenefitKey = 'free' | 'no-login' | 'track-progress';
export type ProcessStageKey =
  | 'discover'
  | 'define'
  | 'design'
  | 'demo'
  | 'development'
  | 'delivery';
export type FounderSocialKey = 'portfolio' | 'linkedin' | 'instagram';

export interface MediaAssetRef {
  id: number;
  slug: string;
  storageBucket: string;
  storagePath: string;
  publicUrl: string | null;
  altText: string;
  width: number | null;
  height: number | null;
  mimeType: string;
}

export interface UiCopyMap {
  mediaBaseMode?: 'local_backup' | 'supabase_storage';
  skipToContent: string;
  loadingApp: string;
  errorHeading: string;
  errorRetry: string;
  fieldOptionalTag: string;
  bookingNameLabel: string;
  bookingNamePlaceholder: string;
  bookingEmailLabel: string;
  bookingEmailPlaceholder: string;
  bookingTopicLabel: string;
  bookingTopicPlaceholder: string;
  bookingChallengeLabel: string;
  bookingChallengePlaceholder: string;
  bookingGoalLabel: string;
  bookingGoalPlaceholder: string;
  bookingReferenceLabel: string;
  bookingReferencePlaceholder: string;
  bookingBackBtn: string;
  bookingToPaymentBtn: string;
  bookingConfirmingBtn: string;
  bookingAgreeRequiredError: string;
  bookingAvailabilityErrorFallback: string;
  bookingRetryAvailabilityBtn: string;
  slotCheckingHint: string;
  slotClosedHint: string;
  slotSelectedLabel: string;
  slotBookedLabel: string;
  slotUnavailableLabel: string;
  slotPopularLabel: string;
  summaryDateLabel: string;
  summaryTimeLabel: string;
  summaryFormatLabel: string;
  summaryFeeLabel: string;
  summaryTimeEmpty: string;
  successRefLabel: string;
  successNameLabel: string;
  successEmailLabel: string;
  successDateLabel: string;
  successTimeLabel: string;
  successTopicLabel: string;
  successPaymentLabel: string;
  successHomeBtn: string;
  successBookAnotherBtn: string;
  courseOverviewAria: string;
  courseLessonsUnit: string;
  courseTopicsUnit: string;
  navAccountLabel?: string;
  loginTitle?: string;
  loginLead?: string;
  loginEmailLabel?: string;
  loginEmailPlaceholder?: string;
  loginSendOtpBtn?: string;
  loginSendingOtpBtn?: string;
  loginOtpTitle?: string;
  loginOtpLabel?: string;
  loginOtpPlaceholder?: string;
  loginVerifyOtpBtn?: string;
  loginVerifyingOtpBtn?: string;
  loginResendOtpBtn?: string;
  loginOtpSentHint?: string;
  loginOtpSentPrefix?: string;
  loginResendLimitText?: string;
  loginMaxResends?: number;
  accountTitle?: string;
  accountSignOutBtn?: string;
  accountDisplayNameLabel?: string;
  accountSaveProfileBtn?: string;
  accountProgressHeading?: string;
  accountWorkbooksHeading?: string;
  accountBookingsHeading?: string;
  accountCertHeading?: string;
  bookingAuthTitle?: string;
  bookingAuthLead?: string;
  bookingAuthVerifiedPrefix?: string;
  bookingAuthSwitchLink?: string;
}

export interface SiteSettings {
  brandName: string;
  siteDescription: string;
  themeColor: string;
  themeTokens: Record<string, string>;
  uiCopy: UiCopyMap;
  logoUrl: string;
  logoAlt: string;
  logoAsset: MediaAssetRef | null;
  faviconAsset: MediaAssetRef | null;
  heroHeadlineLine1: string;
  heroHeadlineLine2: string;
  heroHeadlineLine3Prefix: string;
  heroHighlightPill: string;
  heroImageUrl: string;
  heroImageAlt: string;
  heroImageAsset: MediaAssetRef | null;
  productsSectionTitle: string;
  workSectionTitle: string;
  connectHeading: string;
  connectIntro: string;
  connectEmailPrefix: string;
  connectEmail: string;
  footerCopyrightBrand: string;
  footerLocationText: string;
  consultingPageTitle: string;
  consultingPageLead: string;
  consultingStep1Title: string;
  consultingDateLabel: string;
  consultingDateHelp: string;
  consultingSlotsHeading: string;
  consultingSlotsHint: string;
  consultingStep1Cta: string;
  consultingStep2Title: string;
  consultingStep2Intro: string;
  consultingStep3Title: string;
  consultingFeeLabel: string;
  consultingPaymentMethodLabel: string;
  consultingPaymentMethodValue: string;
  consultingDemoBanner: string;
  consultingAgreeLabel: string;
  consultingConfirmCtaPrefix: string;
  consultingSummarySubtitle: string;
  consultingSummaryFeeNote: string;
  consultingSummaryDisclaimer: string;
  bookingSuccessEyebrow: string;
  bookingSuccessTitle: string;
  bookingSuccessLead: string;
  coursesPageTitle: string;
  coursesPageLead: string;
  coursesSectionTitle: string;
  coursesWorkbooksLabel: string;
  coursesLockedStatusLabel: string;
}

export interface NavDestination {
  id: NavKey;
  label: string;
  to: string;
  iconKey: string | null;
  iconAsset: MediaAssetRef | null;
}

export interface SocialLink {
  id: SocialPlatformKey;
  label: string;
  ariaLabel: string;
  href: string;
  iconKey: string | null;
  iconAsset: MediaAssetRef | null;
}

export interface FooterLink {
  id: number;
  slug: string;
  label: string;
  href: string;
  isExternal: boolean;
}

export interface TrustBenefit {
  id: TrustBenefitKey;
  lines: [string, string];
  iconKey: string | null;
  iconAsset: MediaAssetRef | null;
}

export interface ProductItem {
  id: string;
  name: string;
  description: string;
  status: string;
  statusTone: 'brand' | 'amber' | 'success';
  imageSrc: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  hasLightTile: boolean;
  ctaLabel: string | null;
  ctaHref: string | null;
}

export interface ProcessStage {
  step: number;
  id: ProcessStageKey;
  title: string;
  description: string;
  iconKey: string | null;
  iconAsset: MediaAssetRef | null;
}

export interface BookingStepItem {
  step: 1 | 2 | 3;
  label: string;
}

export interface FounderContent {
  heading: string;
  statement: string;
  roleLabel: string;
  name: string;
  portraitUrl: string;
  portraitAlt: string;
  portraitAsset: MediaAssetRef | null;
  paragraphs: string[];
}

export interface FounderSocialProfile {
  id: FounderSocialKey;
  title: string;
  subtitle: string;
  href: string;
  ariaLabel: string;
  iconKey: string | null;
  iconAsset: MediaAssetRef | null;
}

export interface PublicCourseSummary {
  id: number;
  slug: string;
  title: string;
  description: string;
  thumbnailAsset: MediaAssetRef | null;
  sortOrder: number;
  isLocked: boolean;
}

export interface CurriculumTopic {
  id: number;
  topicNumber: number;
  title: string;
  isLocked: boolean;
  contentMarkdown?: string;
  mediaAsset?: MediaAssetRef | null;
}

export interface CourseWorkbookInfo {
  id: number;
  slug: string;
  title: string;
  availabilityState: 'coming_soon' | 'published';
}

export interface CourseVideoItem {
  id: number;
  lessonId: number;
  topicId: number | null;
  slug: string;
  title: string;
  description: string;
  videoProvider: 'youtube' | 'cloudflare_stream' | 'bunny' | 'external_embed';
  externalVideoId: string;
  durationSeconds: number;
  sortOrder: number;
  isFreeOpen: boolean;
}

export interface CurriculumLesson {
  id: number;
  courseId: number;
  slug: string | null;
  lessonNumber: number;
  title: string;
  description: string;
  isLocked: boolean;
  statusLabel: string;
  hasWorkbook: boolean;
  topicCount: number;
  thumbnailAsset: MediaAssetRef | null;
  workbook: CourseWorkbookInfo | null;
  topics: CurriculumTopic[];
  videos: CourseVideoItem[];
}

export interface ShellConfigBundle {
  settings: SiteSettings;
  desktopNav: NavDestination[];
  mobileNav: NavDestination[];
  socialLinks: SocialLink[];
  footerLinks: FooterLink[];
  lockIconAsset: MediaAssetRef | null;
}

export interface HomeContentBundle {
  heroTrustBenefits: TrustBenefit[];
  products: ProductItem[];
  workStages: ProcessStage[];
}

export interface ConsultingContentBundle {
  consultingTopics: string[];
  bookingSteps: BookingStepItem[];
}

export interface CoursesContentBundle {
  courses: PublicCourseSummary[];
  selectedCourse: PublicCourseSummary | null;
  requestedCourseUnavailable: boolean;
  curriculumLessons: CurriculumLesson[];
  totalTopicsCount: number;
  plannedWorkbooksCount: number;
  publishedVideosCount: number;
}

export interface AboutContentBundle {
  founder: FounderContent;
  founderProfiles: FounderSocialProfile[];
}
