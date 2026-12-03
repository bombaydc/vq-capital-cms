'use strict';

module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/redirections/bulk-import',
      handler: 'redirection.bulkImport',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
