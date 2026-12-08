'use strict';
const { optionalRequire, isTrue } = require('../utils/optional-deps'); // on-demand SDKs — see src/utils/optional-deps.js

const { parentPort, workerData } = require('worker_threads');
const indexableContentTypes = require('../search-utility/priority-map');

// Set environment variables from workerData
if (workerData?.env) {
    Object.assign(process.env, workerData.env);
}

// Shared sync flag — set to 1 after a successful sync so the cron task can apply cache-control headers
const syncFlag = workerData?.sharedBuffer ? new Int8Array(workerData.sharedBuffer) : null;




/**
 * Search Indexer Worker
 * This file runs in a separate thread.
 * CRITICAL: The global 'strapi' object is NOT available here.
 * * You should use this for:
 * 1. Heavy data transformation (CPU intensive tasks)
 * 2. External API calls (Algolia, Elasticsearch, external db etc.)
 * 3. Independent DB operations (using a separate Knex connection if needed)
 */


const parseDate = (dateStr) => (dateStr ? new Date(dateStr) : null);


if (parentPort) {
    parentPort.on('message', async (task) => {
        try {
            // check task datatype
            if (typeof task !== 'object' || task === null) {
                throw new Error('Invalid task format');
            }

            await performSyncMeiliSearch(task);

            // Signal main thread that a sync completed — cron will apply cache-control headers
            if (syncFlag) {
                syncFlag[0] = 1;
                console.log('[Search Worker] Sync flag set to 1 — cache-control update pending');
            }

            // Notify main thread of success
            parentPort.postMessage({ status: 'success', documentId: task.data?.documentId, model: task.modelName });
        } catch (error) {
            // Send error back to main thread to be logged by Strapi
            parentPort.postMessage({ status: 'error', error: error.message, model: task.modelName });
        }
    });
}

function extractTaskLocales(task) {
    const locales = new Set();
    if (task?.data?.locale) locales.add(task.data.locale);
    if (Array.isArray(task?.data?.entries)) {
        for (const entry of task.data.entries) {
            if (entry?.locale) locales.add(entry.locale);
        }
    }
    if (task?.params?.locale && task.params.locale !== '*') {
        locales.add(task.params.locale);
    }
    return locales.size > 0 ? [...locales] : null;
}

/**
 * Resolve Meilisearch index name:
 * - Localized content type with an active locale -> `<base>_<locale>` (e.g. `insights_en-IN`)
 * - Non-localized content type (`localized: false`) or no locale -> `<base>` (e.g. `insights`)
 */
function resolveMeiliIndexName(fileName, locale = null, localized = true) {
    const baseName = fileName.replace('.json', '');
    return localized && locale ? `${baseName}_${locale}` : baseName;
}

async function syncMeiliPayloads(contentTypeData) {
    if (!isTrue(process.env.MEILI_ENABLE) || contentTypeData?.searchable === false) {
        return;
    }

    const payloads = Array.isArray(contentTypeData.localePayloads) && contentTypeData.localePayloads.length > 0
        ? contentTypeData.localePayloads
        : [{ locale: null, data: contentTypeData.data }];

    try {
        const { MeiliSearch } = optionalRequire('meilisearch');
        const meiliClient = new MeiliSearch({
            host: process.env.MEILI_HOST || 'http://127.0.0.1:7700',
            apiKey: process.env.MEILI_API_KEY || '',
        });

        for (const { locale, data } of payloads) {
            const meiliIndexName = resolveMeiliIndexName(
                contentTypeData.fileName,
                locale,
                contentTypeData.localized !== false
            );
            const raw = data?.data;
            const docs = Array.isArray(raw) ? raw.filter(Boolean) : raw ? [raw] : [];
            const index = meiliClient.index(meiliIndexName);

            try {
                await index.deleteAllDocuments();
            } catch (e) {
                // Index may not exist yet — addDocuments/createIndex below will initialize it
            }

            if (docs.length > 0) {
                const result = await index.addDocuments(docs, { primaryKey: 'documentId' });
                console.log(`MeiliSearch: Indexed ${docs.length} record(s) into index: ${meiliIndexName}`, result);
            } else {
                await meiliClient.createIndex(meiliIndexName, { primaryKey: 'documentId' });
                console.log(`MeiliSearch: Cleared index (0 published records): ${meiliIndexName}`);
            }
        }
    } catch (err) {
        console.error('MeiliSearch indexing error: ', err.message || err);
    }
}

async function performSyncMeiliSearch(task) {
    const { syncJSON } = require('./upload-s3');
    const uid = task?.modelName;
    const locales = extractTaskLocales(task);
    const contentTypeData = await syncJSON(uid, locales);
    console.log('uid: ', uid, ' locale: ', locales ? locales.join(',') : 'all', ' action: ', task.action);
    if (!contentTypeData.status) {
        throw new Error(`JSON sync failed for UID: ${uid} (${contentTypeData.message})`);
    }

    // MEILI_ENABLE arrives as a string ("false" is truthy) — parse it explicitly.
    const meiliEnabled = isTrue(process.env.MEILI_ENABLE);
    if (
        !meiliEnabled ||
        contentTypeData.searchable === false ||
        !['publish', 'unpublish', 'delete'].includes(task.action)
    ) {
        return;
    }

    await syncMeiliPayloads(contentTypeData);
}

module.exports = {
    performSyncMeiliSearch,
    syncMeiliPayloads,
    resolveMeiliIndexName,
    extractTaskLocales,
};
