'use strict';

/**
 * One-time / idempotent i18n migration script:
 * 1. Ensures `en-IN` (default) and `en-US` locales exist.
 * 2. Migrates existing `locale='en'` or `locale IS NULL` rows to `en-IN` in DB
 *    (preserving all documentIds, components, media, and relations).
 * 3. Clones any `en-IN` published document missing an `en-US` localization into `en-US`
 *    (so both `data/en-IN/<file>.json` and `data/en-US/<file>.json` are populated).
 * 4. Optionally exports all localized + non-localized JSONs when `--export` is passed.
 *
 * Usage:
 *   node scripts/migrate-i18n-locales.js
 *   node scripts/migrate-i18n-locales.js --export
 */

const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const EXPORT_JSON = process.argv.includes('--export');

const LOCALIZED_UIDS = [
  'api::insight.insight',
  'api::news-item.news-item',
  'api::investment-category.investment-category',
  'api::leader.leader',
  'api::about.about',
  'api::career.career',
  'api::common.common',
  'api::contact-page.contact-page',
  'api::home.home',
  'api::insight-page.insight-page',
  'api::investment-philosophy.investment-philosophy',
  'api::investment-strategy.investment-strategy',
  'api::investment-vehicle.investment-vehicle',
  'api::leadership.leadership',
  'api::legal-page.legal-page',
  'api::newsroom.newsroom',
  'api::seo-page.seo-page',
];

function cleanForCreate(obj, isRoot = true, validRelationDocIds = null) {
  if (Array.isArray(obj)) {
    return obj
      .map((item) => cleanForCreate(item, false, validRelationDocIds))
      .filter((item) => item !== undefined);
  }
  if (obj && typeof obj === 'object') {
    // Media object -> return numeric id
    if (!isRoot && 'id' in obj && 'url' in obj && 'mime' in obj) {
      return obj.id;
    }
    // Populated relation object -> return documentId (only in Pass 2 when validRelationDocIds is provided)
    if (!isRoot && 'documentId' in obj && !('__component' in obj)) {
      if (!validRelationDocIds) return undefined;
      return validRelationDocIds.has(obj.documentId) ? obj.documentId : undefined;
    }
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (['id', 'documentId', 'createdAt', 'updatedAt', 'publishedAt', 'locale', 'localizations'].includes(k)) {
        continue;
      }
      const cleaned = cleanForCreate(v, false, validRelationDocIds);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }
  return obj;
}

function buildComponentPopulate(app, compUid, depth = 0) {
  if (depth > 4) return true;
  const comp = app.components?.[compUid];
  if (!comp?.attributes) return true;
  const pop = {};
  for (const [k, attr] of Object.entries(comp.attributes)) {
    if (attr.type === 'media' || attr.type === 'relation') {
      pop[k] = true;
    } else if (attr.type === 'component') {
      pop[k] = buildComponentPopulate(app, attr.component, depth + 1);
    }
  }
  return Object.keys(pop).length ? { populate: pop } : true;
}

function buildDeepPopulate(app, schema) {
  const populate = {};
  for (const [attrName, attr] of Object.entries(schema.attributes || {})) {
    if (attr.type === 'media' || attr.type === 'relation') {
      populate[attrName] = true;
    } else if (attr.type === 'component') {
      populate[attrName] = buildComponentPopulate(app, attr.component, 0);
    } else if (attr.type === 'dynamiczone') {
      const on = {};
      for (const comp of attr.components || []) {
        on[comp] = buildComponentPopulate(app, comp, 0);
      }
      populate[attrName] = { on };
    }
  }
  return populate;
}

