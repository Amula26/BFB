import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import {
  adminCmsDeleteRow,
  adminCmsSetPublishStatus,
  adminCmsUpdateRow,
  adminCmsUpsertRow,
  uploadFounderPortraitFromDevice,
  type AdminCmsBundle,
  type CmsConsultingTopicRow,
  type CmsFounderBioRow,
  type CmsFounderSocialRow,
  type CmsHeroBenefitRow,
  type CmsNavItemRow,
  type CmsProductRow,
  type CmsPublishStatus,
  type CmsSocialLinkRow,
  type CmsWorkStageRow,
} from '../../services/adminCmsService';
import { Button } from '../ui/Button';
import { StatusPill } from '../ui/StatusPill';
import type { AdminToastMessage } from './AdminShellLayout';
import styles from './AdminWebsiteCmsPanel.module.css';

interface AdminWebsiteCmsPanelProps {
  accessToken: string;
  cmsData: AdminCmsBundle;
  onRefresh: () => Promise<void>;
  onInvalidatePublicSite: () => void;
  onNotify?: (tone: AdminToastMessage['tone'], text: string) => void;
}

type CmsPageTab = 'home' | 'about' | 'consulting_course' | 'navigation';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function CmsModal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className={styles.modalBackdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.modalCard} role="dialog" aria-modal="true" aria-label={title}>
        <div className={styles.modalHead}>
          <div>
            <h3 className={styles.modalTitle}>{title}</h3>
            {subtitle ? <p className={styles.modalSub}>{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className={styles.modalCloseBtn}
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        <div className={styles.modalBody}>{children}</div>
      </div>
    </div>
  );
}

