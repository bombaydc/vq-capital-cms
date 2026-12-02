'use strict';

/**
 * Seed script for `api::investment-strategy.investment-strategy` (Collection Type).
 *
 * Usage (from project root, after `npm run build`):
 *   node scripts/seed-investment-strategy.js            # Create & publish missing entries
 *   node scripts/seed-investment-strategy.js --force    # Overwrite/update & publish all
 *   node scripts/seed-investment-strategy.js --export   # Also export public/uploads/data/investment-strategies.json
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const FORCE = process.argv.includes('--force');
const EXPORT_JSON = process.argv.includes('--export');

const SOCIAL_IMAGE_NAME = 'vq-social-preview.png';
const SAMPLE_CHART_PATH = path.join(PROJECT_ROOT, 'public/uploads/samples/chart-data-sample.json');

async function getSocialMediaId(app) {
  const existing = await app.db.query('plugin::upload.file').findOne({
    where: { name: SOCIAL_IMAGE_NAME },
  });
  return existing ? existing.id : null;
}

async function getCategoryMap(app) {
  const categories = await app.documents('api::investment-category.investment-category').findMany({
    status: 'published',
  });
  const map = {};
  for (const cat of categories) {
    if (cat.slug) map[cat.slug] = cat.documentId;
  }
  return map;
}

function buildStrategies(socialId, categoryMap, chartSamples) {
  const publicMarketsId = categoryMap['public-markets'] || null;
  const privateEquityId = categoryMap['private-equity'] || null;

  const defaultSeo = {
    metaTitle: 'VQ Capital Partners — Independent investment thinking',
    metaDescription:
      'VQ Capital Partners studies structural change before selecting the businesses best placed to capture and compound its value.',
    ...(socialId ? { metaImage: socialId } : {}),
  };

  return [
    {
      name: 'Growth Strategy',
      slug: 'vq-growth',
      label: 'Public Markets (separately managed accounts)',
      description:
        'The flagship public market investment vehicle: concentrated ownership of fundamentally sound Indian businesses at growth inflection points.',
      is_have_internal_page: true,
      ...(publicMarketsId ? { investment_category: publicMarketsId } : {}),
      seo: defaultSeo,
      content: [
        {
          __component: 'common.hero-banner',
          name: 'Growth Strategy',
          description:
            'The flagship public market investment vehicle: concentrated ownership of fundamentally sound Indian businesses at growth inflection points.',
          banners: [
            {
              title: 'Growth Strategy',
              description: 'Public Markets (separately managed accounts)',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'About the strategy',
          name: 'Growth at inflection points.',
          description:
            'Our Growth Strategy is a multi-cap, sector-agnostic PMS strategy. It seeks long-term capital appreciation by investing in high-quality businesses where company fundamentals and strong sector tailwinds reinforce one another.',
        },
        {
          __component: 'common.main-section',
          label: 'Portfolio expression',
          name: 'A small number of conclusions, held with discipline.',
          description:
            'The strategy is designed as a concentrated portfolio of approximately eight to twelve companies. The intended horizon is a rolling three-to-five-year view rather than a short-term market call.',
          stat_items: [
            {
              name: 'Investment horizon',
              stat: '3-5 Years',
              description: 'A rolling view, giving the investment thesis time to unfold.',
            },
            {
              name: 'Type',
              stat: 'Flexi-cap',
              description: 'Company fundamentals take precedence over market-cap boundaries.',
            },
            {
              name: 'Concentrated portfolio',
              stat: '8-12 Stocks',
              description: 'A focused portfolio of approximately 8 to 12 companies.',
            },
          ],
        },
        {
          __component: 'common.chart-section',
          label: 'Performance',
          name: 'Performance in perspective.',
          description:
            'VQ Capital Partners Growth and its benchmark, compared over the same investment period.',
          chart_title: 'TWRR performance since inception',
          chart_type: 'categorical_line',
          y_axis_unit: '%',
          data: chartSamples.categorical_line_performance_sample,
          footnotes:
            'One-year returns are absolute. The 2, 3, 5, and 10-year returns use CAGR.\nSI: since inception (October 2010). Horizons are categorical.',
          notes_title: 'Performance notes',
          notes_body:
            'Since inception is measured from 7 October 2010 to 31 August 2026. Returns for periods above one year are annualised. VQ Capital Partners Growth returns use time-weighted rate of return (TWRR), net of fees and expenses, assuming reinvestment of dividends and other earnings.\n\nClient portfolio returns may differ due to cash flows, investment restrictions, fees and expenses. The benchmark is BSE 500 TRI. Past performance does not guarantee future results.',
          notes_button: {
            buttonText: 'Read the disclosure document',
            type: 'External',
            buttonType: 'Secondary',
            buttonLink: 'https://www.valuequest.in/wp-content/uploads/2025/11/disclosure-doc.pdf',
          },
        },
        {
          __component: 'common.chart-section',
          label: 'Investment illustration',
          name: '₹1 crore. The same starting point.',
          description:
            'An investment at inception, viewed through VQ Capital Partners Growth and the BSE 500 TRI benchmark.',
          chart_title: '₹1 crore invested at inception',
          chart_type: 'time_series_line',
          y_axis_unit: '₹ Cr',
          data: chartSamples.time_series_line_illustration_sample,
          footnotes:
            'Values in ₹ crore. Historical lines traced from the November 2026 Growth Strategy fact sheet.',
        },
        {
          __component: 'common.main-section',
          label: 'Access',
          name: 'PMS access, confirmed directly.',
          description:
            'Eligibility, availability, account structure, minimum investment and current materials should be confirmed with the firm. Performance and portfolio information is supplied with an explicit as-of date and the applicable PMS disclosures.',
          button: {
            buttonText: 'Contact the Public Markets team',
            type: 'Internal',
            buttonType: 'Primary',
            buttonLink: '/contact',
          },
        },
        {
          __component: 'common.bottom-link',
          name: 'continue',
          button: {
            buttonText: 'Investment philosophy',
            type: 'Internal',
            buttonType: 'Primary',
            buttonLink: '/investment-philosophy',
          },
        },
      ],
    },
    {
      name: 'Platinum Strategy',
      slug: 'vq-platinum',
      label: 'Public Markets (separately managed accounts)',
      description: 'Public market PMS investment strategy.',
      is_have_internal_page: true,
      ...(publicMarketsId ? { investment_category: publicMarketsId } : {}),
      seo: defaultSeo,
    },
    {
      name: 'FasterCAP Funds I & II',
      slug: 'fastercap',
      label: 'Alternative Investment Funds',
      description: 'Category III Alternative Investment Funds.',
      is_have_internal_page: true,
      ...(publicMarketsId ? { investment_category: publicMarketsId } : {}),
      seo: defaultSeo,
    },
    {
      name: 'India Inflexion Fund',
      slug: 'india-inflexion',
      label: 'Alternative Investment Funds',
      description: 'Category III Alternative Investment Fund.',
      is_have_internal_page: true,
      ...(publicMarketsId ? { investment_category: publicMarketsId } : {}),
      seo: defaultSeo,
    },
    {
      name: 'SCALE Fund I',
      slug: 'scale-fund-i',
      label: 'Private Equity',
      description: 'Private equity investment vehicle.',
      is_have_internal_page: false,
      ...(privateEquityId ? { investment_category: privateEquityId } : {}),
    },
    {
      name: 'SCALE Fund II',
      slug: 'scale-fund-ii',
      label: 'Private Equity',
      description: 'Private equity investment vehicle.',
      is_have_internal_page: false,
      ...(privateEquityId ? { investment_category: privateEquityId } : {}),
    },
    {
      name: 'Tristar Fund',
      slug: 'tristar-fund',
      label: 'Private Equity',
      description: 'Private equity investment vehicle.',
      is_have_internal_page: false,
      ...(privateEquityId ? { investment_category: privateEquityId } : {}),
    },
  ];
}

async function run() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vq-seed-strategy-'));
  let app;

  try {
    const chartSamples = JSON.parse(fs.readFileSync(SAMPLE_CHART_PATH, 'utf8'));
    const appContext = await compileStrapi({ appDir: PROJECT_ROOT });
    app = await createStrapi(appContext).load();

    const socialId = await getSocialMediaId(app);
    const categoryMap = await getCategoryMap(app);
    const strategies = buildStrategies(socialId, categoryMap, chartSamples);

    for (const item of strategies) {
      const existing = await app
        .documents('api::investment-strategy.investment-strategy')
        .findFirst({
          filters: { slug: item.slug },
          status: 'published',
        });

      if (existing && !FORCE) {
        console.log(
          `[seed-investment-strategy] Skipped existing "${item.slug}" (documentId=${existing.documentId})`
        );
      } else if (existing && FORCE) {
        const updated = await app
          .documents('api::investment-strategy.investment-strategy')
          .update({
            documentId: existing.documentId,
            data: item,
            status: 'published',
          });
        console.log(
          `[seed-investment-strategy] Updated & published "${item.slug}" (documentId=${updated.documentId})`
        );
      } else {
        const created = await app
          .documents('api::investment-strategy.investment-strategy')
          .create({
            data: item,
            status: 'published',
          });
        console.log(
          `[seed-investment-strategy] Created & published "${item.slug}" (documentId=${created.documentId})`
        );
      }
    }

    if (EXPORT_JSON) {
      const { syncJSON } = require(path.join(PROJECT_ROOT, 'src/workers/upload-s3'));
      const res = await syncJSON('api::investment-strategy.investment-strategy');
      console.log('[seed-investment-strategy] Export JSON:', res.status, res.message);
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
    console.error('[seed-investment-strategy] Failed:', err);
    process.exit(1);
  });
