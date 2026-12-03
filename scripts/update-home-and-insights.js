'use strict';

/**
 * Updates:
 * 1. `cta_text: "Read more"` on all published `insight` and `news-item` entries where missing.
 * 2. `home` single type:
 *    - Section 2 (`About us`): `alternate_stat: "~$3.31B"` on first stat + updated copy
 *    - Section 3 (`Our approach`): updated copy
 *    - `common.insight-section`: relational `insights` (`still-flying-high`, `indias-ai-opportunity-beyond-the-benchmark`)
 * 3. `investment-category` entries (`public-markets`, `private-equity`):
 *    - `common.insight-section`: relational `insights` (`still-flying-high`, `indias-ai-opportunity-beyond-the-benchmark`)
 */

const path = require('path');
const PROJECT_ROOT = path.resolve(__dirname, '..');

async function ensureCtaText(app, uid) {
  const entries = await app.documents(uid).findMany({ status: 'published' });
  let updated = 0;
  for (const entry of entries) {
    if (!entry.cta_text) {
      await app.documents(uid).update({
        documentId: entry.documentId,
        data: { cta_text: 'Read more' },
        status: 'published',
      });
      updated++;
    }
  }
  console.log(`[update] ${uid}: set cta_text="Read more" on ${updated}/${entries.length} entries`);
  return entries;
}

function stripIds(obj) {
  if (Array.isArray(obj)) return obj.map(stripIds);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === 'id' || k === 'documentId') continue;
      if (v && typeof v === 'object' && 'id' in v && 'url' in v) {
        out[k] = v.id;
      } else {
        out[k] = stripIds(v);
      }
    }
    return out;
  }
  return obj;
}

async function run() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');
  let app;

  try {
    const appContext = await compileStrapi({ appDir: PROJECT_ROOT });
    app = await createStrapi(appContext).load();

    const insights = await ensureCtaText(app, 'api::insight.insight');
    await ensureCtaText(app, 'api::news-item.news-item');

    const targetSlugs = [
      'still-flying-high',
      'indias-ai-opportunity-beyond-the-benchmark',
    ];
    const linkedInsightIds = targetSlugs
      .map((s) => insights.find((i) => i.slug === s)?.documentId)
      .filter(Boolean);

    if (linkedInsightIds.length === 0) {
      throw new Error('Could not find target insight documentIds to link');
    }
    console.log('[update] Linking insight documentIds:', linkedInsightIds);

    // 1. Update Home
    const home = await app.documents('api::home.home').findFirst({
      status: 'published',
      populate: {
        content: {
          on: {
            'common.hero-banner': { populate: { banners: { populate: ['desktop_image', 'mobile_image'] } } },
            'common.main-section': { populate: { button: { populate: ['buttonIcon', 'media'] }, grid_items: { populate: { button: true } }, list_items: { populate: { button: true } }, stat_items: true } },
            'common.insight-section': { populate: ['insights', 'news_items'] },
            'common.bottom-link': { populate: { button: { populate: ['buttonIcon', 'media'] } } },
          },
        },
      },
    });

    if (home && Array.isArray(home.content)) {
      const updatedContent = home.content.map((block) => {
        const clean = stripIds(block);
        if (clean.__component === 'common.main-section') {
          if (clean.label === 'Our platform' || clean.label === 'About us') {
            clean.label = 'About us';
            clean.description =
              'Our origins in independent research continue to shape how we invest today. Over time, that foundation has evolved into a multi-asset investment platform serving individuals, family offices and institutions.';
            if (Array.isArray(clean.stat_items) && clean.stat_items.length > 0) {
              clean.stat_items[0].alternate_stat = '~$3.31B';
            }
          } else if (clean.label === 'Our research process' || clean.label === 'Our approach') {
            clean.label = 'Our approach';
            clean.name = 'From broad opportunity to conviction.';
            clean.description =
              'We identify emerging opportunities through macro research, then validate them through bottom-up analysis. The result is a focused approach to capital allocation across investment vehicles.';
          }
        } else if (clean.__component === 'common.insight-section') {
          clean.insights = linkedInsightIds;
          clean.news_items = [];
        }
        return clean;
      });

      await app.documents('api::home.home').update({
        documentId: home.documentId,
        data: { content: updatedContent },
        status: 'published',
      });
      console.log(`[update] Updated & published home (documentId=${home.documentId})`);
    }

    // 2. Update Investment Categories
    const categories = await app.documents('api::investment-category.investment-category').findMany({
      status: 'published',
      populate: {
        content: {
          on: {
            'common.hero-banner': { populate: { banners: { populate: ['desktop_image', 'mobile_image'] } } },
            'common.quote-section': true,
            'common.main-section': { populate: { button: { populate: ['buttonIcon', 'media'] }, grid_items: { populate: { button: true } }, list_items: { populate: { button: true } }, stat_items: true } },
            'common.grouped-section': { populate: { button: true, groups: { populate: { items: { populate: ['image', 'button'] } } } } },
            'common.steps-section': { populate: { items: { populate: { button: true } } } },
            'common.insight-section': { populate: ['insights', 'news_items'] },
            'common.bottom-link': { populate: { button: { populate: ['buttonIcon', 'media'] } } },
          },
        },
      },
    });

    for (const cat of categories) {
      if (!Array.isArray(cat.content)) continue;
      const updatedContent = cat.content.map((block) => {
        const clean = stripIds(block);
        if (clean.__component === 'common.insight-section') {
          clean.insights = linkedInsightIds;
          clean.news_items = [];
        }
        return clean;
      });

      await app.documents('api::investment-category.investment-category').update({
        documentId: cat.documentId,
        data: { content: updatedContent },
        status: 'published',
      });
      console.log(`[update] Updated & published investment-category "${cat.slug}" (documentId=${cat.documentId})`);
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
    console.error('[update-home-and-insights] Failed:', err);
    process.exit(1);
  });
