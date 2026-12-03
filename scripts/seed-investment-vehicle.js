'use strict';

/**
 * Seed script for `api::investment-vehicle.investment-vehicle` (Single Type) + SEO media.
 *
 * Usage (from project root, after `npm run build`):
 *   node scripts/seed-investment-vehicle.js            # Create & publish if empty
 *   node scripts/seed-investment-vehicle.js --force    # Overwrite/update & publish
 *   node scripts/seed-investment-vehicle.js --export   # Also export public/uploads/data/investment-vehicle.json
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const FORCE = process.argv.includes('--force');
const EXPORT_JSON = process.argv.includes('--export');

const SOCIAL_IMAGE_URL = 'https://wondrous-sawine-0270e5.netlify.app/vq-social-preview.png';
const SOCIAL_IMAGE_NAME = 'vq-social-preview.png';

async function ensureSocialMedia(app, tempDir) {
  const existing = await app.db.query('plugin::upload.file').findOne({
    where: { name: SOCIAL_IMAGE_NAME },
  });
  if (existing) return existing.id;

  try {
    const res = await fetch(SOCIAL_IMAGE_URL);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const dest = path.join(tempDir, SOCIAL_IMAGE_NAME);
    fs.writeFileSync(dest, buf);
    const [uploaded] = await app.plugin('upload').service('upload').upload({
      data: { fileInfo: { name: SOCIAL_IMAGE_NAME, alternativeText: SOCIAL_IMAGE_NAME } },
      files: {
        filepath: dest,
        originalFilename: SOCIAL_IMAGE_NAME,
        mimetype: 'image/png',
        size: buf.length,
      },
    });
    return uploaded.id;
  } catch (err) {
    console.warn('[seed-investment-vehicle] Social image upload skipped:', err.message);
    return null;
  }
}

function linkCard(name, href) {
  return {
    name,
    description: null,
    button: {
      buttonText: name,
      type: 'Internal',
      buttonType: 'Primary',
      buttonLink: href,
    },
  };
}

function buildData(socialId) {
  return {
    name: 'Investment vehicles.',
    description:
      'The investment proposition comes first. The vehicle determines how an investor can access it.',
    seo: {
      metaTitle: 'VQ Capital Partners — Independent investment thinking',
      metaDescription:
        'VQ Capital Partners studies structural change before selecting the businesses best placed to capture and compound its value.',
      metaRobots: 'noindex, nofollow',
      metaViewport: 'width=device-width, initial-scale=1',
      ...(socialId ? { metaImage: socialId } : {}),
      metaSocial: [
        {
          socialNetwork: 'Facebook',
          title: 'VQ Capital Partners — Independent investment thinking',
          description:
            'VQ Capital Partners studies structural change before selecting the businesses best placed to capture and compound its value.',
          ...(socialId ? { image: socialId } : {}),
        },
        {
          socialNetwork: 'Twitter',
          title: 'VQ Capital Partners — Independent investment thinking',
          description:
            'VQ Capital Partners studies structural change before selecting the businesses best placed to capture and compound its value.',
          ...(socialId ? { image: socialId } : {}),
        },
      ],
    },
    content: [
      {
        __component: 'common.grouped-section',
        label: 'Public Markets',
        name: 'Long-only Indian equity, expressed through distinct mandates.',
        description:
          'The Public Markets platform combines concentrated PMS strategies, Category III AIFs, global access through GIFT City and bespoke institutional mandates. Each expression begins with the same top-down and bottom-up research sequence.',
        button: {
          buttonText: 'Explore the Public Markets platform',
          type: 'Internal',
          buttonType: 'Primary',
          buttonLink: '/public-markets',
        },
        groups: [
          {
            name: 'Portfolio Management Services (SMA)',
            items: [
              linkCard('Growth Strategy', '/vq-growth'),
              linkCard('Platinum Strategy', '/vq-platinum'),
            ],
          },
          {
            name: 'Alternative Investment Funds (AIFs)',
            items: [
              linkCard('FasterCAP Funds I & II', '/fastercap'),
              linkCard('India Inflexion Fund', '/india-inflexion'),
            ],
          },
          {
            name: 'OFF-SHORE FUNDS',
            items: [
              linkCard('India GIFT Fund', '/india-gift'),
              linkCard('SCALE II Offshore Fund', '/scale-ii-offshore-fund'),
            ],
          },
        ],
      },
      {
        __component: 'common.main-section',
        label: 'Private equity',
        name: 'Growth and late-stage private equity.',
        description:
          'The private equity platform invests after the business model and unit economics are visible, then works with companies through growth, institutionalisation and the path toward liquidity or Public Markets.',
        button: {
          buttonText: 'Explore the Private Equity Platform',
          type: 'Internal',
          buttonType: 'Primary',
          buttonLink: '/private-equity',
        },
        list_items: [
          { name: 'SCALE Funds I & II', description: null },
          { name: 'Tristar Fund', description: null },
        ],
      },
      {
        __component: 'common.bottom-link',
        name: 'continue',
        button: {
          buttonText: 'Contact us',
          type: 'Internal',
          buttonType: 'Primary',
          buttonLink: '/contact',
        },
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

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vq-seed-vehicle-'));
  let app;

  try {
    const { createStrapi } = require('@strapi/strapi');
    app = await createStrapi({ distDir: './dist' }).load();

    const socialId = await ensureSocialMedia(app, tempDir);
    const data = buildData(socialId);

    const existing = await app
      .documents('api::investment-vehicle.investment-vehicle')
      .findFirst({ status: 'published' });

    if (existing && !FORCE) {
      console.log(
        `[seed-investment-vehicle] Already published (documentId=${existing.documentId}). Pass --force to overwrite.`
      );
    } else if (existing && FORCE) {
      const updated = await app
        .documents('api::investment-vehicle.investment-vehicle')
        .update({
          documentId: existing.documentId,
          data,
          status: 'published',
        });
      console.log(`[seed-investment-vehicle] Updated & published (documentId=${updated.documentId})`);
    } else {
      const created = await app
        .documents('api::investment-vehicle.investment-vehicle')
        .create({
          data,
          status: 'published',
        });
      console.log(`[seed-investment-vehicle] Created & published (documentId=${created.documentId})`);
    }

    if (EXPORT_JSON) {
      const { syncJSON } = require(path.join(PROJECT_ROOT, 'src/workers/upload-s3'));
      const res = await syncJSON('api::investment-vehicle.investment-vehicle');
      console.log('[seed-investment-vehicle] Export JSON:', res.status, res.message);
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
    console.error('[seed-investment-vehicle] Failed:', err);
    process.exit(1);
  });
