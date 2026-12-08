import type { Core } from '@strapi/strapi';
import { updateCacheControl } from '../src/workers/cache-control-updater';
import { syncFlag, changedUids } from '../src/workers/sync-flag';
import zohoCrm from '../src/utility/zoho-crm';

/**
 * Cron tasks — enabled with CRON_ENABLED=true (config/server.ts).
 *
 * cacheControlSync: after the search-indexer worker writes a JSON snapshot it
 * sets a shared flag; this task then POSTs the changed content-type UIDs to the
 * frontend revalidate webhook (CACHE_SYNC_WEBHOOK_URL + REVALIDATE_SECRET_TOKEN).
 * Without CACHE_SYNC_WEBHOOK_URL it only clears the flag.
 *
 * zohoLeadSync: fallback batch sync for unsynced `lead-contact` entries
 * (`synced: false` and `error_count < ZOHO_MAX_RETRIES`). Schedule is
 * configurable via `ZOHO_SYNC_CRON_RULE`.
 */
export default ({ env }: Pick<Core.Config.Shared.ConfigParams, 'env'>) => ({
  cacheControlSync: {
    task: async ({ strapi }: { strapi: Core.Strapi }) => {
      await updateCacheControl({ strapi, syncFlag, changedUids });
    },
    options: {
      rule: '* * * * *',
    },
  },
  zohoLeadSync: {
    task: async ({ strapi }: { strapi: Core.Strapi }) => {
      await zohoCrm.syncPendingLeads({ strapi });
    },
    options: {
      rule: env('ZOHO_SYNC_CRON_RULE', '*/5 * * * *'),
    },
  },
});
