'use strict';

/**
 * Seed script for ONLY `search_modal` on existing `api::common.common` entries
 * across both `en-IN` and `en-US` locales.
 *
 * Does NOT modify `header_menu`, `footer_menu`, `form_schema`, `emails`,
 * `head_script`, or `body_script`, and skips any locale without an existing entry.
 *
 * Usage (from project root, after `npm run build`):
 *   node scripts/seed-common-search-modal.js
 *   node scripts/seed-common-search-modal.js --export
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://vqcapitalpartners.vercel.app';
const LOCALES = ['en-IN', 'en-US'];
const EXPORT_JSON = process.argv.includes('--export');

const MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

async function ensureMedia(app, tempDir, urlPath) {
  if (!urlPath) return null;
  const fullUrl = urlPath.startsWith('http') ? urlPath : `${SITE_ORIGIN}${urlPath}`;
  const fileName = path.basename(urlPath);

  const existing = await app.db.query('plugin::upload.file').findOne({ where: { name: fileName } });
  if (existing) {
    return existing.id;
  }

  const res = await fetch(fullUrl);
  if (!res.ok) {
    throw new Error(`Failed to download ${fullUrl}: HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const dest = path.join(tempDir, fileName);
  fs.writeFileSync(dest, buf);

  const [uploaded] = await app.plugin('upload').service('upload').upload({
    data: { fileInfo: { name: fileName, alternativeText: fileName } },
    files: {
      filepath: dest,
      originalFilename: fileName,
      mimetype: MIME_TYPES[path.extname(fileName).toLowerCase()] || 'image/png',
      size: buf.length,
    },
  });
  console.log(`[seed-common-search-modal] Uploaded ${fileName} -> id=${uploaded.id}`);
  return uploaded.id;
}

function buildSearchModalData(hitachiImgId, stillFlyingImgId) {
  return {
    placeholder: 'Search VQ Capital Partners',
    suggested_heading: 'Suggested searches',
    quick_links_heading: 'Quick links',
    suggested_searches: [
      {
        category: 'Case studies',
        title: 'Hitachi Energy: Powering the energy transition.',
        ...(hitachiImgId ? { image: hitachiImgId } : {}),
        link: '/hitachi-energy-case-study',
        is_external: false,
      },
      {
        category: 'Research papers',
        title: 'Still Flying High',
        ...(stillFlyingImgId ? { image: stillFlyingImgId } : {}),
        link: 'https://www.valuequest.in/still-flying-high/',
        is_external: true,
      },
    ],
    quick_links: [
      {
        name: 'Investment philosophy',
        label: null,
        link: '/investment-philosophy',
        is_external: false,
        is_downloadable: false,
      },
      {
        name: 'Investment vehicles',
        label: null,
        link: '/investment-vehicles',
        is_external: false,
        is_downloadable: false,
      },
      {
        name: 'Leadership',
        label: null,
        link: '/leadership',
        is_external: false,
        is_downloadable: false,
      },
      {
        name: 'Contact',
        label: null,
        link: '/contact',
        is_external: false,
        is_downloadable: false,
      },
    ],
  };
}

async function run() {
  process.chdir(PROJECT_ROOT);
  require('dotenv').config({ path: path.join(PROJECT_ROOT, '.env') });

  if (!fs.existsSync(path.join(PROJECT_ROOT, 'dist/config/database.js'))) {
    throw new Error('dist/ not built. Run `npm run build` first.');
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vq-search-modal-'));
  let app;

  try {
    const { createStrapi } = require('@strapi/strapi');
    app = await createStrapi({ distDir: './dist' }).load();

    const [hitachiImgId, stillFlyingImgId] = await Promise.all([
      ensureMedia(app, tempDir, '/vq-public-markets-grid-hero-v2.png'),
      ensureMedia(app, tempDir, '/vq-still-flying-high-nov-2026.png'),
    ]);

    const searchModalData = buildSearchModalData(hitachiImgId, stillFlyingImgId);

    for (const locale of LOCALES) {
      const existing =
        (await app.documents('api::common.common').findFirst({ status: 'published', locale })) ||
        (await app.documents('api::common.common').findFirst({ locale }));

      if (existing) {
        const updated = await app.documents('api::common.common').update({
          documentId: existing.documentId,
          locale,
          data: {
            search_modal: searchModalData,
          },
          status: 'published',
        });

        console.log(
          `[seed-common-search-modal] Updated & published search_modal for ${locale} (documentId=${updated.documentId})`
        );
        continue;
      }

      // Single Type doesn't exist for this locale yet: attach localization to existing documentId if any, else create.
      const anyLocaleDoc =
        (await app.documents('api::common.common').findFirst({ status: 'published' })) ||
        (await app.documents('api::common.common').findFirst());

      if (anyLocaleDoc) {
        const createdLocale = await app.documents('api::common.common').update({
          documentId: anyLocaleDoc.documentId,
          locale,
          data: {
            search_modal: searchModalData,
          },
          status: 'published',
        });
        console.log(
          `[seed-common-search-modal] Created localization & published search_modal for ${locale} (documentId=${createdLocale.documentId})`
        );
      } else {
        const created = await app.documents('api::common.common').create({
          locale,
          data: {
            search_modal: searchModalData,
          },
          status: 'published',
        });
        console.log(
          `[seed-common-search-modal] Created & published Common with search_modal for ${locale} (documentId=${created.documentId})`
        );
      }
    }

    if (EXPORT_JSON) {
      const { syncJSON } = require(path.join(PROJECT_ROOT, 'src/workers/upload-s3'));
      const res = await syncJSON('api::common.common');
      console.log('[seed-common-search-modal] Export common.json:', res.status, res.message);
    }
  } finally {
    if (app) {
      await app.destroy();
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed-common-search-modal] Failed:', err);
    process.exit(1);
  });
