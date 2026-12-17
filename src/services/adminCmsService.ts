import { invokeEdgeFunction } from '../lib/supabaseClient';

export type CmsPublishStatus = 'draft' | 'published';

export interface CmsSiteSettingsRow {
  id: number;
  brand_name: string;
  logo_url: string;
  logo_alt: string;
  hero_headline_line_1: string;
  hero_headline_line_2: string;
  hero_headline_line_3_prefix: string;
  hero_highlight_pill: string;
  hero_image_url: string;
  hero_image_alt: string;
  hero_image_asset_id: number | null;
  products_section_title: string;
  work_section_title: string;
  connect_heading: string;
  connect_intro: string;
  connect_email_prefix: string;
  connect_email: string;
  footer_copyright_brand: string;
  footer_location_text: string;
  consulting_page_title: string;
  consulting_page_lead: string;
  consulting_step1_title: string;
  consulting_step2_title: string;
  consulting_step3_title: string;
  consulting_summary_subtitle: string;
  consulting_summary_fee_note: string;
  consulting_summary_disclaimer: string;
  courses_page_title: string;
  courses_page_lead: string;
  courses_section_title: string;
  courses_workbooks_label: string;
  courses_locked_status_label: string;
  site_description: string;
}

export interface CmsHeroBenefitRow {
  id: number;
  benefit_key: string;
  line_1: string;
  line_2: string;
  sort_order: number;
  icon_key: string | null;
  icon_asset_id: number | null;
  publish_status: CmsPublishStatus;
  is_active: boolean;
}

export interface CmsProductRow {
  id: number;
  slug: string;
  name: string;
  description: string;
  status_label: string;
  status_tone: 'brand' | 'neutral';
  image_url: string;
  image_alt: string;
  has_light_tile: boolean;
  sort_order: number;
  icon_asset_id: number | null;
  cta_label: string | null;
  cta_href: string | null;
  publish_status: CmsPublishStatus;
  is_active: boolean;
}

export interface CmsWorkStageRow {
  id: number;
  step_number: number;
  stage_key: string;
  title: string;
  description: string;
  icon_key: string | null;
  icon_asset_id: number | null;
  publish_status: CmsPublishStatus;
  is_active: boolean;
}

export interface CmsFounderProfileRow {
  id: number;
  heading: string;
  statement: string;
  role_label: string;
  name: string;
  portrait_url: string;
  portrait_alt: string;
  portrait_asset_id: number | null;
  publish_status: CmsPublishStatus;
  is_active: boolean;
}

export interface CmsFounderBioRow {
  id: number;
  sort_order: number;
  body: string;
  is_active: boolean;
}

export interface CmsFounderSocialRow {
  id: number;
  platform_key: 'portfolio' | 'linkedin' | 'instagram';
  title: string;
  subtitle: string;
  href: string;
  aria_label: string;
  sort_order: number;
  icon_asset_id: number | null;
  publish_status: CmsPublishStatus;
  is_active: boolean;
}

export interface CmsConsultingTopicRow {
  id: number;
  label: string;
  sort_order: number;
  is_active: boolean;
}

export interface CmsNavItemRow {
  id: number;
  placement: 'desktop' | 'mobile_bottom';
  nav_key: string;
  label: string;
  route_path: string;
  sort_order: number;
  publish_status: CmsPublishStatus;
  is_active: boolean;
}

export interface CmsSocialLinkRow {
  id: number;
  platform_key: 'youtube' | 'instagram';
  label: string;
  aria_label: string;
  href: string;
  sort_order: number;
  publish_status: CmsPublishStatus;
  is_active: boolean;
}

export interface CmsMediaAssetRow {
  id: number;
  slug: string;
  asset_name: string;
  public_url: string | null;
  storage_bucket: string;
  category: string;
  alt_text: string;
  is_active: boolean;
}

export interface AdminCmsBundle {
  siteSettings: CmsSiteSettingsRow;
  heroBenefits: CmsHeroBenefitRow[];
  products: CmsProductRow[];
  workStages: CmsWorkStageRow[];
  founderProfile: CmsFounderProfileRow;
  founderBioParagraphs: CmsFounderBioRow[];
  founderSocials: CmsFounderSocialRow[];
  consultingTopics: CmsConsultingTopicRow[];
  navigationItems: CmsNavItemRow[];
  socialLinks: CmsSocialLinkRow[];
  mediaAssets: CmsMediaAssetRow[];
}

async function listTable<T>(accessToken: string, table: string): Promise<T[]> {
  const res = await invokeEdgeFunction<{ rows: T[] }>('admin-cms', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'list', table },
  });
  return res.rows ?? [];
}