async function run() {
  process.chdir(PROJECT_ROOT);
  require('dotenv').config({ path: path.join(PROJECT_ROOT, '.env') });

  const { createStrapi } = require('@strapi/strapi');
  const app = await createStrapi({ distDir: './dist' }).load();

  try {
    // 1. Migrate any bare 'en' or NULL locale rows to 'en-IN'
    for (const uid of LOCALIZED_UIDS) {
      const model = app.getModel(uid);
      if (!model?.collectionName) continue;
      const updated = await app.db
        .connection(model.collectionName)
        .where('locale', 'en')
        .orWhereNull('locale')
        .update({ locale: 'en-IN' });
      if (updated > 0) {
        console.log(`[migrate-i18n] ${uid} (${model.collectionName}): migrated ${updated} row(s) -> en-IN`);
      }
    }

    // 2. Two-pass clone of published en-IN entries into en-US where missing:
    //    Pass 1 creates all en-US entries without cross-document relations so
    //    collection order never causes `Invalid relations` errors.
    //    Pass 2 attaches relations once all en-US targets exist.
    const docsByUid = new Map();
    const clonedDocIds = new Set();
    const validEnUsDocIds = new Set();

    for (const uid of LOCALIZED_UIDS) {
      const schema = app.getModel(uid);
      const populate = buildDeepPopulate(app, schema);
      const inDocs = await app.documents(uid).findMany({
        locale: 'en-IN',
        status: 'published',
        populate,
        limit: 200,
      });
      docsByUid.set(uid, inDocs);

      let cloned = 0;
      for (const doc of inDocs) {
        const existingUs = await app.documents(uid).findOne({
          documentId: doc.documentId,
          locale: 'en-US',
          status: 'published',
        });
        if (existingUs) {
          validEnUsDocIds.add(doc.documentId);
          continue;
        }

        const payload = cleanForCreate(doc, true, null);
        if (doc.slug) payload.slug = doc.slug;

        await app.documents(uid).update({
          documentId: doc.documentId,
          locale: 'en-US',
          data: payload,
          status: 'published',
        });
        cloned++;
        clonedDocIds.add(`${uid}:${doc.documentId}`);
        validEnUsDocIds.add(doc.documentId);
      }
      console.log(`[migrate-i18n] ${uid}: en-IN=${inDocs.length}, cloned to en-US=${cloned}`);
    }

    // Pass 2: link relations for newly cloned en-US documents
    if (clonedDocIds.size > 0) {
      for (const uid of LOCALIZED_UIDS) {
        const inDocs = docsByUid.get(uid) || [];
        for (const doc of inDocs) {
          if (!clonedDocIds.has(`${uid}:${doc.documentId}`)) continue;
          const payload = cleanForCreate(doc, true, validEnUsDocIds);
          if (doc.slug) payload.slug = doc.slug;
          try {
            await app.documents(uid).update({
              documentId: doc.documentId,
              locale: 'en-US',
              data: payload,
              status: 'published',
            });
          } catch (relErr) {
            console.warn(`[migrate-i18n] Skipping relations for ${uid} (${doc.documentId}): ${relErr.message}`);
          }
        }
      }
    }

    // 3. Export all JSONs (data/en-IN/*, data/en-US/*, and root default) + Meilisearch bulk sync if enabled
    if (EXPORT_JSON) {
      const { syncJSON } = require(path.join(PROJECT_ROOT, 'src/workers/upload-s3'));
      const { syncMeiliPayloads } = require(path.join(PROJECT_ROOT, 'src/workers/search-indexer'));
      const { isTrue } = require(path.join(PROJECT_ROOT, 'src/utils/optional-deps'));
      const jsonRoutes = require(path.join(PROJECT_ROOT, 'src/workers/json-routes'));
      const meiliEnabled = isTrue(process.env.MEILI_ENABLE);

      for (const key of Object.keys(jsonRoutes)) {
        const uid = `api::${key}.${key}`;
        const res = await syncJSON(uid);
        console.log(`[migrate-i18n] Export ${uid}: ${res.status} (${res.status_code}) -> ${res.fileName}`);
        if (meiliEnabled && res.status && res.searchable !== false) {
          await syncMeiliPayloads(res);
        }
      }
    }
  } finally {
    await app.destroy();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[migrate-i18n] Failed:', err);
    if (err?.details?.errors) {
      console.error('[migrate-i18n] Details:', JSON.stringify(err.details.errors, null, 2));
    }
    process.exit(1);
  });
