'use strict';

/**
 * Ensures the featured Insight entries exist in `api::insight.insight` (reusing
 * existing published entries by slug, or creating & publishing them if missing)
 * and returns their `documentId` array for relational linking in `common.insight-section`.
 */

const FEATURED_INSIGHTS = [
  {
    slug: 'still-flying-high',
    name: 'Still Flying High',
    category: 'Deep Dive',
    label: 'Insights / Deep Dive',
    label_value: '20 Nov 2026',
    description:
      'India’s aerospace opportunity, fourteen months on: what has changed, what has not, and where discipline matters most.',
    is_featured: true,
    cta_text: 'Read more',
    imageKey: 'insight1',
    buttons: [
      {
        buttonText: 'Read more',
        type: 'External',
        buttonType: 'Primary',
        buttonLink: 'https://www.valuequest.in/still-flying-high/',
      },
    ],
  },
  {
    slug: 'indias-ai-opportunity-beyond-the-benchmark',
    name: 'India’s AI Opportunity Beyond the Benchmark',
    category: 'Perspective',
    label: 'Insights / Perspective',
    label_value: '29 Oct 2026',
    description:
      'The absence of an Indian Nvidia does not mean the absence of an Indian opportunity. Ravi Dharamshi on India’s AI opportunity beyond the benchmark.',
    is_featured: false,
    cta_text: 'Read more',
    imageKey: 'insight2',
    buttons: [
      {
        buttonText: 'Read more',
        type: 'External',
        buttonType: 'Primary',
        buttonLink: 'https://www.valuequest.in/indias-ai-opportunity-beyond-the-benchmark/',
      },
    ],
  },
];

async function ensureFeaturedInsights(app, imageMap = {}) {
  const documentIds = [];

  for (const item of FEATURED_INSIGHTS) {
    const existing = await app.documents('api::insight.insight').findFirst({
      filters: { slug: { $eq: item.slug } },
      status: 'published',
    });

    if (existing) {
      documentIds.push(existing.documentId);
      console.log(`[ensure-insights] Reusing existing "${item.slug}" (documentId=${existing.documentId})`);
      continue;
    }

    const { imageKey, ...payload } = item;
    const imageId = imageMap[imageKey];
    const created = await app.documents('api::insight.insight').create({
      data: {
        ...payload,
        ...(imageId ? { image: imageId } : {}),
      },
      status: 'published',
    });
    documentIds.push(created.documentId);
    console.log(`[ensure-insights] Created & published missing "${item.slug}" (documentId=${created.documentId})`);
  }

  return documentIds;
}

module.exports = { ensureFeaturedInsights };