export async function fetchAllAdminCmsData(accessToken: string): Promise<AdminCmsBundle> {
  const [
    settingsRows,
    heroBenefits,
    products,
    workStages,
    founderRows,
    founderBioParagraphs,
    founderSocials,
    consultingTopics,
    navigationItems,
    socialLinks,
    mediaAssets,
  ] = await Promise.all([
    listTable<CmsSiteSettingsRow>(accessToken, 'site_settings'),
    listTable<CmsHeroBenefitRow>(accessToken, 'hero_trust_benefits'),
    listTable<CmsProductRow>(accessToken, 'products'),
    listTable<CmsWorkStageRow>(accessToken, 'work_process_stages'),
    listTable<CmsFounderProfileRow>(accessToken, 'founder_profile'),
    listTable<CmsFounderBioRow>(accessToken, 'founder_bio_paragraphs'),
    listTable<CmsFounderSocialRow>(accessToken, 'founder_social_profiles'),
    listTable<CmsConsultingTopicRow>(accessToken, 'consulting_topics'),
    listTable<CmsNavItemRow>(accessToken, 'navigation_items'),
    listTable<CmsSocialLinkRow>(accessToken, 'social_links'),
    listTable<CmsMediaAssetRow>(accessToken, 'media_assets'),
  ]);

  if (!settingsRows[0] || !founderRows[0]) {
    throw new Error('Core site_settings or founder_profile record was not found.');
  }

  return {
    siteSettings: settingsRows[0],
    heroBenefits: [...heroBenefits].sort((a, b) => a.sort_order - b.sort_order),
    products: [...products].sort((a, b) => a.sort_order - b.sort_order),
    workStages: [...workStages].sort((a, b) => a.step_number - b.step_number),
    founderProfile: founderRows[0],
    founderBioParagraphs: [...founderBioParagraphs].sort((a, b) => a.sort_order - b.sort_order),
    founderSocials: [...founderSocials].sort((a, b) => a.sort_order - b.sort_order),
    consultingTopics: [...consultingTopics].sort((a, b) => a.sort_order - b.sort_order),
    navigationItems: [...navigationItems].sort((a, b) =>
      a.placement === b.placement
        ? a.sort_order - b.sort_order
        : a.placement.localeCompare(b.placement)
    ),
    socialLinks: [...socialLinks].sort((a, b) => a.sort_order - b.sort_order),
    mediaAssets: mediaAssets.filter((m) => m.is_active && m.storage_bucket !== 'documents'),
  };
}

export async function adminCmsUpdateRow<T>(
  accessToken: string,
  table: string,
  id: number,
  payload: Record<string, unknown>
): Promise<T> {
  const res = await invokeEdgeFunction<{ row: T }>('admin-cms', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'update', table, id, payload },
  });
  return res.row;
}

export async function adminCmsUpsertRow<T>(
  accessToken: string,
  table: string,
  payload: Record<string, unknown>
): Promise<T> {
  const res = await invokeEdgeFunction<{ row: T }>('admin-cms', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'upsert', table, payload },
  });
  return res.row;
}

export async function adminCmsSetPublishStatus<T>(
  accessToken: string,
  table: string,
  id: number,
  publishStatus: CmsPublishStatus
): Promise<T> {
  const res = await invokeEdgeFunction<{ row: T }>('admin-cms', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'set_publish_status', table, id, publishStatus },
  });
  return res.row;
}

export async function adminCmsDeleteRow(
  accessToken: string,
  table: string,
  id: number
): Promise<void> {
  await invokeEdgeFunction<{ deletedId: number }>('admin-cms', {
    method: 'POST',
    bearerToken: accessToken,
    body: { action: 'delete', table, id },
  });
}

const PORTRAIT_MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const MAX_PORTRAIT_BYTES = 5 * 1024 * 1024;

function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims =
        img.naturalWidth > 0 && img.naturalHeight > 0
          ? { width: img.naturalWidth, height: img.naturalHeight }
          : null;
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export async function uploadFounderPortraitFromDevice(
  accessToken: string,
  file: File,
  altText?: string
): Promise<{ asset: CmsMediaAssetRow; profile: CmsFounderProfileRow }> {
  const ext = PORTRAIT_MIME_TO_EXT[file.type];
  if (!ext) {
    throw new Error('Please choose a PNG, JPG, or WEBP image file.');
  }
  if (file.size <= 0 || file.size > MAX_PORTRAIT_BYTES) {
    throw new Error('Image must be smaller than 5 MB.');
  }

  const stamp = Date.now();
  const dims = await readImageDimensions(file);
  const rawBaseName = file.name.replace(/\.[^.]+$/, '').trim() || 'Founder Portrait';
  const cleanAssetName = rawBaseName.slice(0, 60);

  const form = new FormData();
  form.append('file', file);
  form.append('bucket', 'founder-assets');
  form.append('storagePath', `portraits/founder-${stamp}.${ext}`);
  form.append('slug', `founder-portrait-${stamp}`);
  form.append('assetName', cleanAssetName);
  form.append('altText', altText?.trim() || 'Founder portrait');
  form.append('description', 'Uploaded from device storage in About Me settings');
  if (dims) {
    form.append('width', String(dims.width));
    form.append('height', String(dims.height));
  }

  const uploaded = await invokeEdgeFunction<{ asset: CmsMediaAssetRow }>('admin-media-upload', {
    method: 'POST',
    bearerToken: accessToken,
    body: form,
  });

  if (!uploaded.asset?.id || !uploaded.asset?.public_url) {
    throw new Error('Upload succeeded but returned no public image URL.');
  }

  const profile = await adminCmsUpdateRow<CmsFounderProfileRow>(
    accessToken,
    'founder_profile',
    1,
    {
      portrait_asset_id: uploaded.asset.id,
      portrait_url: uploaded.asset.public_url,
      ...(altText?.trim() ? { portrait_alt: altText.trim() } : {}),
    }
  );

  return { asset: uploaded.asset, profile };
}
