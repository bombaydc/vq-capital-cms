'use strict';

/**
 * Seed script for `api::seo-page.seo-page` (Collection Type).
 *
 * Usage:
 *   node scripts/seed-seo-pages.js            # Create & publish missing entries
 *   node scripts/seed-seo-pages.js --force    # Overwrite/update & publish all
 *   node scripts/seed-seo-pages.js --export   # Also export public/uploads/data/seo-pages.json
 */

const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const FORCE = process.argv.includes('--force');
const EXPORT_JSON = process.argv.includes('--export');

const SOCIAL_IMAGE_NAME = 'vq-social-preview.png';

async function getSocialMediaId(app) {
  const existing = await app.db.query('plugin::upload.file').findOne({
    where: { name: SOCIAL_IMAGE_NAME },
  });
  return existing ? existing.id : null;
}

function buildSeoPages(socialId) {
  const defaultSeo = {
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
  };

  return [
    {
      name: 'Picks-and-shovels economics.',
      slug: 'picks-and-shovels-economics',
      label: 'Investment philosophy / Value capture',
      description:
        'A megatrend can be real without rewarding every participant. The more useful question is where the economics of that growth will settle.',
      note: 'Illustrative framework only. No security, allocation or return is implied.',
      seo: defaultSeo,
      content: [
        {
          __component: 'common.main-section',
          label: 'The distinction',
          name: 'Participate in the shift without underwriting a lottery.',
          description:
            'Ravi describes the distinction through the gold-rush analogy. A successful prospector may earn an exceptional return, but the outcome is narrow and uncertain. The supplier of an essential tool can participate in the activity of the entire field. In investment terms, we look beyond the most visible beneficiary to the businesses enabling many possible winners.',
        },
        {
          __component: 'common.main-section',
          label: 'Value capture',
          name: 'The enabler can serve the whole ecosystem.',
          description:
            'An enabling business becomes interesting when demand broadens across customers while supply remains difficult to replicate. The work is to establish whether that position produces better economics—not merely greater revenue.',
          grid_items: [
            {
              name: 'Breadth of demand',
              description:
                'The product or capability is required by multiple participants, reducing dependence on a single end-market winner.',
            },
            {
              name: 'Scarcity that matters',
              description:
                'Qualification, intellectual property, specialised capacity, distribution or know-how limits easy substitution.',
            },
            {
              name: 'Economics that endure',
              description:
                'Pricing power, capital efficiency and cash generation remain attractive as the megatrend scales.',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'Illustration',
          name: 'The obvious beneficiary is not always where value compounds.',
          description:
            'In solar, the work may lead from power generation to the equipment suppliers serving new capacity. In data centres, it may lead from the operator to the providers of memory, chips, cooling, power systems, cables or transformers. These are starting points for research, not automatic conclusions: industry structure and company quality still determine whether value is retained.',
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
      name: 'The SCALE framework.',
      slug: 'scale-framework',
      label: 'Investment philosophy / Company selection',
      description:
        'A favourable megatrend does not excuse a weak company. SCALE is the final company-level filter for establishing who has the right to win.',
      note: 'Framework summary for explanatory purposes. It is not an investment recommendation.',
      seo: defaultSeo,
      content: [
        {
          __component: 'common.main-section',
          label: 'The purpose',
          name: 'From a promising field to a specific business.',
          description:
            'Top-down research can identify an attractive environment, its inflection point and the part of the value chain where economics may improve. It cannot, by itself, identify the business that will capture that value. SCALE applies a consistent bottom-up test to the leaders, challengers and disruptors within the opportunity.',
        },
        {
          __component: 'common.main-section',
          label: 'Five tests',
          name: 'Right to win must be evidenced, not asserted.',
          description:
            'The framework examines five connected qualities. No single strength is sufficient; the investment case depends on how they reinforce one another.',
          grid_items: [
            {
              name: 'S — Scalable',
              description:
                'An institutionalised organisation, a strong balance sheet, predictable free cash flow and a model in which costs need not rise linearly with revenue.',
            },
            {
              name: 'C — Competitive advantage',
              description:
                'A defensible moat—through cost, network effects, intellectual property, brand or distribution—with differentiated economics and pricing power.',
            },
            {
              name: 'A — Adaptive',
              description:
                'The ability to withstand downturns, respond to structural disruption and build adjacencies as the core market evolves.',
            },
            {
              name: 'L — Long runway',
              description:
                'A large and expanding addressable market, durable structural tailwinds and more than one engine of future growth.',
            },
            {
              name: 'E — Execution',
              description:
                'Management depth, cycle-tested operating discipline and a record of allocating capital above its cost.',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'The conclusion',
          name: 'The framework raises the burden of evidence.',
          description:
            'SCALE does not turn judgement into a formula. It makes the judgement explicit and examinable. A position remains investible only while the structural opportunity, value-capture economics and company-level credentials continue to support the original conclusion.',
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
  ];
}

async function run() {
  process.chdir(PROJECT_ROOT);
  require('dotenv').config({ path: path.join(PROJECT_ROOT, '.env') });

  const { createStrapi, compileStrapi } = require('@strapi/strapi');
  let app;

  try {
    const appContext = await compileStrapi({ appDir: PROJECT_ROOT });
    app = await createStrapi(appContext).load();

    const socialId = await getSocialMediaId(app);
    const pages = buildSeoPages(socialId);

    for (const page of pages) {
      const existing = await app.documents('api::seo-page.seo-page').findFirst({
        filters: { slug: { $eq: page.slug } },
        status: 'published',
      });

      if (existing && !FORCE) {
        console.log(
          `[seed-seo-pages] Skipped existing "${page.slug}" (documentId=${existing.documentId})`
        );
      } else if (existing && FORCE) {
        const updated = await app.documents('api::seo-page.seo-page').update({
          documentId: existing.documentId,
          data: page,
          status: 'published',
        });
        console.log(
          `[seed-seo-pages] Updated & published "${page.slug}" (documentId=${updated.documentId})`
        );
      } else {
        const created = await app.documents('api::seo-page.seo-page').create({
          data: page,
          status: 'published',
        });
        console.log(
          `[seed-seo-pages] Created & published "${page.slug}" (documentId=${created.documentId})`
        );
      }
    }

    if (EXPORT_JSON) {
      const { syncJSON } = require(path.join(PROJECT_ROOT, 'src/workers/upload-s3'));
      const res = await syncJSON('api::seo-page.seo-page');
      console.log('[seed-seo-pages] Export JSON:', res.status, res.message, res.fileName || '');
    }
  } finally {
    if (app) {
      await app.destroy();
    }
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed-seo-pages] Failed:', err);
    process.exit(1);
  });
