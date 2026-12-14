/**
 * Build From BASE — Idempotent Supabase Storage Upload & Activation Script
 *
 * Usage (in terminal with founder's service role key, NEVER committed or stored):
 *   $env:SUPABASE_URL="https://qoizqgeidjzdnoqxmrvk.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>"
 *   node scripts/upload-storage-assets.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (process.env.SUPABASE_URL || 'https://qoizqgeidjzdnoqxmrvk.supabase.co').trim();
const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!serviceRoleKey || serviceRoleKey.includes('<')) {
  console.error(
    'ERROR: Missing or placeholder SUPABASE_SERVICE_ROLE_KEY. Copy your Secret key (sb_secret_...) or legacy service_role JWT from Supabase Dashboard -> Project Settings -> API Keys.'
  );
  process.exit(1);
}

if (serviceRoleKey.startsWith('sb_publishable_')) {
  console.error(
    'ERROR: You provided a publishable (anon) key. Storage uploads require your Secret key (sb_secret_...) or legacy service_role key.'
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const ASSET_MANIFEST = [
  {
    slug: 'bfb-logo',
    file: 'src/assets/bfb-logo.png',
    bucket: 'brand-assets',
    storagePath: 'logos/bfb-logo.png',
    contentType: 'image/png',
  },
  {
    slug: 'hero-phone',
    file: 'src/assets/hero-phone.png',
    bucket: 'interface-assets',
    storagePath: 'hero/hero-phone.png',
    contentType: 'image/png',
  },
  {
    slug: 'product-build-from-base',
    file: 'src/assets/product-bfb.png',
    bucket: 'product-assets',
    storagePath: 'build-from-base/app-icon.png',
    contentType: 'image/png',
  },
  {
    slug: 'product-camera-app',
    file: 'src/assets/product-camera.png',
    bucket: 'product-assets',
    storagePath: 'camera-app/app-icon.png',
    contentType: 'image/png',
  },
  {
    slug: 'product-vethalam',
    file: 'src/assets/product-vethalam.webp',
    bucket: 'product-assets',
    storagePath: 'vethalam/app-icon.webp',
    contentType: 'image/webp',
  },
  {
    slug: 'founder-raji-portrait',
    file: 'src/assets/founder-raji.png',
    bucket: 'founder-assets',
    storagePath: 'portraits/founder-raji.png',
    contentType: 'image/png',
  },
  {
    slug: 'icon-social-youtube',
    file: 'scripts/svg-assets/brand-assets/social-icons/youtube.svg',
    bucket: 'brand-assets',
    storagePath: 'social-icons/youtube.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-social-instagram',
    file: 'scripts/svg-assets/brand-assets/social-icons/instagram.svg',
    bucket: 'brand-assets',
    storagePath: 'social-icons/instagram.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-founder-portfolio',
    file: 'scripts/svg-assets/interface-assets/social-icons/portfolio.svg',
    bucket: 'interface-assets',
    storagePath: 'social-icons/portfolio.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-founder-linkedin',
    file: 'scripts/svg-assets/interface-assets/social-icons/linkedin.svg',
    bucket: 'interface-assets',
    storagePath: 'social-icons/linkedin.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-founder-instagram',
    file: 'scripts/svg-assets/interface-assets/social-icons/instagram-outline.svg',
    bucket: 'interface-assets',
    storagePath: 'social-icons/instagram-outline.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-trust-free',
    file: 'scripts/svg-assets/interface-assets/trust-icons/free.svg',
    bucket: 'interface-assets',
    storagePath: 'trust-icons/free.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-trust-no-login',
    file: 'scripts/svg-assets/interface-assets/trust-icons/no-login.svg',
    bucket: 'interface-assets',
    storagePath: 'trust-icons/no-login.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-trust-track-progress',
    file: 'scripts/svg-assets/interface-assets/trust-icons/track-progress.svg',
    bucket: 'interface-assets',
    storagePath: 'trust-icons/track-progress.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-process-discover',
    file: 'scripts/svg-assets/interface-assets/process-icons/discover.svg',
    bucket: 'interface-assets',
    storagePath: 'process-icons/discover.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-process-define',
    file: 'scripts/svg-assets/interface-assets/process-icons/define.svg',
    bucket: 'interface-assets',
    storagePath: 'process-icons/define.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-process-design',
    file: 'scripts/svg-assets/interface-assets/process-icons/design.svg',
    bucket: 'interface-assets',
    storagePath: 'process-icons/design.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-process-demo',
    file: 'scripts/svg-assets/interface-assets/process-icons/demo.svg',
    bucket: 'interface-assets',
    storagePath: 'process-icons/demo.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-process-development',
    file: 'scripts/svg-assets/interface-assets/process-icons/development.svg',
    bucket: 'interface-assets',
    storagePath: 'process-icons/development.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-process-delivery',
    file: 'scripts/svg-assets/interface-assets/process-icons/delivery.svg',
    bucket: 'interface-assets',
    storagePath: 'process-icons/delivery.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-nav-home',
    file: 'scripts/svg-assets/interface-assets/nav-icons/home.svg',
    bucket: 'interface-assets',
    storagePath: 'nav-icons/home.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-nav-consulting',
    file: 'scripts/svg-assets/interface-assets/nav-icons/consulting.svg',
    bucket: 'interface-assets',
    storagePath: 'nav-icons/consulting.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-nav-courses',
    file: 'scripts/svg-assets/interface-assets/nav-icons/courses.svg',
    bucket: 'interface-assets',
    storagePath: 'nav-icons/courses.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-nav-about',
    file: 'scripts/svg-assets/interface-assets/nav-icons/about.svg',
    bucket: 'interface-assets',
    storagePath: 'nav-icons/about.svg',
    contentType: 'image/svg+xml',
  },
  {
    slug: 'icon-ui-lock',
    file: 'scripts/svg-assets/interface-assets/ui-icons/lock.svg',
    bucket: 'interface-assets',
    storagePath: 'ui-icons/lock.svg',
    contentType: 'image/svg+xml',
  },
];

const results = [];

let step = 0;
for (const item of ASSET_MANIFEST) {
  step += 1;
  const absPath = path.resolve(item.file);
  const bytes = fs.readFileSync(absPath);

  const { error: uploadError } = await supabase.storage
    .from(item.bucket)
    .upload(item.storagePath, bytes, {
      contentType: item.contentType,
      upsert: true,
      cacheControl: '31536000',
    });

  if (uploadError) {
    throw new Error(`Upload failed at [${step}/${ASSET_MANIFEST.length}] ${item.slug}: ${uploadError.message}`);
  }

  const { data: pub } = supabase.storage.from(item.bucket).getPublicUrl(item.storagePath);
  const verifyRes = await fetch(pub.publicUrl, { method: 'HEAD' });
  if (!verifyRes.ok) {
    throw new Error(`Public URL verification failed (${verifyRes.status}) for ${pub.publicUrl}`);
  }

  const servedType = verifyRes.headers.get('content-type') || '';
  if (!servedType.includes(item.contentType.split('/')[1])) {
    throw new Error(
      `Unexpected content-type '${servedType}' for ${pub.publicUrl} (expected ${item.contentType})`
    );
  }

  console.log(`[${step}/${ASSET_MANIFEST.length}] OK (${verifyRes.status}) -> ${item.bucket}/${item.storagePath}`);
  results.push({
    slug: item.slug,
    bucket: item.bucket,
    publicUrl: pub.publicUrl,
    contentType: servedType,
    status: verifyRes.status,
  });
}

// Activate verified Storage URLs and switch ui_copy.mediaBaseMode to 'supabase_storage'
const urlBySlug = Object.fromEntries(results.map((r) => [r.slug, r.publicUrl]));

const { data: currentSettings, error: readSettingsErr } = await supabase
  .from('site_settings')
  .select('ui_copy')
  .eq('id', 1)
  .single();

if (readSettingsErr) {
  throw new Error(`Failed reading site_settings: ${readSettingsErr.message}`);
}

const nextUiCopy = {
  ...(currentSettings?.ui_copy || {}),
  mediaBaseMode: 'supabase_storage',
};

const updates = [
  supabase
    .from('site_settings')
    .update({
      logo_url: urlBySlug['bfb-logo'],
      hero_image_url: urlBySlug['hero-phone'],
      ui_copy: nextUiCopy,
    })
    .eq('id', 1),
  supabase
    .from('products')
    .update({ image_url: urlBySlug['product-build-from-base'] })
    .eq('slug', 'build-from-base'),
  supabase
    .from('products')
    .update({ image_url: urlBySlug['product-camera-app'] })
    .eq('slug', 'camera-app'),
  supabase
    .from('products')
    .update({ image_url: urlBySlug['product-vethalam'] })
    .eq('slug', 'vethalam'),
  supabase
    .from('founder_profile')
    .update({ portrait_url: urlBySlug['founder-raji-portrait'] })
    .eq('id', 1),
];

const updateResults = await Promise.all(updates);
for (const res of updateResults) {
  if (res.error) {
    throw new Error(`Failed updating CMS URLs: ${res.error.message}`);
  }
}

console.log(JSON.stringify({ uploadedCount: results.length, activatedStorageUrls: true, results }, null, 2));
