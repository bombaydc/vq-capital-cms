'use strict';

const { createCoreService } = require('@strapi/strapi').factories;

module.exports = createCoreService('api::redirection.redirection', ({ strapi }) => ({
  async bulkImport(redirections) {
    const results = { created: 0, updated: 0, failed: 0, errors: [] };

    for (const item of redirections) {
      try {
        const { oldurl, newurl, redirectiontype } = item;

        if (!oldurl || !newurl) {
          results.failed++;
          results.errors.push({ oldurl, error: 'oldurl and newurl are required' });
          continue;
        }
        // check oldurl != newurl
        if (oldurl === newurl) {
          results.failed++;
          results.errors.push({ oldurl, error: 'oldurl and newurl cannot be the same' });
          continue;
        }

        const existing = await strapi.documents('api::redirection.redirection').findMany({
          filters: { oldurl },
          limit: 1,
        });

        if (existing && existing.length > 0) {
          const record = existing[0];
          await strapi.documents('api::redirection.redirection').update({
            documentId: record.documentId,
            data: { newurl, redirectiontype: redirectiontype || 'redirect_301' },
            status: record.publishedAt ? 'published' : 'draft',
          });
          results.updated++;
        } else {
          await strapi.documents('api::redirection.redirection').create({
            data: { oldurl, newurl, redirectiontype: redirectiontype || 'redirect_301' },
            status: 'published',
          });
          results.created++;
        }
      } catch (error) {
        console.error('[REDIRECTION] Error processing:', item, error);
        results.failed++;
        results.errors.push({ oldurl: item.oldurl, error: error.message });
      }
    }

    return results;
  },
}));
