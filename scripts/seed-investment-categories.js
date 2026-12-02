'use strict';

/**
 * Seed script for `api::investment-category.investment-category` (Collection Type:
 *   - public-markets
 *   - private-equity
 * ) + Media Library assets.
 *
 * Usage (from project root, after `npm run build`):
 *   node scripts/seed-investment-categories.js            # Create & publish missing entries
 *   node scripts/seed-investment-categories.js --force    # Overwrite/update & publish both
 *   node scripts/seed-investment-categories.js --export   # Also export public/uploads/data/investment-categories.json
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://vqcapitalpartners.vercel.app';
const FORCE = process.argv.includes('--force');
const EXPORT_JSON = process.argv.includes('--export');

const MEDIA_FILES = [
  { key: 'pmDark', url: `${SITE_ORIGIN}/moodboard/public-markets-towers-dark.webp`, name: 'public-markets-towers-dark.webp', mime: 'image/webp' },
  { key: 'pmLight', url: `${SITE_ORIGIN}/moodboard/public-markets-towers.png`, name: 'public-markets-towers.png', mime: 'image/png' },
  { key: 'peDark', url: `${SITE_ORIGIN}/moodboard/private-equity-hangar-dark.webp`, name: 'private-equity-hangar-dark.webp', mime: 'image/webp' },
  { key: 'peLight', url: `${SITE_ORIGIN}/moodboard/private-equity-aircraft-light.webp`, name: 'private-equity-aircraft-light.webp', mime: 'image/webp' },
  { key: 'waaree', url: `${SITE_ORIGIN}/portfolio/waaree.png`, name: 'portfolio-waaree.png', mime: 'image/png' },
  { key: 'hiq', url: `${SITE_ORIGIN}/portfolio/hiq.png`, name: 'portfolio-hiq.png', mime: 'image/png' },
  { key: 'rangsons', url: `${SITE_ORIGIN}/portfolio/rangsons.png`, name: 'portfolio-rangsons.png', mime: 'image/png' },
  { key: 'coreel', url: `${SITE_ORIGIN}/portfolio/coreel.png`, name: 'portfolio-coreel.png', mime: 'image/png' },
  { key: 'unimech', url: `${SITE_ORIGIN}/portfolio/unimech.png`, name: 'portfolio-unimech.png', mime: 'image/png' },
  { key: 'stillFlying', url: `${SITE_ORIGIN}/vq-still-flying-high-nov-2026.png`, name: 'vq-still-flying-high-nov-2026.png', mime: 'image/png' },
  { key: 'indiaAi', url: `${SITE_ORIGIN}/vq-india-ai-opportunity-oct-2026.png`, name: 'vq-india-ai-opportunity-oct-2026.png', mime: 'image/png' },
  { key: 'social', url: 'https://wondrous-sawine-0270e5.netlify.app/vq-social-preview.png', name: 'vq-social-preview.png', mime: 'image/png' },
];

async function ensureMedia(app, uploadService, tempDir, item) {
  const existing = await app.db.query('plugin::upload.file').findOne({ where: { name: item.name } });
  if (existing) return existing.id;

  try {
    const res = await fetch(item.url);
    if (!res.ok) {
      console.warn(`[seed-investment-categories] Failed ${item.url}: HTTP ${res.status}`);
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const dest = path.join(tempDir, item.name);
    fs.writeFileSync(dest, buf);

    const [uploaded] = await uploadService.upload({
      data: { fileInfo: { name: item.name, alternativeText: item.name } },
      files: {
        filepath: dest,
        originalFilename: item.name,
        mimetype: item.mime,
        size: buf.length,
      },
    });
    console.log(`[seed-investment-categories] Uploaded ${item.name} -> id=${uploaded.id}`);
    return uploaded.id;
  } catch (err) {
    console.warn(`[seed-investment-categories] Error uploading ${item.url}: ${err.message}`);
    return null;
  }
}

function buildSeo(ids) {
  return {
    metaTitle: 'VQ Capital Partners — Independent investment thinking',
    metaDescription:
      'VQ Capital Partners studies structural change before selecting the businesses best placed to capture and compound its value.',
    metaRobots: 'noindex, nofollow',
    metaViewport: 'width=device-width, initial-scale=1',
    ...(ids.social ? { metaImage: ids.social } : {}),
    metaSocial: [
      {
        socialNetwork: 'Facebook',
        title: 'VQ Capital Partners — Independent investment thinking',
        description:
          'VQ Capital Partners studies structural change before selecting the businesses best placed to capture and compound its value.',
        ...(ids.social ? { image: ids.social } : {}),
      },
      {
        socialNetwork: 'Twitter',
        title: 'VQ Capital Partners — Independent investment thinking',
        description:
          'VQ Capital Partners studies structural change before selecting the businesses best placed to capture and compound its value.',
        ...(ids.social ? { image: ids.social } : {}),
      },
    ],
  };
}

function portfolioCard(name, href, imageId) {
  return {
    name,
    description: null,
    ...(imageId ? { image: imageId } : {}),
    button: {
      buttonText: name,
      type: 'External',
      buttonType: 'Primary',
      buttonLink: href,
    },
  };
}

function buildCategories(ids) {
  const seo = buildSeo(ids);

  return [
    {
      slug: 'public-markets',
      label: 'Investment vehicles / Public Markets',
      name: 'Capturing value in complex markets.',
      description:
        'Concentrated long term ownership of Indian public businesses driven by researched conviction.',
      seo,
      content: [
        {
          __component: 'common.hero-banner',
          name: 'Capturing value in complex markets.',
          description:
            'Concentrated long term ownership of Indian public businesses driven by researched conviction.',
          banners: [
            ...(ids.pmDark ? [{ desktop_image: ids.pmDark, mobile_image: ids.pmDark }] : []),
            ...(ids.pmLight ? [{ desktop_image: ids.pmLight, mobile_image: ids.pmLight }] : []),
          ],
        },
        {
          __component: 'common.quote-section',
          quote:
            'Capitalise on cycles of change by identifying the probability of value creation.',
          author: null,
        },
        {
          __component: 'common.main-section',
          label: 'Portfolio Management Services (Separately Managed Accounts)',
          name: 'One research process. Different portfolio expressions.',
          description:
            'Our public market strategies share a common orientation: begin with where value may be created, narrow the opportunity through industry structure and apply bottom-up judgement to the companies with the strongest right to win.',
          grid_items: [
            {
              name: 'Growth Strategy',
              description: null,
              button: {
                buttonText: 'Growth Strategy',
                type: 'Internal',
                buttonType: 'Primary',
                buttonLink: '/vq-growth',
              },
            },
            {
              name: 'Platinum Strategy',
              description: null,
              button: {
                buttonText: 'Platinum Strategy',
                type: 'Internal',
                buttonType: 'Primary',
                buttonLink: '/vq-platinum',
              },
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'Alternative Investment Funds',
          name: 'Structures for crossover and inflection led investing.',
          description:
            'The Category III Alternative Investment Funds platform carries the philosophy into broader opportunity sets and different access structures without changing the underlying research discipline.',
          grid_items: [
            {
              name: 'FasterCAP Funds I & II',
              description: null,
              button: {
                buttonText: 'FasterCAP Funds I & II',
                type: 'Internal',
                buttonType: 'Primary',
                buttonLink: '/fastercap',
              },
            },
            {
              name: 'India Inflexion Fund',
              description: null,
              button: {
                buttonText: 'India Inflexion Fund',
                type: 'Internal',
                buttonType: 'Primary',
                buttonLink: '/india-inflexion',
              },
            },
            {
              name: 'India GIFT Fund',
              description: null,
              button: {
                buttonText: 'India GIFT Fund',
                type: 'Internal',
                buttonType: 'Primary',
                buttonLink: '/india-gift',
              },
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'Framework',
          name: 'Tailored institutional investing through separately managed accounts.',
          description:
            'Separately managed accounts allow an institutional relationship to address investment objectives, constraints, reporting and governance directly without turning the Public Markets platform into a collection of off-the-shelf products. Reach out to explore how we can partner on your investments.',
          button: {
            buttonText: 'Contact us',
            type: 'Internal',
            buttonType: 'Primary',
            buttonLink: '/contact',
          },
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
    },
    {
      slug: 'private-equity',
      label: 'Private Equity',
      name: 'Investing in growth. Building for the future.',
      description:
        'Partnering businesses with strong foundations to support growth, strengthen competitive advantages and create long-term value.',
      seo,
      content: [
        {
          __component: 'common.hero-banner',
          name: 'Investing in growth. Building for the future.',
          description:
            'Partnering businesses with strong foundations to support growth, strengthen competitive advantages and create long-term value.',
          banners: [
            ...(ids.peDark ? [{ desktop_image: ids.peDark, mobile_image: ids.peDark }] : []),
            ...(ids.peLight ? [{ desktop_image: ids.peLight, mobile_image: ids.peLight }] : []),
          ],
        },
        {
          __component: 'common.main-section',
          label: 'Who are we',
          name: 'Investing in structural shifts. Bringing meaningful change.',
          description:
            "Built on a longstanding heritage in investment research, our private equity platform is focused on opportunities arising from structural shifts in India's economy. We invest in growth-stage businesses across advanced manufacturing, critical technologies and related sectors, partnering with founders and management teams to bring together long-term capital, industry networks and institutional capabilities to support their next phase of growth and build enduring businesses.",
          stat_items: [
            { name: 'AUM, including co-investments', stat: '$690M', description: 'AUM, including co-investments' },
            { name: 'Funds', stat: '03', description: 'Funds' },
            { name: 'Commitments raised', stat: '$495M+', description: 'Commitments raised' },
            { name: 'Portfolio companies', stat: '20', description: 'Portfolio companies' },
            { name: 'Internal capital (% of commitments raised)', stat: '11.5%', description: 'Internal capital (% of commitments raised)' },
            { name: 'Liquidity events', stat: '8', description: 'Liquidity events' },
          ],
        },
        {
          __component: 'common.grouped-section',
          label: 'Our Portfolio',
          name: 'Companies built to lead their markets.',
          description:
            'Our portfolio reflects where we see opportunities to combine investment conviction with active partnership. Across sectors, the common thread is businesses with demonstrated execution capabilities and the potential to build leadership positions in their markets.',
          groups: [
            {
              name: 'Energy Security',
              items: [
                portfolioCard('Waaree Energies', 'https://www.waaree.com/', ids.waaree),
                portfolioCard('Jupiter International', 'https://jil-jupiter.com/', null),
                portfolioCard('RR Kabel', 'https://www.rrkabel.com/', null),
                portfolioCard('Waaree BESS', 'https://www.waaree.com/bess/', ids.waaree),
              ],
            },
            {
              name: 'Defense & Aerospace',
              items: [
                portfolioCard('Hi-Q Electronics', 'https://www.hiqelectronics.com/', ids.hiq),
                portfolioCard('Rangsons Aerospace', 'https://www.rangsonsaerospace.com/', ids.rangsons),
                portfolioCard('CoreEL Technologies', 'https://coreel.com/', ids.coreel),
              ],
            },
            {
              name: 'Advanced Manufacturing',
              items: [
                portfolioCard('Unimech Aerospace', 'https://www.unimechaerospace.com/', ids.unimech),
                portfolioCard('TASE', 'https://taseglobal.com/', null),
              ],
            },
          ],
        },
        {
          __component: 'common.steps-section',
          label: 'Our Approach',
          name: 'Research led discovery. Execution led conviction.',
          description: null,
          items: [
            {
              name: 'Start with the theme, then map the value chain',
              description:
                'We map structural industry shifts and value chains to identify critical capabilities and emerging profit pools. Our research and industry relationships often precede individual investment opportunities.',
            },
            {
              name: 'Identify the business & the people',
              description:
                'We seek businesses addressing critical bottlenecks or unmet needs, with the potential to build competitive leadership. Founder ambition, alignment and demonstrated execution are central to our assessment.',
            },
            {
              name: 'Underwrite execution, not just opportunity',
              description:
                'We test our thesis against operating evidence, execution milestones and valuation, drawing on our Public Markets experience to assess industry economics, earnings delivery and potential liquidity.',
            },
            {
              name: 'Partner beyond capital',
              description:
                'As long-term minority investors, we bring strategic perspective, industry networks and institutional capabilities to support founders on capital allocation, strategic initiatives, governance and value realisation.',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'Investment vehicles',
          name: 'Three vehicles. One investment discipline.',
          description:
            'Each fund has a distinct mandate, vintage, portfolio and availability. Pushing business potential from a proven model to public scale.',
          grid_items: [
            { name: 'SCALE Fund I', description: null },
            { name: 'SCALE Fund II', description: null },
            { name: 'Tristar Fund', description: null },
          ],
        },
        {
          __component: 'common.insight-section',
          name: 'Insights',
          cards: [
            {
              label: 'Deep dive',
              label_value: '20 Nov 2026 · 4 min read',
              name: 'Still Flying High',
              description:
                'A joint research report by ValueQuest Investment Advisors and Aerospace India Association',
              ...(ids.stillFlying ? { image: ids.stillFlying } : {}),
              buttons: [
                {
                  buttonText: 'Read more',
                  type: 'External',
                  buttonType: 'Primary',
                  buttonLink: 'https://www.valuequest.in/still-flying-high/',
                },
                {
                  buttonText: 'See all insights',
                  type: 'Internal',
                  buttonType: 'Secondary',
                  buttonLink: '/insights',
                },
              ],
            },
            {
              label: 'Perspective',
              label_value: '29 Oct 2026 · 5 min read',
              name: "India's AI Opportunity Beyond the Benchmark",
              description:
                'India has no Nvidia. That much is obvious. What follows from it is less obvious than the market seems to think.',
              ...(ids.indiaAi ? { image: ids.indiaAi } : {}),
              buttons: [
                {
                  buttonText: 'Read more',
                  type: 'External',
                  buttonType: 'Primary',
                  buttonLink: 'https://www.valuequest.in/indias-ai-opportunity-beyond-the-benchmark/',
                },
                {
                  buttonText: 'See all insights',
                  type: 'Internal',
                  buttonType: 'Secondary',
                  buttonLink: '/insights',
                },
              ],
            },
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
    },
  ];
}

async function run() {
  process.chdir(PROJECT_ROOT);
  require('dotenv').config({ path: path.join(PROJECT_ROOT, '.env') });

  if (!fs.existsSync(path.join(PROJECT_ROOT, 'dist/config/database.js'))) {
    throw new Error('dist/ not built. Run `npm run build` first.');
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vq-seed-categories-'));
  let app;

  try {
    const { createStrapi } = require('@strapi/strapi');
    app = await createStrapi({ distDir: './dist' }).load();
    const uploadService = app.plugin('upload').service('upload');

    const ids = {};
    for (const item of MEDIA_FILES) {
      ids[item.key] = await ensureMedia(app, uploadService, tempDir, item);
    }

    const entries = buildCategories(ids);

    for (const entry of entries) {
      const existing = await app.documents('api::investment-category.investment-category').findFirst({
        filters: { slug: { $eq: entry.slug } },
        status: 'published',
      });

      if (existing && !FORCE) {
        console.log(`[seed-investment-categories] Exists: ${entry.slug} (documentId=${existing.documentId})`);
      } else if (existing && FORCE) {
        const updated = await app.documents('api::investment-category.investment-category').update({
          documentId: existing.documentId,
          data: entry,
          status: 'published',
        });
        console.log(`[seed-investment-categories] Updated & published: ${entry.slug} (documentId=${updated.documentId})`);
      } else {
        const created = await app.documents('api::investment-category.investment-category').create({
          data: entry,
          status: 'published',
        });
        console.log(`[seed-investment-categories] Created & published: ${entry.slug} (documentId=${created.documentId})`);
      }
    }

    if (EXPORT_JSON) {
      const { syncJSON } = require(path.join(PROJECT_ROOT, 'src/workers/upload-s3'));
      const res = await syncJSON('api::investment-category.investment-category');
      console.log('[seed-investment-categories] Export JSON:', res.status, res.message);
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
    console.error('[seed-investment-categories] Failed:', err);
    process.exit(1);
  });