export function AdminWebsiteCmsPanel({
  accessToken,
  cmsData,
  onRefresh,
  onInvalidatePublicSite,
  onNotify,
}: AdminWebsiteCmsPanelProps) {
  const [subTab, setSubTab] = useState<CmsPageTab>('home');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { siteSettings, founderProfile, mediaAssets } = cmsData;

  const mediaMap = useMemo(() => {
    const map = new Map<number, (typeof mediaAssets)[number]>();
    for (const m of mediaAssets) map.set(m.id, m);
    return map;
  }, [mediaAssets]);

  // Home / Hero form state
  const [heroLine1, setHeroLine1] = useState(siteSettings.hero_headline_line_1);
  const [heroLine2, setHeroLine2] = useState(siteSettings.hero_headline_line_2);
  const [heroLine3, setHeroLine3] = useState(siteSettings.hero_headline_line_3_prefix);
  const [heroPill, setHeroPill] = useState(siteSettings.hero_highlight_pill);
  const [heroImgAssetId, setHeroImgAssetId] = useState(
    siteSettings.hero_image_asset_id ? String(siteSettings.hero_image_asset_id) : ''
  );
  const [heroImgUrl, setHeroImgUrl] = useState(siteSettings.hero_image_url);
  const [heroImgAlt, setHeroImgAlt] = useState(siteSettings.hero_image_alt);
  const [productsTitle, setProductsTitle] = useState(siteSettings.products_section_title);
  const [workTitle, setWorkTitle] = useState(siteSettings.work_section_title);
  const [connectHeading, setConnectHeading] = useState(siteSettings.connect_heading);
  const [connectIntro, setConnectIntro] = useState(siteSettings.connect_intro);
  const [connectEmailPrefix, setConnectEmailPrefix] = useState(siteSettings.connect_email_prefix);
  const [connectEmail, setConnectEmail] = useState(siteSettings.connect_email);

  // About Me form state
  const [aboutHeading, setAboutHeading] = useState(founderProfile.heading);
  const [aboutRole, setAboutRole] = useState(founderProfile.role_label);
  const [aboutName, setAboutName] = useState(founderProfile.name);
  const [aboutStatement, setAboutStatement] = useState(founderProfile.statement);
  const [aboutPortraitAssetId, setAboutPortraitAssetId] = useState(
    founderProfile.portrait_asset_id ? String(founderProfile.portrait_asset_id) : ''
  );
  const [aboutPortraitUrl, setAboutPortraitUrl] = useState(founderProfile.portrait_url);
  const [aboutPortraitAlt, setAboutPortraitAlt] = useState(founderProfile.portrait_alt);
  const [uploadingPortrait, setUploadingPortrait] = useState(false);
  const portraitInputRef = useRef<HTMLInputElement>(null);

  // Consulting & Courses Page copy
  const [consTitle, setConsTitle] = useState(siteSettings.consulting_page_title);
  const [consLead, setConsLead] = useState(siteSettings.consulting_page_lead);
  const [consSub, setConsSub] = useState(siteSettings.consulting_summary_subtitle);
  const [consFeeNote, setConsFeeNote] = useState(siteSettings.consulting_summary_fee_note);
  const [consDisclaimer, setConsDisclaimer] = useState(siteSettings.consulting_summary_disclaimer);
  const [courseTitle, setCourseTitle] = useState(siteSettings.courses_page_title);
  const [courseLead, setCourseLead] = useState(siteSettings.courses_page_lead);
  const [courseSectionTitle, setCourseSectionTitle] = useState(siteSettings.courses_section_title);
  const [courseWorkbooksLabel, setCourseWorkbooksLabel] = useState(
    siteSettings.courses_workbooks_label
  );
  const [courseLockedLabel, setCourseLockedLabel] = useState(
    siteSettings.courses_locked_status_label
  );

  // Brand & Footer copy
  const [brandName, setBrandName] = useState(siteSettings.brand_name);
  const [footerBrand, setFooterBrand] = useState(siteSettings.footer_copyright_brand);
  const [footerLocation, setFooterLocation] = useState(siteSettings.footer_location_text);
  const [siteDescription, setSiteDescription] = useState(siteSettings.site_description);

  useEffect(() => {
    setHeroLine1(siteSettings.hero_headline_line_1);
    setHeroLine2(siteSettings.hero_headline_line_2);
    setHeroLine3(siteSettings.hero_headline_line_3_prefix);
    setHeroPill(siteSettings.hero_highlight_pill);
    setHeroImgAssetId(
      siteSettings.hero_image_asset_id ? String(siteSettings.hero_image_asset_id) : ''
    );
    setHeroImgUrl(siteSettings.hero_image_url);
    setHeroImgAlt(siteSettings.hero_image_alt);
    setProductsTitle(siteSettings.products_section_title);
    setWorkTitle(siteSettings.work_section_title);
    setConnectHeading(siteSettings.connect_heading);
    setConnectIntro(siteSettings.connect_intro);
    setConnectEmailPrefix(siteSettings.connect_email_prefix);
    setConnectEmail(siteSettings.connect_email);

    setConsTitle(siteSettings.consulting_page_title);
    setConsLead(siteSettings.consulting_page_lead);
    setConsSub(siteSettings.consulting_summary_subtitle);
    setConsFeeNote(siteSettings.consulting_summary_fee_note);
    setConsDisclaimer(siteSettings.consulting_summary_disclaimer);
    setCourseTitle(siteSettings.courses_page_title);
    setCourseLead(siteSettings.courses_page_lead);
    setCourseSectionTitle(siteSettings.courses_section_title);
    setCourseWorkbooksLabel(siteSettings.courses_workbooks_label);
    setCourseLockedLabel(siteSettings.courses_locked_status_label);

    setBrandName(siteSettings.brand_name);
    setFooterBrand(siteSettings.footer_copyright_brand);
    setFooterLocation(siteSettings.footer_location_text);
    setSiteDescription(siteSettings.site_description);
  }, [siteSettings]);

  useEffect(() => {
    setAboutHeading(founderProfile.heading);
    setAboutRole(founderProfile.role_label);
    setAboutName(founderProfile.name);
    setAboutStatement(founderProfile.statement);
    setAboutPortraitAssetId(
      founderProfile.portrait_asset_id ? String(founderProfile.portrait_asset_id) : ''
    );
    setAboutPortraitUrl(founderProfile.portrait_url);
    setAboutPortraitAlt(founderProfile.portrait_alt);
  }, [founderProfile]);

  // Modal Editors State
  const [editingBenefit, setEditingBenefit] = useState<CmsHeroBenefitRow | null>(null);
  const [bLine1, setBLine1] = useState('');
  const [bLine2, setBLine2] = useState('');
  const [bStatus, setBStatus] = useState<CmsPublishStatus>('published');
  const [bIconAssetId, setBIconAssetId] = useState('');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<CmsProductRow | null>(null);
  const [pName, setPName] = useState('');
  const [pSlug, setPSlug] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pStatusLabel, setPStatusLabel] = useState('In development');
  const [pStatusTone, setPStatusTone] = useState<'brand' | 'neutral'>('brand');
  const [pAssetId, setPAssetId] = useState('');
  const [pImgUrl, setPImgUrl] = useState('');
  const [pImgAlt, setPImgAlt] = useState('');
  const [pLightTile, setPLightTile] = useState(false);
  const [pCtaLabel, setPCtaLabel] = useState('');
  const [pCtaHref, setPCtaHref] = useState('');
  const [pPubStatus, setPPubStatus] = useState<CmsPublishStatus>('published');
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<CmsProductRow | null>(null);

  const [editingStage, setEditingStage] = useState<CmsWorkStageRow | null>(null);
  const [sTitle, setSTitle] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sPubStatus, setSPubStatus] = useState<CmsPublishStatus>('published');

  const [bioModalOpen, setBioModalOpen] = useState(false);
  const [editingBio, setEditingBio] = useState<CmsFounderBioRow | null>(null);
  const [bioBody, setBioBody] = useState('');

  const [editingFounderSocial, setEditingFounderSocial] = useState<CmsFounderSocialRow | null>(null);
  const [fsTitle, setFsTitle] = useState('');
  const [fsSubtitle, setFsSubtitle] = useState('');
  const [fsHref, setFsHref] = useState('');
  const [fsStatus, setFsStatus] = useState<CmsPublishStatus>('published');

  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<CmsConsultingTopicRow | null>(null);
  const [topicLabel, setTopicLabel] = useState('');

  const [editingNav, setEditingNav] = useState<CmsNavItemRow | null>(null);
  const [navLabel, setNavLabel] = useState('');
  const [navOrder, setNavOrder] = useState('1');
  const [navStatus, setNavStatus] = useState<CmsPublishStatus>('published');

  const [editingSocialLink, setEditingSocialLink] = useState<CmsSocialLinkRow | null>(null);
  const [slLabel, setSlLabel] = useState('');
  const [slHref, setSlHref] = useState('');
  const [slStatus, setSlStatus] = useState<CmsPublishStatus>('published');

  const runMutation = async (fn: () => Promise<void>, message: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await fn();
      onInvalidatePublicSite();
      await onRefresh();
      onNotify?.('success', message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save website changes.';
      setErrorMsg(msg);
      onNotify?.('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const handlePortraitFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadingPortrait(true);
    setErrorMsg(null);
    try {
      const { asset, profile } = await uploadFounderPortraitFromDevice(
        accessToken,
        file,
        aboutPortraitAlt
      );
      setAboutPortraitAssetId(String(asset.id));
      setAboutPortraitUrl(profile.portrait_url);
      onInvalidatePublicSite();
      await onRefresh();
      onNotify?.('success', 'About Me picture updated.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to upload portrait image.';
      setErrorMsg(msg);
      onNotify?.('danger', msg);
    } finally {
      setUploadingPortrait(false);
    }
  };

  // --- Product Handlers ---
  const openProductEditor = (prod?: CmsProductRow) => {
    setEditingProduct(prod ?? null);
    setPName(prod?.name ?? '');
    setPSlug(prod?.slug ?? '');
    setPDesc(prod?.description ?? '');
    setPStatusLabel(prod?.status_label ?? 'In development');
    setPStatusTone(prod?.status_tone ?? 'brand');
    setPAssetId(prod?.icon_asset_id ? String(prod.icon_asset_id) : '');
    setPImgUrl(prod?.image_url ?? '');
    setPImgAlt(prod?.image_alt ?? '');
    setPLightTile(Boolean(prod?.has_light_tile));
    setPCtaLabel(prod?.cta_label ?? '');
    setPCtaHref(prod?.cta_href ?? '');
    setPPubStatus(prod?.publish_status ?? 'published');
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const chosenAsset = pAssetId ? mediaMap.get(Number(pAssetId)) : null;
    const cleanImgUrl = (chosenAsset?.public_url || pImgUrl).trim();
    if (!cleanImgUrl) {
      setErrorMsg('Choose an image asset or enter an image URL for this product card.');
      return;
    }
    const cleanSlug = slugify(pSlug || pName);
    const nextOrder =
      editingProduct?.sort_order ??
      Math.max(0, ...cmsData.products.map((p) => p.sort_order)) + 1;

    await runMutation(async () => {
      const payload = {
        slug: cleanSlug,
        name: pName.trim(),
        description: pDesc.trim(),
        status_label: pStatusLabel.trim(),
        status_tone: pStatusTone,
        icon_asset_id: pAssetId ? Number(pAssetId) : null,
        image_url: cleanImgUrl,
        image_alt: (pImgAlt || chosenAsset?.alt_text || pName).trim(),
        has_light_tile: pLightTile,
        cta_label: pCtaLabel.trim() || null,
        cta_href: pCtaHref.trim() || null,
        sort_order: nextOrder,
        publish_status: pPubStatus,
        is_active: pPubStatus === 'published',
      };
      if (editingProduct) {
        await adminCmsUpdateRow(accessToken, 'products', editingProduct.id, payload);
      } else {
        await adminCmsUpsertRow(accessToken, 'products', payload);
      }
      setProductModalOpen(false);
      setEditingProduct(null);
    }, editingProduct ? 'Product updated.' : 'New product added.');
  };

  const handleReorderProduct = async (index: number, delta: number) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= cmsData.products.length) return;
    const a = cmsData.products[index];
    const b = cmsData.products[targetIdx];
    await runMutation(async () => {
      await Promise.all([
        adminCmsUpdateRow(accessToken, 'products', a.id, { sort_order: b.sort_order }),
        adminCmsUpdateRow(accessToken, 'products', b.id, { sort_order: a.sort_order }),
      ]);
    }, 'Product order updated.');
  };

  // --- Bio Paragraph Handlers ---
  const openBioEditor = (bio?: CmsFounderBioRow) => {
    setEditingBio(bio ?? null);
    setBioBody(bio?.body ?? '');
    setBioModalOpen(true);
  };

  const handleSaveBio = async (e: FormEvent) => {
    e.preventDefault();
    const nextOrder =
      editingBio?.sort_order ??
      Math.max(0, ...cmsData.founderBioParagraphs.map((p) => p.sort_order)) + 1;

    await runMutation(async () => {
      if (editingBio) {
        await adminCmsUpdateRow(accessToken, 'founder_bio_paragraphs', editingBio.id, {
          body: bioBody.trim(),
        });
      } else {
        await adminCmsUpsertRow(accessToken, 'founder_bio_paragraphs', {
          body: bioBody.trim(),
          sort_order: nextOrder,
          is_active: true,
        });
      }
      setBioModalOpen(false);
      setEditingBio(null);
    }, editingBio ? 'Biography paragraph updated.' : 'Biography paragraph added.');
  };

  const handleReorderBio = async (index: number, delta: number) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= cmsData.founderBioParagraphs.length) return;
    const a = cmsData.founderBioParagraphs[index];
    const b = cmsData.founderBioParagraphs[targetIdx];
    await runMutation(async () => {
      // Avoid UNIQUE(sort_order) collision via temp order
      await adminCmsUpdateRow(accessToken, 'founder_bio_paragraphs', a.id, {
        sort_order: 10000 + a.sort_order,
      });
      await adminCmsUpdateRow(accessToken, 'founder_bio_paragraphs', b.id, {
        sort_order: a.sort_order,
      });
      await adminCmsUpdateRow(accessToken, 'founder_bio_paragraphs', a.id, {
        sort_order: b.sort_order,
      });
    }, 'Biography order updated.');
  };

  return (
    <div className={styles.root}>
      {errorMsg ? (
        <p className={styles.errorBanner} role="alert">
          {errorMsg}
        </p>
      ) : null}

      <div className={styles.subTabBar} role="tablist" aria-label="Website page editors">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'home'}
          className={`${styles.subTabBtn} ${subTab === 'home' ? styles.subTabActive : ''}`}
          onClick={() => setSubTab('home')}
        >
          My Products (Home)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'about'}
          className={`${styles.subTabBtn} ${subTab === 'about' ? styles.subTabActive : ''}`}
          onClick={() => setSubTab('about')}
        >
          About Me
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'consulting_course'}
          className={`${styles.subTabBtn} ${
            subTab === 'consulting_course' ? styles.subTabActive : ''
          }`}
          onClick={() => setSubTab('consulting_course')}
        >
          Consulting &amp; Free Course
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'navigation'}
          className={`${styles.subTabBtn} ${subTab === 'navigation' ? styles.subTabActive : ''}`}
          onClick={() => setSubTab('navigation')}
        >
          Menu, Social &amp; Footer
        </button>
      </div>

      {/* TAB 1: MY PRODUCTS (HOME) */}
      {subTab === 'home' ? (
        <div className={styles.sectionGrid}>
          {/* Hero Copy & Image */}
          <form
            className={styles.card}
            onSubmit={(e) => {
              e.preventDefault();
              const chosen = heroImgAssetId ? mediaMap.get(Number(heroImgAssetId)) : null;
              void runMutation(
                () =>
                  adminCmsUpdateRow(accessToken, 'site_settings', 1, {
                    hero_headline_line_1: heroLine1.trim(),
                    hero_headline_line_2: heroLine2.trim(),
                    hero_headline_line_3_prefix: heroLine3.trim(),
                    hero_highlight_pill: heroPill.trim(),
                    hero_image_asset_id: heroImgAssetId ? Number(heroImgAssetId) : null,
                    hero_image_url: (chosen?.public_url || heroImgUrl).trim(),
                    hero_image_alt: heroImgAlt.trim(),
                  }).then(() => undefined),
                'Hero section saved and published.'
              );
            }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Hero Headline &amp; Visual</h2>
                <p className={styles.cardSub}>Controls the top hero banner on My Products (/)</p>
              </div>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Saving...' : 'Save Hero'}
              </Button>
            </div>

            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="cmsHeroL1">Headline Line 1</label>
                <input
                  id="cmsHeroL1"
                  className={styles.input}
                  required
                  value={heroLine1}
                  onChange={(e) => setHeroLine1(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsHeroL2">Headline Line 2</label>
                <input
                  id="cmsHeroL2"
                  className={styles.input}
                  required
                  value={heroLine2}
                  onChange={(e) => setHeroLine2(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsHeroL3">Line 3 Prefix</label>
                <input
                  id="cmsHeroL3"
                  className={styles.input}
                  required
                  value={heroLine3}
                  onChange={(e) => setHeroLine3(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsHeroPill">Red Highlight Pill</label>
                <input
                  id="cmsHeroPill"
                  className={styles.input}
                  required
                  value={heroPill}
                  onChange={(e) => setHeroPill(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsHeroAsset">Hero Image Asset</label>
                <select
                  id="cmsHeroAsset"
                  className={styles.select}
                  value={heroImgAssetId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setHeroImgAssetId(nextId);
                    const picked = nextId ? mediaMap.get(Number(nextId)) : null;
                    if (picked?.public_url) setHeroImgUrl(picked.public_url);
                  }}
                >
                  <option value="">Use custom URL below</option>
                  {mediaAssets.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.asset_name} ({m.category})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsHeroAlt">Image Alt Description</label>
                <input
                  id="cmsHeroAlt"
                  className={styles.input}
                  required
                  value={heroImgAlt}
                  onChange={(e) => setHeroImgAlt(e.target.value)}
                />
              </div>
            </div>
          </form>

          {/* Hero Trust Items */}
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Hero Trust Strip ({cmsData.heroBenefits.length})</h2>
                <p className={styles.cardSub}>Three icon highlights beneath the hero headline</p>
              </div>
            </div>
            <div className={styles.listStack}>
              {cmsData.heroBenefits.map((b) => (
                <div key={b.id} className={styles.itemRow}>
                  <div className={styles.itemMain}>
                    <strong>
                      {b.line_1} {b.line_2}
                    </strong>
                    <span className={styles.metaText}>
                      Key: <code>{b.benefit_key}</code> ·{' '}
                      {b.publish_status === 'published' ? 'Published' : 'Hidden'}
                    </span>
                  </div>
                  <div className={styles.itemActions}>
                    <StatusPill
                      label={b.publish_status}
                      tone={b.publish_status === 'published' ? 'success' : 'amber'}
                    />
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => {
                        setEditingBenefit(b);
                        setBLine1(b.line_1);
                        setBLine2(b.line_2);
                        setBStatus(b.publish_status);
                        setBIconAssetId(b.icon_asset_id ? String(b.icon_asset_id) : '');
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* My Products Cards */}
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Product Cards ({cmsData.products.length})</h2>
                <p className={styles.cardSub}>
                  Add, edit, reorder, publish/draft, or delete products on your homepage
                </p>
              </div>
              <Button variant="primary" disabled={busy} onClick={() => openProductEditor()}>
                + Add Product
              </Button>
            </div>

            <form
              className={styles.inlineSaveBar}
              onSubmit={(e) => {
                e.preventDefault();
                void runMutation(
                  () =>
                    adminCmsUpdateRow(accessToken, 'site_settings', 1, {
                      products_section_title: productsTitle.trim(),
                    }).then(() => undefined),
                  'Products section heading saved.'
                );
              }}
            >
              <div style={{ flex: '1 1 240px' }}>
                <label className={styles.label} htmlFor="cmsProdHeading">
                  Products Section Heading
                </label>
                <input
                  id="cmsProdHeading"
                  className={styles.input}
                  required
                  value={productsTitle}
                  onChange={(e) => setProductsTitle(e.target.value)}
                />
              </div>
              <Button variant="secondary" type="submit" disabled={busy}>
                Save Heading
              </Button>
            </form>

            <div className={styles.listStack}>
              {cmsData.products.map((prod, idx) => (
                <div key={prod.id} className={styles.itemRow}>
                  <div className={styles.itemLeftWithThumb}>
                    {prod.image_url ? (
                      <img src={prod.image_url} alt={prod.name} className={styles.thumb} />
                    ) : null}
                    <div className={styles.itemMain}>
                      <div className={styles.titleRow}>
                        <strong>{prod.name}</strong>
                        <StatusPill
                          label={prod.publish_status}
                          tone={prod.publish_status === 'published' ? 'success' : 'amber'}
                        />
                        <StatusPill
                          label={prod.status_label}
                          tone={prod.status_tone === 'brand' ? 'brand' : 'amber'}
                        />
                      </div>
                      <span className={styles.metaText}>{prod.description}</span>
                    </div>
                  </div>

                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={busy}
                      onClick={() =>
                        void runMutation(
                          () =>
                            adminCmsSetPublishStatus(
                              accessToken,
                              'products',
                              prod.id,
                              prod.publish_status === 'published' ? 'draft' : 'published'
                            ).then(() => undefined),
                          prod.publish_status === 'published'
                            ? 'Product moved to draft.'
                            : 'Product published.'
                        )
                      }
                    >
                      {prod.publish_status === 'published' ? 'Hide' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={busy || idx === 0}
                      onClick={() => void handleReorderProduct(idx, -1)}
                      aria-label="Move product up"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={busy || idx === cmsData.products.length - 1}
                      onClick={() => void handleReorderProduct(idx, 1)}
                      aria-label="Move product down"
                    >
                      ▼
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => openProductEditor(prod)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                      disabled={busy}
                      onClick={() => setConfirmDeleteProduct(prod)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* How I Work (6D Process) */}
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>
                  How I Work Stages ({cmsData.workStages.length})
                </h2>
                <p className={styles.cardSub}>Controls the 6-step process grid on My Products (/)</p>
              </div>
            </div>

            <form
              className={styles.inlineSaveBar}
              onSubmit={(e) => {
                e.preventDefault();
                void runMutation(
                  () =>
                    adminCmsUpdateRow(accessToken, 'site_settings', 1, {
                      work_section_title: workTitle.trim(),
                    }).then(() => undefined),
                  'How I Work heading saved.'
                );
              }}
            >
              <div style={{ flex: '1 1 240px' }}>
                <label className={styles.label} htmlFor="cmsWorkHeading">
                  Process Section Heading
                </label>
                <input
                  id="cmsWorkHeading"
                  className={styles.input}
                  required
                  value={workTitle}
                  onChange={(e) => setWorkTitle(e.target.value)}
                />
              </div>
              <Button variant="secondary" type="submit" disabled={busy}>
                Save Heading
              </Button>
            </form>

            <div className={styles.listStack}>
              {cmsData.workStages.map((st) => (
                <div key={st.id} className={styles.itemRow}>
                  <div className={styles.itemMain}>
                    <div className={styles.titleRow}>
                      <strong>
                        {String(st.step_number).padStart(2, '0')}. {st.title}
                      </strong>
                      <StatusPill
                        label={st.publish_status}
                        tone={st.publish_status === 'published' ? 'success' : 'amber'}
                      />
                    </div>
                    <span className={styles.metaText}>{st.description}</span>
                  </div>
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => {
                        setEditingStage(st);
                        setSTitle(st.title);
                        setSDesc(st.description);
                        setSPubStatus(st.publish_status);
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Connect Section */}
          <form
            className={styles.card}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(
                () =>
                  adminCmsUpdateRow(accessToken, 'site_settings', 1, {
                    connect_heading: connectHeading.trim(),
                    connect_intro: connectIntro.trim(),
                    connect_email_prefix: connectEmailPrefix.trim(),
                    connect_email: connectEmail.trim(),
                  }).then(() => undefined),
                'Connect section updated.'
              );
            }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Connect Me Block</h2>
                <p className={styles.cardSub}>Bottom contact block on My Products (/)</p>
              </div>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Connect
              </Button>
            </div>

            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="cmsConnHead">Heading</label>
                <input
                  id="cmsConnHead"
                  className={styles.input}
                  required
                  value={connectHeading}
                  onChange={(e) => setConnectHeading(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsConnEmail">Contact Email</label>
                <input
                  id="cmsConnEmail"
                  type="email"
                  className={styles.input}
                  required
                  value={connectEmail}
                  onChange={(e) => setConnectEmail(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsConnPrefix">Email Prefix</label>
                <input
                  id="cmsConnPrefix"
                  className={styles.input}
                  required
                  value={connectEmailPrefix}
                  onChange={(e) => setConnectEmailPrefix(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsConnIntro">Intro Line</label>
                <input
                  id="cmsConnIntro"
                  className={styles.input}
                  required
                  value={connectIntro}
                  onChange={(e) => setConnectIntro(e.target.value)}
                />
              </div>
            </div>
          </form>
        </div>
      ) : null}

      {/* TAB 2: ABOUT ME */}
      {subTab === 'about' ? (
        <div className={styles.sectionGrid}>
          <form
            className={styles.card}
            onSubmit={(e) => {
              e.preventDefault();
              const chosen = aboutPortraitAssetId
                ? mediaMap.get(Number(aboutPortraitAssetId))
                : null;
              void runMutation(
                () =>
                  adminCmsUpdateRow(accessToken, 'founder_profile', 1, {
                    heading: aboutHeading.trim(),
                    role_label: aboutRole.trim(),
                    name: aboutName.trim(),
                    statement: aboutStatement.trim(),
                    portrait_asset_id: aboutPortraitAssetId
                      ? Number(aboutPortraitAssetId)
                      : null,
                    portrait_url: (chosen?.public_url || aboutPortraitUrl).trim(),
                    portrait_alt: aboutPortraitAlt.trim(),
                  }).then(() => undefined),
                'About Me profile updated.'
              );
            }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Founder Hero &amp; Portrait</h2>
                <p className={styles.cardSub}>Controls the top section on About Me (/about)</p>
              </div>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Saving...' : 'Save About Header'}
              </Button>
            </div>

            <div className={styles.aboutPreviewBar}>
              <div className={styles.portraitPickerCol}>
                {aboutPortraitUrl ? (
                  <img
                    src={aboutPortraitUrl}
                    alt={aboutPortraitAlt || aboutName}
                    className={styles.portraitThumb}
                  />
                ) : null}
                <input
                  ref={portraitInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  style={{ display: 'none' }}
                  onChange={(e) => void handlePortraitFileSelect(e)}
                />
                <button
                  type="button"
                  className={styles.miniBtn}
                  disabled={busy || uploadingPortrait}
                  onClick={() => portraitInputRef.current?.click()}
                >
                  {uploadingPortrait ? 'Uploading...' : 'Choose photo'}
                </button>
                <span className={styles.portraitHint}>PNG, JPG, WEBP · Max 5 MB</span>
              </div>
              <div className={styles.fieldGrid} style={{ flex: 1 }}>
                <div>
                  <label className={styles.label} htmlFor="cmsAbHead">Page Heading</label>
                  <input
                    id="cmsAbHead"
                    className={styles.input}
                    required
                    value={aboutHeading}
                    onChange={(e) => setAboutHeading(e.target.value)}
                  />
                </div>
                <div>
                  <label className={styles.label} htmlFor="cmsAbRole">Role Eyebrow</label>
                  <input
                    id="cmsAbRole"
                    className={styles.input}
                    required
                    value={aboutRole}
                    onChange={(e) => setAboutRole(e.target.value)}
                  />
                </div>
                <div>
                  <label className={styles.label} htmlFor="cmsAbName">Founder Name</label>
                  <input
                    id="cmsAbName"
                    className={styles.input}
                    required
                    value={aboutName}
                    onChange={(e) => setAboutName(e.target.value)}
                  />
                </div>
                <div>
                  <label className={styles.label} htmlFor="cmsAbPortraitAsset">Portrait Asset</label>
                  <select
                    id="cmsAbPortraitAsset"
                    className={styles.select}
                    value={aboutPortraitAssetId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setAboutPortraitAssetId(nextId);
                      const picked = nextId ? mediaMap.get(Number(nextId)) : null;
                      if (picked?.public_url) setAboutPortraitUrl(picked.public_url);
                    }}
                  >
                    <option value="">Use current URL</option>
                    {mediaAssets.map((m) => (
                      <option key={m.id} value={String(m.id)}>
                        {m.asset_name} ({m.category})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className={styles.fieldGrid} style={{ marginTop: '12px' }}>
              <div>
                <label className={styles.label} htmlFor="cmsAbStatement">Headline Statement</label>
                <textarea
                  id="cmsAbStatement"
                  className={styles.textarea}
                  required
                  value={aboutStatement}
                  onChange={(e) => setAboutStatement(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsAbAlt">Portrait Alt Description</label>
                <input
                  id="cmsAbAlt"
                  className={styles.input}
                  required
                  value={aboutPortraitAlt}
                  onChange={(e) => setAboutPortraitAlt(e.target.value)}
                />
              </div>
            </div>
          </form>

          {/* Bio Paragraphs */}
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>
                  Biography Paragraphs ({cmsData.founderBioParagraphs.length})
                </h2>
                <p className={styles.cardSub}>Add, reorder, edit, or delete story paragraphs</p>
              </div>
              <Button variant="primary" disabled={busy} onClick={() => openBioEditor()}>
                + Add Paragraph
              </Button>
            </div>

            <div className={styles.listStack}>
              {cmsData.founderBioParagraphs.map((p, idx) => (
                <div key={p.id} className={styles.itemRow}>
                  <div className={styles.itemMain}>
                    <strong>Paragraph {idx + 1}</strong>
                    <span className={styles.metaText}>{p.body}</span>
                  </div>
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={busy || idx === 0}
                      onClick={() => void handleReorderBio(idx, -1)}
                      aria-label="Move paragraph up"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={busy || idx === cmsData.founderBioParagraphs.length - 1}
                      onClick={() => void handleReorderBio(idx, 1)}
                      aria-label="Move paragraph down"
                    >
                      ▼
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => openBioEditor(p)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                      disabled={busy || cmsData.founderBioParagraphs.length <= 1}
                      onClick={() =>
                        void runMutation(
                          () => adminCmsDeleteRow(accessToken, 'founder_bio_paragraphs', p.id),
                          'Biography paragraph deleted.'
                        )
                      }
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Founder Social Profiles */}
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>
                  Founder Connect Cards ({cmsData.founderSocials.length})
                </h2>
                <p className={styles.cardSub}>
                  Links shown below your biography on About Me (/about)
                </p>
              </div>
            </div>
            <div className={styles.listStack}>
              {cmsData.founderSocials.map((s) => (
                <div key={s.id} className={styles.itemRow}>
                  <div className={styles.itemMain}>
                    <div className={styles.titleRow}>
                      <strong>{s.title}</strong>
                      <StatusPill
                        label={s.publish_status}
                        tone={s.publish_status === 'published' ? 'success' : 'amber'}
                      />
                    </div>
                    <span className={styles.metaText}>
                      {s.subtitle} · <code>{s.href}</code>
                    </span>
                  </div>
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => {
                        setEditingFounderSocial(s);
                        setFsTitle(s.title);
                        setFsSubtitle(s.subtitle);
                        setFsHref(s.href);
                        setFsStatus(s.publish_status);
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {/* TAB 3: CONSULTING & FREE COURSE COPY */}
      {subTab === 'consulting_course' ? (
        <div className={styles.sectionGrid}>
          <form
            className={styles.card}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(
                () =>
                  adminCmsUpdateRow(accessToken, 'site_settings', 1, {
                    consulting_page_title: consTitle.trim(),
                    consulting_page_lead: consLead.trim(),
                    consulting_summary_subtitle: consSub.trim(),
                    consulting_summary_fee_note: consFeeNote.trim(),
                    consulting_summary_disclaimer: consDisclaimer.trim(),
                  }).then(() => undefined),
                'Consulting page copy saved.'
              );
            }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Consulting Page Copy (/consulting)</h2>
                <p className={styles.cardSub}>Controls headline, summary card, and disclaimer text</p>
              </div>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Consulting Copy
              </Button>
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="cmsConsTitle">Page Title</label>
                <input
                  id="cmsConsTitle"
                  className={styles.input}
                  required
                  value={consTitle}
                  onChange={(e) => setConsTitle(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsConsFeeNote">Fee Note</label>
                <input
                  id="cmsConsFeeNote"
                  className={styles.input}
                  value={consFeeNote}
                  onChange={(e) => setConsFeeNote(e.target.value)}
                />
              </div>
            </div>
            <div style={{ marginTop: '12px' }}>
              <label className={styles.label} htmlFor="cmsConsLead">Page Subtitle / Lead</label>
              <textarea
                id="cmsConsLead"
                className={styles.textarea}
                required
                value={consLead}
                onChange={(e) => setConsLead(e.target.value)}
              />
            </div>
            <div style={{ marginTop: '12px' }}>
              <label className={styles.label} htmlFor="cmsConsSub">Session Card Description</label>
              <textarea
                id="cmsConsSub"
                className={styles.textarea}
                required
                value={consSub}
                onChange={(e) => setConsSub(e.target.value)}
              />
            </div>
            <div style={{ marginTop: '12px' }}>
              <label className={styles.label} htmlFor="cmsConsDisc">Footer Disclaimer</label>
              <textarea
                id="cmsConsDisc"
                className={styles.textarea}
                value={consDisclaimer}
                onChange={(e) => setConsDisclaimer(e.target.value)}
              />
            </div>
          </form>

          {/* Consulting Topics */}
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>
                  Consulting Discussion Topics ({cmsData.consultingTopics.length})
                </h2>
                <p className={styles.cardSub}>Options shown in the booking form topic dropdown</p>
              </div>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => {
                  setEditingTopic(null);
                  setTopicLabel('');
                  setTopicModalOpen(true);
                }}
              >
                + Add Topic
              </Button>
            </div>
            <div className={styles.listStack}>
              {cmsData.consultingTopics.map((t, idx) => (
                <div key={t.id} className={styles.itemRow}>
                  <div className={styles.itemMain}>
                    <strong>
                      {idx + 1}. {t.label}
                    </strong>
                  </div>
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => {
                        setEditingTopic(t);
                        setTopicLabel(t.label);
                        setTopicModalOpen(true);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                      disabled={busy || cmsData.consultingTopics.length <= 1}
                      onClick={() =>
                        void runMutation(
                          () => adminCmsDeleteRow(accessToken, 'consulting_topics', t.id),
                          'Topic deleted.'
                        )
                      }
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Free Course Page Copy */}
          <form
            className={styles.card}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(
                () =>
                  adminCmsUpdateRow(accessToken, 'site_settings', 1, {
                    courses_page_title: courseTitle.trim(),
                    courses_page_lead: courseLead.trim(),
                    courses_section_title: courseSectionTitle.trim(),
                    courses_workbooks_label: courseWorkbooksLabel.trim(),
                    courses_locked_status_label: courseLockedLabel.trim(),
                  }).then(() => undefined),
                'Free Course page headings saved.'
              );
            }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Free Course Page Labels (/courses)</h2>
                <p className={styles.cardSub}>
                  Controls the page headings &amp; metadata bar (manage lessons in the Free Course tab)
                </p>
              </div>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Course Copy
              </Button>
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="cmsCrTitle">Default Page Title</label>
                <input
                  id="cmsCrTitle"
                  className={styles.input}
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsCrSecTitle">Curriculum Heading</label>
                <input
                  id="cmsCrSecTitle"
                  className={styles.input}
                  required
                  value={courseSectionTitle}
                  onChange={(e) => setCourseSectionTitle(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsCrWb">Workbooks Pill Copy</label>
                <input
                  id="cmsCrWb"
                  className={styles.input}
                  required
                  value={courseWorkbooksLabel}
                  onChange={(e) => setCourseWorkbooksLabel(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsCrLock">Locked Badge Fallback</label>
                <input
                  id="cmsCrLock"
                  className={styles.input}
                  required
                  value={courseLockedLabel}
                  onChange={(e) => setCourseLockedLabel(e.target.value)}
                />
              </div>
            </div>
            <div style={{ marginTop: '12px' }}>
              <label className={styles.label} htmlFor="cmsCrLead">Default Page Subtitle</label>
              <textarea
                id="cmsCrLead"
                className={styles.textarea}
                required
                value={courseLead}
                onChange={(e) => setCourseLead(e.target.value)}
              />
            </div>
          </form>
        </div>
      ) : null}

      {/* TAB 4: MENU, SOCIAL & FOOTER */}
      {subTab === 'navigation' ? (
        <div className={styles.sectionGrid}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Navigation Menu Labels &amp; Order</h2>
                <p className={styles.cardSub}>Controls desktop top bar &amp; mobile bottom navigation</p>
              </div>
            </div>
            <div className={styles.listStack}>
              {cmsData.navigationItems.map((nav) => (
                <div key={nav.id} className={styles.itemRow}>
                  <div className={styles.itemMain}>
                    <div className={styles.titleRow}>
                      <strong>{nav.label}</strong>
                      <StatusPill
                        label={nav.placement === 'desktop' ? 'desktop' : 'mobile'}
                        tone="amber"
                      />
                      <StatusPill
                        label={nav.publish_status}
                        tone={nav.publish_status === 'published' ? 'success' : 'brand'}
                      />
                    </div>
                    <span className={styles.metaText}>
                      Order: #{nav.sort_order} · Route: <code>{nav.route_path}</code>
                    </span>
                  </div>
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => {
                        setEditingNav(nav);
                        setNavLabel(nav.label);
                        setNavOrder(String(nav.sort_order));
                        setNavStatus(nav.publish_status);
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Header Social Links</h2>
                <p className={styles.cardSub}>YouTube and Instagram buttons in top header</p>
              </div>
            </div>
            <div className={styles.listStack}>
              {cmsData.socialLinks.map((sl) => (
                <div key={sl.id} className={styles.itemRow}>
                  <div className={styles.itemMain}>
                    <div className={styles.titleRow}>
                      <strong>{sl.label}</strong>
                      <StatusPill
                        label={sl.publish_status}
                        tone={sl.publish_status === 'published' ? 'success' : 'amber'}
                      />
                    </div>
                    <span className={styles.metaText}>
                      <code>{sl.href}</code>
                    </span>
                  </div>
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => {
                        setEditingSocialLink(sl);
                        setSlLabel(sl.label);
                        setSlHref(sl.href);
                        setSlStatus(sl.publish_status);
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <form
            className={styles.card}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(
                () =>
                  adminCmsUpdateRow(accessToken, 'site_settings', 1, {
                    brand_name: brandName.trim(),
                    footer_copyright_brand: footerBrand.trim(),
                    footer_location_text: footerLocation.trim(),
                    site_description: siteDescription.trim(),
                  }).then(() => undefined),
                'Brand & footer updated.'
              );
            }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Brand &amp; Footer Copy</h2>
                <p className={styles.cardSub}>Metadata description and footer note</p>
              </div>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Footer
              </Button>
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="cmsBrandName">Brand Name</label>
                <input
                  id="cmsBrandName"
                  className={styles.input}
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsFooterBrand">Footer Copyright Name</label>
                <input
                  id="cmsFooterBrand"
                  className={styles.input}
                  required
                  value={footerBrand}
                  onChange={(e) => setFooterBrand(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsFooterLoc">Footer Location Note</label>
                <input
                  id="cmsFooterLoc"
                  className={styles.input}
                  required
                  value={footerLocation}
                  onChange={(e) => setFooterLocation(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cmsSiteDesc">Meta Description</label>
                <input
                  id="cmsSiteDesc"
                  className={styles.input}
                  required
                  value={siteDescription}
                  onChange={(e) => setSiteDescription(e.target.value)}
                />
              </div>
            </div>
          </form>
        </div>
      ) : null}

      {/* MODALS (Bottom-to-Top Mobile Sheet + Centered Desktop Dialog) */}
      {productModalOpen ? (
        <CmsModal
          title={editingProduct ? `Edit Product: ${editingProduct.name}` : 'Add New Product'}
          subtitle="Appears under My Products on the homepage"
          onClose={() => setProductModalOpen(false)}
        >
          <form className={styles.modalForm} onSubmit={(e) => void handleSaveProduct(e)}>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="prName">Product Name</label>
                <input
                  id="prName"
                  className={styles.input}
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="prSlug">Slug</label>
                <input
                  id="prSlug"
                  className={styles.input}
                  placeholder="auto-generated"
                  value={pSlug}
                  onChange={(e) => setPSlug(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className={styles.label} htmlFor="prDesc">Description</label>
              <textarea
                id="prDesc"
                className={styles.textarea}
                required
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
              />
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="prStatLabel">Status Text</label>
                <input
                  id="prStatLabel"
                  className={styles.input}
                  required
                  value={pStatusLabel}
                  onChange={(e) => setPStatusLabel(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="prStatTone">Status Accent</label>
                <select
                  id="prStatTone"
                  className={styles.select}
                  value={pStatusTone}
                  onChange={(e) => setPStatusTone(e.target.value as 'brand' | 'neutral')}
                >
                  <option value="brand">Red Highlight (Active / Building)</option>
                  <option value="neutral">Neutral Muted</option>
                </select>
              </div>
              <div>
                <label className={styles.label} htmlFor="prAsset">Artwork Media Asset</label>
                <select
                  id="prAsset"
                  className={styles.select}
                  value={pAssetId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setPAssetId(nextId);
                    const picked = nextId ? mediaMap.get(Number(nextId)) : null;
                    if (picked?.public_url) setPImgUrl(picked.public_url);
                    if (picked?.alt_text && !pImgAlt) setPImgAlt(picked.alt_text);
                  }}
                >
                  <option value="">Custom Image URL</option>
                  {mediaAssets.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.asset_name} ({m.category})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={styles.label} htmlFor="prPub">Visibility</label>
                <select
                  id="prPub"
                  className={styles.select}
                  value={pPubStatus}
                  onChange={(e) => setPPubStatus(e.target.value as CmsPublishStatus)}
                >
                  <option value="published">Published (Visible)</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
            </div>
            <div>
              <label className={styles.label} htmlFor="prImgUrl">Image URL</label>
              <input
                id="prImgUrl"
                className={styles.input}
                required
                value={pImgUrl}
                onChange={(e) => setPImgUrl(e.target.value)}
              />
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="prCtaLabel">Button Text (optional)</label>
                <input
                  id="prCtaLabel"
                  className={styles.input}
                  placeholder="e.g. Try now"
                  value={pCtaLabel}
                  onChange={(e) => setPCtaLabel(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="prCtaHref">Button URL (optional)</label>
                <input
                  id="prCtaHref"
                  className={styles.input}
                  placeholder="https://..."
                  value={pCtaHref}
                  onChange={(e) => setPCtaHref(e.target.value)}
                />
              </div>
            </div>
            <label className={styles.checkLabel}>
              <input
                type="checkbox"
                checked={pLightTile}
                onChange={(e) => setPLightTile(e.target.checked)}
              />
              <span>Use white background tile behind artwork</span>
            </label>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setProductModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Saving...' : editingProduct ? 'Save Product' : 'Create Product'}
              </Button>
            </div>
          </form>
        </CmsModal>
      ) : null}

      {confirmDeleteProduct ? (
        <CmsModal
          title="Delete Product?"
          subtitle={`Remove "${confirmDeleteProduct.name}" from My Products?`}
          onClose={() => setConfirmDeleteProduct(null)}
        >
          <div className={styles.modalActions}>
            <Button variant="secondary" onClick={() => setConfirmDeleteProduct(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={() =>
                void runMutation(async () => {
                  const id = confirmDeleteProduct.id;
                  setConfirmDeleteProduct(null);
                  await adminCmsDeleteRow(accessToken, 'products', id);
                }, 'Product deleted.')
              }
            >
              Confirm Delete
            </Button>
          </div>
        </CmsModal>
      ) : null}

      {editingBenefit ? (
        <CmsModal
          title="Edit Hero Trust Item"
          subtitle={`Benefit key: ${editingBenefit.benefit_key}`}
          onClose={() => setEditingBenefit(null)}
        >
          <form
            className={styles.modalForm}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(async () => {
                await adminCmsUpdateRow(accessToken, 'hero_trust_benefits', editingBenefit.id, {
                  line_1: bLine1.trim(),
                  line_2: bLine2.trim(),
                  publish_status: bStatus,
                  is_active: bStatus === 'published',
                  icon_asset_id: bIconAssetId ? Number(bIconAssetId) : null,
                });
                setEditingBenefit(null);
              }, 'Hero trust item updated.');
            }}
          >
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="hbL1">Line 1</label>
                <input
                  id="hbL1"
                  className={styles.input}
                  required
                  value={bLine1}
                  onChange={(e) => setBLine1(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="hbL2">Line 2</label>
                <input
                  id="hbL2"
                  className={styles.input}
                  required
                  value={bLine2}
                  onChange={(e) => setBLine2(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="hbStat">Visibility</label>
                <select
                  id="hbStat"
                  className={styles.select}
                  value={bStatus}
                  onChange={(e) => setBStatus(e.target.value as CmsPublishStatus)}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
              <div>
                <label className={styles.label} htmlFor="hbIcon">SVG Asset (optional)</label>
                <select
                  id="hbIcon"
                  className={styles.select}
                  value={bIconAssetId}
                  onChange={(e) => setBIconAssetId(e.target.value)}
                >
                  <option value="">Built-in vector icon</option>
                  {mediaAssets.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.asset_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setEditingBenefit(null)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Item
              </Button>
            </div>
          </form>
        </CmsModal>
      ) : null}

      {editingStage ? (
        <CmsModal
          title={`Edit Stage #${editingStage.step_number}`}
          subtitle="How I Work process step"
          onClose={() => setEditingStage(null)}
        >
          <form
            className={styles.modalForm}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(async () => {
                await adminCmsUpdateRow(accessToken, 'work_process_stages', editingStage.id, {
                  title: sTitle.trim(),
                  description: sDesc.trim(),
                  publish_status: sPubStatus,
                  is_active: sPubStatus === 'published',
                });
                setEditingStage(null);
              }, 'Process stage updated.');
            }}
          >
            <div>
              <label className={styles.label} htmlFor="stTitle">Stage Title</label>
              <input
                id="stTitle"
                className={styles.input}
                required
                value={sTitle}
                onChange={(e) => setSTitle(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="stDesc">Description</label>
              <textarea
                id="stDesc"
                className={styles.textarea}
                required
                value={sDesc}
                onChange={(e) => setSDesc(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="stStat">Visibility</label>
              <select
                id="stStat"
                className={styles.select}
                value={sPubStatus}
                onChange={(e) => setSPubStatus(e.target.value as CmsPublishStatus)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </div>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setEditingStage(null)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Stage
              </Button>
            </div>
          </form>
        </CmsModal>
      ) : null}

      {bioModalOpen ? (
        <CmsModal
          title={editingBio ? 'Edit Biography Paragraph' : 'Add Biography Paragraph'}
          subtitle="Shown on About Me (/about)"
          onClose={() => setBioModalOpen(false)}
        >
          <form className={styles.modalForm} onSubmit={(e) => void handleSaveBio(e)}>
            <div>
              <label className={styles.label} htmlFor="bioTxt">Paragraph Text</label>
              <textarea
                id="bioTxt"
                className={styles.textarea}
                required
                rows={5}
                value={bioBody}
                onChange={(e) => setBioBody(e.target.value)}
              />
            </div>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setBioModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Saving...' : 'Save Paragraph'}
              </Button>
            </div>
          </form>
        </CmsModal>
      ) : null}

      {editingFounderSocial ? (
        <CmsModal
          title={`Edit Link: ${editingFounderSocial.platform_key}`}
          subtitle="Shown on About Me (/about)"
          onClose={() => setEditingFounderSocial(null)}
        >
          <form
            className={styles.modalForm}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(async () => {
                await adminCmsUpdateRow(
                  accessToken,
                  'founder_social_profiles',
                  editingFounderSocial.id,
                  {
                    title: fsTitle.trim(),
                    subtitle: fsSubtitle.trim(),
                    href: fsHref.trim(),
                    publish_status: fsStatus,
                    is_active: fsStatus === 'published',
                  }
                );
                setEditingFounderSocial(null);
              }, 'Founder social link updated.');
            }}
          >
            <div>
              <label className={styles.label} htmlFor="fsTitle">Card Title</label>
              <input
                id="fsTitle"
                className={styles.input}
                required
                value={fsTitle}
                onChange={(e) => setFsTitle(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="fsSub">Subtitle</label>
              <input
                id="fsSub"
                className={styles.input}
                required
                value={fsSubtitle}
                onChange={(e) => setFsSubtitle(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="fsHref">URL (https://...)</label>
              <input
                id="fsHref"
                type="url"
                className={styles.input}
                required
                value={fsHref}
                onChange={(e) => setFsHref(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="fsPub">Visibility</label>
              <select
                id="fsPub"
                className={styles.select}
                value={fsStatus}
                onChange={(e) => setFsStatus(e.target.value as CmsPublishStatus)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </div>
            <div className={styles.modalActions}>
              <Button
                variant="secondary"
                type="button"
                onClick={() => setEditingFounderSocial(null)}
              >
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Link
              </Button>
            </div>
          </form>
        </CmsModal>
      ) : null}

      {topicModalOpen ? (
        <CmsModal
          title={editingTopic ? 'Edit Consulting Topic' : 'Add Consulting Topic'}
          subtitle="Displayed in the 1-on-1 booking topic dropdown"
          onClose={() => setTopicModalOpen(false)}
        >
          <form
            className={styles.modalForm}
            onSubmit={(e) => {
              e.preventDefault();
              const nextOrder =
                editingTopic?.sort_order ??
                Math.max(0, ...cmsData.consultingTopics.map((t) => t.sort_order)) + 1;
              void runMutation(async () => {
                if (editingTopic) {
                  await adminCmsUpdateRow(accessToken, 'consulting_topics', editingTopic.id, {
                    label: topicLabel.trim(),
                  });
                } else {
                  await adminCmsUpsertRow(accessToken, 'consulting_topics', {
                    label: topicLabel.trim(),
                    sort_order: nextOrder,
                    is_active: true,
                  });
                }
                setTopicModalOpen(false);
                setEditingTopic(null);
              }, editingTopic ? 'Topic updated.' : 'Topic added.');
            }}
          >
            <div>
              <label className={styles.label} htmlFor="tpLbl">Topic Label</label>
              <input
                id="tpLbl"
                className={styles.input}
                required
                value={topicLabel}
                onChange={(e) => setTopicLabel(e.target.value)}
              />
            </div>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setTopicModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Topic
              </Button>
            </div>
          </form>
        </CmsModal>
      ) : null}

      {editingNav ? (
        <CmsModal
          title={`Edit Menu Item (${editingNav.placement})`}
          subtitle={`Route: ${editingNav.route_path}`}
          onClose={() => setEditingNav(null)}
        >
          <form
            className={styles.modalForm}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(async () => {
                await adminCmsUpdateRow(accessToken, 'navigation_items', editingNav.id, {
                  label: navLabel.trim(),
                  sort_order: Math.max(1, Number(navOrder) || 1),
                  publish_status: navStatus,
                  is_active: navStatus === 'published',
                });
                setEditingNav(null);
              }, 'Menu item updated.');
            }}
          >
            <div>
              <label className={styles.label} htmlFor="nvLbl">Label</label>
              <input
                id="nvLbl"
                className={styles.input}
                required
                value={navLabel}
                onChange={(e) => setNavLabel(e.target.value)}
              />
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="nvOrd">Position Order</label>
                <input
                  id="nvOrd"
                  type="number"
                  min={1}
                  className={styles.input}
                  required
                  value={navOrder}
                  onChange={(e) => setNavOrder(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="nvStat">Visibility</label>
                <select
                  id="nvStat"
                  className={styles.select}
                  value={navStatus}
                  onChange={(e) => setNavStatus(e.target.value as CmsPublishStatus)}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
            </div>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setEditingNav(null)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Menu Item
              </Button>
            </div>
          </form>
        </CmsModal>
      ) : null}

      {editingSocialLink ? (
        <CmsModal
          title={`Edit Header Link: ${editingSocialLink.platform_key}`}
          onClose={() => setEditingSocialLink(null)}
        >
          <form
            className={styles.modalForm}
            onSubmit={(e) => {
              e.preventDefault();
              void runMutation(async () => {
                await adminCmsUpdateRow(accessToken, 'social_links', editingSocialLink.id, {
                  label: slLabel.trim(),
                  href: slHref.trim(),
                  publish_status: slStatus,
                  is_active: slStatus === 'published',
                });
                setEditingSocialLink(null);
              }, 'Social link updated.');
            }}
          >
            <div>
              <label className={styles.label} htmlFor="slLbl">Label</label>
              <input
                id="slLbl"
                className={styles.input}
                required
                value={slLabel}
                onChange={(e) => setSlLabel(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="slHref">URL (https://...)</label>
              <input
                id="slHref"
                type="url"
                className={styles.input}
                required
                value={slHref}
                onChange={(e) => setSlHref(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="slPub">Visibility</label>
              <select
                id="slPub"
                className={styles.select}
                value={slStatus}
                onChange={(e) => setSlStatus(e.target.value as CmsPublishStatus)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </div>
            <div className={styles.modalActions}>
              <Button
                variant="secondary"
                type="button"
                onClick={() => setEditingSocialLink(null)}
              >
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                Save Link
              </Button>
            </div>
          </form>
        </CmsModal>
      ) : null}
    </div>
  );
}
