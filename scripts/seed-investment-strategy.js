'use strict';

/**
 * Seed script for `api::investment-strategy.investment-strategy` (Collection Type).
 *
 * Usage (from project root, after `npm run build`):
 *   node scripts/seed-investment-strategy.js            # Create & publish missing entries
 *   node scripts/seed-investment-strategy.js --force    # Overwrite/update & publish all
 *   node scripts/seed-investment-strategy.js --export   # Also export public/uploads/data/investment-strategies.json
 *   node scripts/seed-investment-strategy.js --force --only=india-gift,scale-ii-offshore-fund --export
 *                                                       # Only the named slugs; the other entries are not touched
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const FORCE = process.argv.includes('--force');
const EXPORT_JSON = process.argv.includes('--export');
const ONLY_ARG = process.argv.find((arg) => arg.startsWith('--only='));
const ONLY = ONLY_ARG ? ONLY_ARG.slice('--only='.length).split(',').map((slug) => slug.trim()).filter(Boolean) : null;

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

const contactButton = (buttonText) => ({ buttonText, type: 'Internal', buttonType: 'Primary', buttonLink: '/contact' });

// Highlights: [name, stat, description].
const statItems = (rows) => rows.map(([name, stat, description]) => ({ name, stat, description }));

// Companies in a group: [name, sector].
const companies = (rows) => rows.map(([name, description]) => ({ name, description }));

// An offshore fund page: hero, sections, and the "Investment philosophy" link at the end.
function offshorePage({ name, slug, label, description, categoryId, seo, sections }) {
  return {
    name,
    slug,
    label,
    description,
    is_have_internal_page: true,
    ...(categoryId ? { investment_category: categoryId } : {}),
    seo,
    content: [
      {
        __component: 'common.hero-banner',
        name,
        description,
        banners: [{ title: name, description: label }],
      },
      ...sections,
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
  };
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
      label: 'Public Markets',
      description:
        'An invite-only investment vehicle for select investors, combining inflexion-led investing with the flexibility to consider special situations.',
      is_have_internal_page: true,
      ...(publicMarketsId ? { investment_category: publicMarketsId } : {}),
      seo: defaultSeo,
      content: [
        {
          __component: 'common.hero-banner',
          name: 'Platinum Strategy',
          description:
            'An invite-only investment vehicle for select investors, combining inflexion-led investing with the flexibility to consider special situations.',
          banners: [
            {
              title: 'Platinum Strategy',
              description: 'Public Markets',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'The mandate',
          name: 'Selective by design.',
          description:
            'VQ Capital Partners Platinum is a multi-cap, sector-agnostic PMS strategy. It focuses on fundamentally sound companies at inflexion points and can consider special situations where the evidence supports a differentiated outcome.',
        },
        {
          __component: 'common.main-section',
          label: 'Portfolio expression',
          name: 'Concentration with explicit guardrails.',
          description:
            'The strategy is expressed through a concentrated portfolio of approximately eight to twelve companies. A rolling three-year view keeps the attention on what each business can become rather than on a fixed style box.',
          grid_items: [
            {
              name: 'Business quality',
              description:
                'Clean balance sheets, credible promoters and fundamental strength provide the base for underwriting.',
            },
            {
              name: 'Flexi-cap',
              description: 'Company fundamentals take precedence over market-cap boundaries.',
            },
            {
              name: 'Concentrated',
              description: 'A focused portfolio of approximately eight to twelve companies.',
            },
          ],
        },
        {
          __component: 'common.chart-section',
          label: 'Performance',
          name: 'Performance in perspective.',
          description:
            'Growth Strategy and BSE 500 TRI returns are shown as an example. Platinum Strategy figures are pending.',
          chart_title: 'TWRR performance since inception',
          chart_type: 'categorical_line',
          y_axis_unit: '%',
          data: {
            series: [
              { key: 'strategy', label: 'PLATINUM STRATEGY', lineStyle: 'solid', isPrimary: true },
              { key: 'benchmark', label: 'BSE 500 TRI', lineStyle: 'dashed', isPrimary: false },
            ],
            points: chartSamples.categorical_line_performance_sample.points,
          },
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
          name: 'Value of ₹1 crore invested at inception.',
          description:
            'Platinum Strategy and the BSE 500 TRI benchmark from July 2014 to 31 October 2026.',
          chart_title: '₹1 crore invested at inception',
          chart_type: 'time_series_line',
          y_axis_unit: '₹ Cr',
          data: {
            series: [
              { key: 'strategy', label: 'PLATINUM STRATEGY', lineStyle: 'solid', isPrimary: true },
              { key: 'benchmark', label: 'BSE 500 TRI', lineStyle: 'solid', isPrimary: false },
            ],
            points: [
              ['2014-07',1,1],['2014-08',1.07,1.02],['2014-09',1.15,1.03],['2014-10',1.14,1.02],['2014-11',1.17,1.09],['2014-12',1.14,1.08],
              ['2015-01',1.18,1.13],['2015-02',1.17,1.14],['2015-03',1.22,1.1],['2015-04',1.22,1.09],['2015-05',1.26,1.1],['2015-06',1.28,1.11],['2015-07',1.32,1.13],['2015-08',1.23,1.04],['2015-09',1.33,1.06],['2015-10',1.35,1.1],['2015-11',1.39,1.07],['2015-12',1.46,1.07],
              ['2016-01',1.34,1.01],['2016-02',1.22,0.97],['2016-03',1.3,1.03],['2016-04',1.34,1.08],['2016-05',1.35,1.07],['2016-06',1.41,1.11],['2016-07',1.45,1.18],['2016-08',1.47,1.2],['2016-09',1.54,1.23],['2016-10',1.58,1.22],['2016-11',1.45,1.12],['2016-12',1.4,1.11],
              ['2017-01',1.47,1.19],['2017-02',1.56,1.25],['2017-03',1.58,1.29],['2017-04',1.63,1.33],['2017-05',1.54,1.36],['2017-06',1.57,1.37],['2017-07',1.62,1.45],['2017-08',1.52,1.41],['2017-09',1.59,1.44],['2017-10',1.69,1.51],['2017-11',1.74,1.52],['2017-12',1.85,1.56],
              ['2018-01',1.93,1.63],['2018-02',1.78,1.53],['2018-03',1.69,1.48],['2018-04',1.84,1.57],['2018-05',1.83,1.54],['2018-06',1.74,1.54],['2018-07',1.76,1.59],['2018-08',1.81,1.66],['2018-09',1.65,1.55],['2018-10',1.56,1.42],['2018-11',1.67,1.5],['2018-12',1.67,1.52],
              ['2019-01',1.67,1.52],['2019-02',1.59,1.49],['2019-03',1.68,1.6],['2019-04',1.65,1.63],['2019-05',1.64,1.64],['2019-06',1.62,1.63],['2019-07',1.54,1.54],['2019-08',1.53,1.53],['2019-09',1.64,1.6],['2019-10',1.67,1.61],['2019-11',1.69,1.67],['2019-12',1.67,1.7],
              ['2020-01',1.87,1.71],['2020-02',1.88,1.66],['2020-03',1.28,1.2],['2020-04',1.51,1.3],['2020-05',1.52,1.28],['2020-06',1.62,1.47],['2020-07',1.79,1.56],['2020-08',2,1.66],['2020-09',2.08,1.58],['2020-10',2.05,1.68],['2020-11',2.22,1.84],['2020-12',2.36,1.98],
              ['2021-01',2.46,2.01],['2021-02',2.92,2.18],['2021-03',2.95,2.12],['2021-04',3.19,2.16],['2021-05',3.52,2.29],['2021-06',3.59,2.35],['2021-07',3.74,2.38],['2021-08',3.67,2.49],['2021-09',3.91,2.65],['2021-10',3.95,2.71],['2021-11',3.96,2.57],['2021-12',3.91,2.59],
              ['2022-01',4.26,2.59],['2022-02',4,2.48],['2022-03',4.11,2.59],['2022-04',4.26,2.62],['2022-05',3.84,2.47],['2022-06',3.78,2.37],['2022-07',4.06,2.57],['2022-08',4.22,2.68],['2022-09',4.05,2.62],['2022-10',4.15,2.74],['2022-11',4.18,2.82],['2022-12',4.04,2.75],
              ['2023-01',3.86,2.65],['2023-02',3.96,2.6],['2023-03',4,2.56],['2023-04',4.3,2.71],['2023-05',4.84,2.81],['2023-06',5.12,2.91],['2023-07',5.3,3.05],['2023-08',5.38,3.03],['2023-09',5.73,3.08],['2023-10',5.71,3.01],['2023-11',5.95,3.18],['2023-12',6.22,3.49],
              ['2024-01',6.1,3.52],['2024-02',6.2,3.61],['2024-03',6.37,3.63],['2024-04',6.8,3.75],['2024-05',6.66,3.82],['2024-06',7.59,4.07],['2024-07',7.72,4.23],['2024-08',7.78,4.27],['2024-09',8.28,4.41],['2024-10',7.71,4.09],['2024-11',7.99,4.08],['2024-12',8.12,4.04],
              ['2025-01',7.33,3.77],['2025-02',6.54,3.67],['2025-03',6.8,3.86],['2025-04',6.78,4],['2025-05',7.48,4.12],['2025-06',7.84,4.28],['2025-07',7.54,4.17],['2025-08',7.2,4.09],['2025-09',7.22,4.13],['2025-10',7.4,4.36],['2025-11',7.28,4.36],['2025-12',7.06,4.32],
              ['2026-01',6.59,4.2],['2026-02',6.79,4.2],['2026-03',6.17,3.77],['2026-04',7.22,4.15],['2026-05',7.06,4.1],['2026-06',7.82,4.19],['2026-07',7.95,4.26],['2026-08',8.2,4.29],['2026-09',7.87,4.04],['2026-10',7.4,4.01]
            ].map(([x, strategy, benchmark]) => ({ x, strategy, benchmark })),
          },
          footnotes:
            'Values in ₹ crore. Historical lines traced from the November 2026 Platinum Strategy fact sheet.',
        },
        {
          __component: 'common.main-section',
          label: 'Access',
          name: 'Current information belongs in current materials.',
          description:
            'Performance, holdings, availability and terms change over time. They should be considered only through dated, approved documents and a direct conversation with VQ Capital Partners.',
          button: {
            buttonText: 'Begin a conversation',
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
      name: 'VQ Capital Partners FasterCAP.',
      slug: 'fastercap',
      label: 'Public Markets / Category III AIF',
      description:
        'A public crossover strategy spanning listed equities and selected pre-IPO or anchor opportunities.',
      is_have_internal_page: true,
      ...(publicMarketsId ? { investment_category: publicMarketsId } : {}),
      seo: defaultSeo,
      content: [
        {
          __component: 'common.hero-banner',
          name: 'VQ Capital Partners FasterCAP.',
          description:
            'A public crossover strategy spanning listed equities and selected pre-IPO or anchor opportunities.',
          banners: [
            {
              title: 'VQ Capital Partners FasterCAP.',
              description: 'Public Markets / Category III AIF',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'The mandate',
          name: 'One research lens across the Public Markets boundary.',
          description:
            'FasterCAP Funds I and II are Category III AIF expressions of a long-only, multi-cap and sector-agnostic strategy. The opportunity set can extend from listed businesses to selected pre-IPO or anchor situations.',
        },
        {
          __component: 'common.main-section',
          label: 'Portfolio expression',
          name: 'Megatrends, SCALE change and a wider opportunity set.',
          description:
            'The strategy focuses on companies benefiting from structural change and exhibiting SCALE characteristics. It is intended as a portfolio of approximately fifteen to twenty-five companies considered through a rolling five-year view.',
          grid_items: [
            {
              name: 'Listed equities',
              description:
                'Public Markets businesses where the inflexion and right to win are already visible in the evidence.',
            },
            {
              name: 'Crossover opportunities',
              description:
                'Selected pre-IPO or anchor situations where Public Markets underwriting can be applied before or around listing.',
            },
            {
              name: 'Fund vintages',
              description:
                'Funds I and II are separate schemes and should be examined through their own current terms and disclosures.',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'Access',
          name: 'The vintage matters.',
          description:
            'Vehicle status, first close, portfolio, performance and terms are fund-specific. Current approved materials should be used for any investment or diligence decision.',
          button: {
            buttonText: 'Request current strategy information',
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
      name: 'India Inflexion Fund.',
      slug: 'india-inflexion',
      label: 'Public Markets / Category III AIF',
      description:
        'A long-only Indian equity strategy focused on companies at an inflexion point of SCALE change.',
      is_have_internal_page: true,
      ...(publicMarketsId ? { investment_category: publicMarketsId } : {}),
      seo: defaultSeo,
      content: [
        {
          __component: 'common.hero-banner',
          name: 'India Inflexion Fund.',
          description:
            'A long-only Indian equity strategy focused on companies at an inflexion point of SCALE change.',
          banners: [
            {
              title: 'India Inflexion Fund.',
              description: 'Public Markets / Category III AIF',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'The mandate',
          name: 'Company change within structural change.',
          description:
            'VQ Capital Partners India Inflexion Fund is an open-ended Category III AIF strategy. It is multi-cap and sector-agnostic, using VQ Capital Partners’ top-down research to find the opportunity and bottom-up work to identify the company with the right to win.',
        },
        {
          __component: 'common.main-section',
          label: 'Portfolio expression',
          name: 'A broader portfolio, still built from conclusions.',
          description:
            'The strategy is intended as a portfolio of approximately fifteen to twenty-five companies, examined against a three-to-five-year rolling view.',
          grid_items: [
            {
              name: 'Inflexion',
              description:
                'The company, industry or value chain should be moving through a material change in economics or scale.',
            },
            {
              name: 'SCALE',
              description:
                'Scalability, competitive advantage, adaptability, long runway and execution determine company-level fit.',
            },
            {
              name: 'Long only',
              description:
                'The portfolio expresses ownership conclusions rather than short-term directional trades.',
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'Access',
          name: 'Use dated information for a current decision.',
          description:
            'Availability, NAV, performance, portfolio and applicable benchmark disclosures should be reviewed through current fund materials.',
          button: {
            buttonText: 'Contact VQ Capital Partners',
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
    // Off-shore funds: the two funds with their own page (Capital Markets "Off-shore funds" cards link to them).
    offshorePage({
      name: 'India GIFT Fund',
      slug: 'india-gift',
      label: 'Offshore Public Markets / Category III AIF (GIFT IFSC)',
      description:
        'An offshore, long-only Indian equity strategy via GIFT City. Built on the GRIP approach and SCALE framework to capture multi-year growth inflections.',
      categoryId: publicMarketsId,
      seo: defaultSeo,
      sections: [
        {
          __component: 'common.main-section',
          label: 'About the strategy',
          name: 'Conviction at inflection, built for offshore access.',
          description:
            'India GIFT Fund is an open-ended, restricted (non-retail) Category III AIF operating out of GIFT IFSC. The strategy focuses on fundamentally sound Indian companies riding structural megatrends where business scale and economics are reaching an inflection point.',
        },
        {
          __component: 'common.main-section',
          label: 'Portfolio expression',
          name: 'Built for offshore capital, concentrated for compounding.',
          description:
            'A high-conviction portfolio of approximately fifteen to twenty-five companies benchmarked against the MSCI India. Positions reflect deep bottom-up conviction and long-term business trajectory rather than short-term market noise or style-box constraints.',
          stat_items: statItems([
            ['Investment horizon', '3–5 Years', 'A rolling view, giving structural megatrends and SCALE inflections time to compound.'],
            ['Type', 'Flexi-cap', 'Long-only and sector-agnostic, spanning market-cap tiers.'],
            ['Concentrated portfolio', '15–25 Stocks', 'A focused portfolio benchmarked against the MSCI India.'],
            ['Structure', 'Category III AIF (GIFT IFSC)', 'Under IFSCA registration (IFSC/AIF3/2024-25/0187).'],
          ]),
        },
        {
          __component: 'common.main-section',
          label: 'Access & Disclosures',
          name: 'Offshore access, confirmed directly.',
          description:
            'Eligibility for non-retail / restricted scheme participation, minimum subscription, onboarding mechanics, current NAV, portfolio disclosures, and the applicable Private Placement Memorandum (PPM) should be reviewed directly with ValueQuest.',
          button: contactButton('Discuss global access'),
        },
      ],
    }),
    offshorePage({
      name: 'S.C.A.L.E. II Offshore Fund',
      slug: 'scale-ii-offshore-fund',
      label: 'Offshore Public Markets / Category III AIF (GIFT IFSC)',
      description:
        'An offshore access route into SCALE Fund II for eligible offshore investors with visible economics and a credible path to scale.',
      categoryId: publicMarketsId,
      seo: defaultSeo,
      sections: [
        {
          __component: 'common.main-section',
          label: 'The strategy',
          name: 'Offshore investment in growth and late-stage companies.',
          description:
            'It applies a long-only, flexi-cap, sector-agnostic approach and the GRIP (Growth at Inflexion Points) style to back companies riding multi-year megatrends and exhibiting SCALE change.',
        },
        {
          __component: 'common.main-section',
          label: 'Portfolio expression',
          name: 'Cross-border structures for global mandates.',
          description:
            'Positions are evaluated over a long horizon rather than short-term market swings, starting with the picks and shovels within structural megatrends.',
          stat_items: statItems([
            ['Investment horizon', '3–5 Years', 'A rolling view, giving megatrends and SCALE inflections time to compound.'],
            ['Type', 'Flexi-cap', 'Long-only and sector-agnostic Indian equity strategy.'],
            ['Concentrated portfolio', '15–25 Stocks', 'Concentrated stock selection benchmarked against MSCI India.'],
            ['Structure', 'Category III AIF', 'Open-ended GIFT IFSC Restricted Scheme (non-retail).'],
          ]),
        },
        {
          __component: 'common.grouped-section',
          label: 'Portfolio',
          name: 'Investee Companies',
          groups: [
            {
              name: 'Late Stage',
              items: companies([
                ['Waaree Energies Ltd.', 'Energy Transition'],
                ['RR Kabel', 'Specialty Manufacturing & Industrials'],
                ['Zaggle Prepaid Ocean Services Ltd.', 'Fintech'],
                ['TBO Tek', 'Traveltech'],
                ['Unimech Aerospace', 'Specialty Manufacturing & Industrials'],
                ['Solarworld', 'Energy Transition'],
              ]),
            },
            {
              name: 'Growth Stage',
              items: companies([
                ['Jupiter International', 'Energy Transition'],
                ['Edunetwork Pvt. Ltd. (Rentomojo)', 'Consumer Tech'],
                ['Sabine Hospitals', 'Pharma & Healthcare'],
                ['Naffa Innovations (‘Tonetag’)', 'Fintech'],
                ['Purple Style Labs (Pernia Pop-Up)', 'Consumer'],
                ['August Jewelry (Melorra)', 'Consumer'],
                ['Veeda Clinical Research', 'Pharma & Healthcare'],
                ['Wow Momo Foods', 'Consumer'],
              ]),
            },
          ],
        },
        {
          __component: 'common.main-section',
          label: 'Access',
          name: 'Scheme terms and eligibility, confirmed directly.',
          description:
            'Reach out for eligibility criteria for the non-retail restricted scheme, share classes, minimums, NAV, and scheme disclosures are subject to jurisdiction and current fund documentation.',
          button: contactButton('Discuss global access'),
        },
      ],
    }),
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
    const strategies = buildStrategies(socialId, categoryMap, chartSamples).filter(
      (item) => !ONLY || ONLY.includes(item.slug)
    );
    const unknown = (ONLY ?? []).filter((slug) => !strategies.some((item) => item.slug === slug));
    if (unknown.length) throw new Error(`Unknown slug in --only: ${unknown.join(', ')}`);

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
