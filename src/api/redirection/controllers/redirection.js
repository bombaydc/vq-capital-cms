'use strict';

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::redirection.redirection', ({ strapi }) => ({
  async bulkImport(ctx) {
    try {
      const { redirections } = ctx.request.body;

      if (!redirections || !Array.isArray(redirections)) {
        return ctx.badRequest('redirections array is required');
      }

      const result = await strapi.service('api::redirection.redirection').bulkImport(redirections);

      return ctx.send({
        status: true,
        message: 'Bulk import completed',
        data: result,
      });
    } catch (error) {
      console.error('[REDIRECTION] Bulk import error:', error);
      return ctx.internalServerError('Bulk import failed');
    }
  },
}));
