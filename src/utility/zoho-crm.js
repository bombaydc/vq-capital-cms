'use strict';

/**
 * Zoho CRM v8 Contacts integration utility.
 *
 * - Caches OAuth access tokens in memory (with single-flight refresh) to stay
 *   well within Zoho's 10-refreshes-per-10-minutes limit.
 * - Maps both Contact Form (`lead-contact`) and Newsletter Subscription
 *   (`lead-news-letter`) records to Zoho CRM v8 `Contacts` payloads.
 * - Supports immediate single-record submission and batched fallback sync
 *   (up to 100 records per Zoho v8 API call).
 */

const { readPii } = require('./pii-encryption');

const ZOHO_BATCH_LIMIT = 100;
const TOKEN_EXPIRY_BUFFER_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 15000;
const MAX_ERROR_LENGTH = 1000;
const BIO_PREFIX = 'Web Form : ';
const BIO_MAX_LENGTH = 1999; // Keep strictly under 2,000 characters per Zoho spec

let tokenCache = {
  accessToken: null,
  apiDomain: null,
  expiresAt: 0,
};
let inFlightRefresh = null;
let isSyncRunning = false;

function getConfig() {
  const maxRetriesRaw = Number.parseInt(process.env.ZOHO_MAX_RETRIES ?? '2', 10);
  const timeoutRaw = Number.parseInt(process.env.ZOHO_REQUEST_TIMEOUT_MS ?? String(DEFAULT_TIMEOUT_MS), 10);
  const triggerRaw = process.env.ZOHO_TRIGGER ?? 'workflow';

  return {
    enabled: String(process.env.ZOHO_CRM_ENABLED || 'false').toLowerCase() === 'true',
    accountsUrl: (process.env.ZOHO_ACCOUNTS_URL || 'https://accounts.zoho.in').replace(/\/$/, ''),
    apiDomain: (process.env.ZOHO_API_DOMAIN || 'https://sandbox.zohoapis.in').replace(/\/$/, ''),
    clientId: process.env.ZOHO_CLIENT_ID || '',
    clientSecret: process.env.ZOHO_CLIENT_SECRET || '',
    refreshToken: process.env.ZOHO_REFRESH_TOKEN || '',
    moduleName: process.env.ZOHO_CONTACTS_MODULE || process.env.ZOHO_LEADS_MODULE || 'Contacts',
    referenceSource: process.env.ZOHO_REFERENCE_SOURCE || 'Corporate Website',
    trigger: String(triggerRaw)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    maxRetries: Number.isFinite(maxRetriesRaw) && maxRetriesRaw >= 0 ? maxRetriesRaw : 2,
    timeoutMs: Number.isFinite(timeoutRaw) && timeoutRaw > 0 ? timeoutRaw : DEFAULT_TIMEOUT_MS,
  };
}

function isEnabled() {
  const cfg = getConfig();
  return cfg.enabled && Boolean(cfg.clientId && cfg.clientSecret && cfg.refreshToken);
}

function clearTokenCache() {
  tokenCache = { accessToken: null, apiDomain: null, expiresAt: 0 };
}

function truncateError(err) {
  const msg = typeof err === 'string' ? err : (err?.message || JSON.stringify(err) || 'Unknown Zoho error');
  return msg.length > MAX_ERROR_LENGTH ? `${msg.slice(0, MAX_ERROR_LENGTH)}...` : msg;
}

/**
 * Split a full name into `{ First_Name, Last_Name }` per Zoho spec:
 * - Multiple words: first word(s) in `First_Name`, last word in `Last_Name`
 * - Single word: put in `Last_Name` only
 * - No name (e.g., newsletter subscription): fall back to `email` in `Last_Name`
 */
function splitName(fullName, fallbackEmail) {
  const cleaned = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return {
      Last_Name: (String(fallbackEmail || '').trim().toLowerCase() || '-').slice(0, 80),
    };
  }
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return { Last_Name: parts[0].slice(0, 80) };
  }
  const lastName = parts.pop();
  const firstName = parts.join(' ');
  return {
    First_Name: firstName.slice(0, 40),
    Last_Name: lastName.slice(0, 80),
  };
}

/**
 * Exchange the configured Zoho OAuth refresh token for a short-lived access token.
 * Deduplicates concurrent refreshes.
 */
async function refreshAccessToken() {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const cfg = getConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    throw new Error('Missing Zoho OAuth credentials (ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN).');
  }

  inFlightRefresh = (async () => {
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: cfg.refreshToken,
    });

    const response = await fetch(`${cfg.accountsUrl}/oauth/v2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });

    const json = await response.json().catch(() => ({}));
    if (!response.ok || !json.access_token) {
      throw new Error(`Zoho OAuth refresh failed (${response.status}): ${json.error || json.message || 'No access_token returned'}`);
    }

    const expiresInMs = Number(json.expires_in || 3600) * 1000;
    // Prefer explicitly configured ZOHO_API_DOMAIN (so sandbox.zohoapis.in is never overridden by token api_domain).
    const resolvedDomain = (process.env.ZOHO_API_DOMAIN || json.api_domain || cfg.apiDomain).replace(/\/$/, '');

    tokenCache = {
      accessToken: json.access_token,
      apiDomain: resolvedDomain,
      expiresAt: Date.now() + Math.max(expiresInMs - TOKEN_EXPIRY_BUFFER_MS, 30_000),
    };

    return tokenCache;
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

/**
 * Return a valid cached Zoho access token + API domain, refreshing if expired.
 */
async function getAccessToken({ forceRefresh = false } = {}) {
  if (!forceRefresh && tokenCache.accessToken && Date.now() < tokenCache.expiresAt) {
    return tokenCache;
  }
  return refreshAccessToken();
}

/**
 * Map a Strapi Contact or Newsletter submission into a Zoho CRM v8 `Contacts` record.
 *
 * @param {object} lead
 * @param {string} [lead.name]
 * @param {string} [lead.email]
 * @param {string} [lead.mobile]
 * @param {string} [lead.number]
 * @param {string} [lead.details]
 * @param {string} [lead.message]
 * @param {string} [lead.formType] - 'contact' | 'newsletter'
 * @returns {Record<string, unknown>}
 */
function mapLeadToZohoPayload(lead) {
  const cfg = getConfig();
  const email = String(lead?.email || '').trim().toLowerCase();
  const mobile = String(lead?.mobile ?? lead?.number ?? '').trim();
  const rawMessage = String(lead?.details ?? lead?.message ?? '').trim();
  const isNewsletter = lead?.formType === 'newsletter';

  const record = {
    ...splitName(lead?.name, email),
    Reference_Source: cfg.referenceSource,
  };

  if (email) {
    record.Email = email.slice(0, 100);
  }
  if (mobile) {
    record.Mobile = mobile.slice(0, 30);
  }
  if (isNewsletter) {
    record.BIO = rawMessage ? `${BIO_PREFIX}${rawMessage}`.slice(0, BIO_MAX_LENGTH) : '';
  } else if (rawMessage) {
    record.BIO = `${BIO_PREFIX}${rawMessage}`.slice(0, BIO_MAX_LENGTH);
  }

  return record;
}

/**
 * POST up to 100 mapped records to Zoho CRM v8 `POST /crm/v8/{module}`.
 * Retries once on HTTP 401 by refreshing the OAuth access token.
 */
async function postZohoChunk(zohoRecords) {
  const cfg = getConfig();
  const payload = { data: zohoRecords };
  if (cfg.trigger.length > 0) {
    payload.trigger = cfg.trigger;
  }

  const sendRequest = async (forceRefresh) => {
    const auth = await getAccessToken({ forceRefresh });
    const url = `${auth.apiDomain}/crm/v8/${encodeURIComponent(cfg.moduleName)}`;
    return fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Zoho-oauthtoken ${auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });
  };

  let response = await sendRequest(false);
  if (response.status === 401) {
    clearTokenCache();
    response = await sendRequest(true);
  }

  const json = await response.json().catch(() => ({}));
  if (!response.ok || !Array.isArray(json.data)) {
    const errMsg = `Zoho insert failed (${response.status}): ${json.message || json.code || JSON.stringify(json)}`;
    throw new Error(errMsg);
  }

  return json.data.map((item) => {
    if (item?.status === 'success' && item?.details?.id) {
      return {
        ok: true,
        recordId: String(item.details.id),
        error: null,
      };
    }
    const detailText = item?.details ? ` (${JSON.stringify(item.details)})` : '';
    return {
      ok: false,
      recordId: null,
      error: truncateError(`${item?.code || 'ERROR'}: ${item?.message || 'Zoho rejected record'}${detailText}`),
    };
  });
}

/**
 * Insert a batch of plaintext lead objects into Zoho CRM v8.
 * Chunks automatically at 100 records per API request.
 *
 * @param {Array<object>} leads
 * @returns {Promise<Array<{ ok: boolean, recordId: string|null, error: string|null }>>}
 */
async function insertLeads(leads) {
  if (!Array.isArray(leads) || leads.length === 0) {
    return [];
  }

  const results = [];
  for (let i = 0; i < leads.length; i += ZOHO_BATCH_LIMIT) {
    const chunk = leads.slice(i, i + ZOHO_BATCH_LIMIT);
    const zohoRecords = chunk.map(mapLeadToZohoPayload);
    try {
      const chunkResults = await postZohoChunk(zohoRecords);
      results.push(...chunkResults);
    } catch (err) {
      const errorText = truncateError(err);
      for (let j = 0; j < chunk.length; j += 1) {
        results.push({ ok: false, recordId: null, error: errorText });
      }
    }
  }
  return results;
}

/**
 * Insert a single plaintext contact/newsletter object into Zoho CRM v8.
 */
async function insertSingleLead(lead) {
  const [result] = await insertLeads([lead]);
  return result || { ok: false, recordId: null, error: 'Empty Zoho insert result' };
}

async function syncCollection({ strapi, uid, formType, maxRetries }) {
  const pendingRows = await strapi.db.query(uid).findMany({
    where: {
      publishedAt: { $notNull: true },
      $and: [
        {
          $or: [
            { synced: { $eq: false } },
            { synced: { $null: true } },
          ],
        },
        {
          $or: [
            { error_count: { $lt: maxRetries } },
            { error_count: { $null: true } },
          ],
        },
      ],
    },
    orderBy: { createdAt: 'asc' },
  });

  if (!pendingRows || pendingRows.length === 0) {
    return { processed: 0, synced: 0, failed: 0 };
  }

  const decryptedLeads = pendingRows.map((row) => ({
    formType,
    name: formType === 'contact' ? (readPii(row.name) || '') : '',
    email: readPii(row.email) || '',
    mobile: formType === 'contact' ? (readPii(row.mobile) || '') : '',
    message: formType === 'contact' ? (row.message || '') : '',
    locale: row.lead_locale || row.locale || 'en-IN',
  }));

  const results = await insertLeads(decryptedLeads);

  let synced = 0;
  let failed = 0;

  for (let i = 0; i < pendingRows.length; i += 1) {
    const row = pendingRows[i];
    const res = results[i];
    const nextErrorCount = Number(row.error_count || 0) + 1;

    if (res?.ok) {
      synced += 1;
      await strapi.db.query(uid).update({
        where: { id: row.id },
        data: { synced: true },
      });
    } else {
      failed += 1;
      strapi.log.warn(`[zoho-crm] Failed to sync ${formType} id=${row.id}: ${res?.error || 'Unknown error'}`);
      await strapi.db.query(uid).update({
        where: { id: row.id },
        data: {
          synced: false,
          error_count: nextErrorCount,
        },
      });
    }
  }

  return { processed: pendingRows.length, synced, failed };
}

/**
 * Fallback batch sync for Strapi cron: fetches `synced: false` records under
 * `ZOHO_MAX_RETRIES` from both `lead-contact` and `lead-news-letter`, decrypts
 * PII via `readPii()`, pushes them to Zoho CRM v8 Contacts, and updates status.
 *
 * @param {{ strapi: object }} ctx
 */
async function syncPendingLeads({ strapi }) {
  if (!isEnabled()) {
    return { skipped: true, reason: 'Zoho CRM integration is disabled or missing credentials.' };
  }
  if (isSyncRunning) {
    return { skipped: true, reason: 'Zoho CRM sync is already running.' };
  }

  isSyncRunning = true;
  const cfg = getConfig();

  try {
    const contactSummary = await syncCollection({
      strapi,
      uid: 'api::lead-contact.lead-contact',
      formType: 'contact',
      maxRetries: cfg.maxRetries,
    });
    const newsletterSummary = await syncCollection({
      strapi,
      uid: 'api::lead-news-letter.lead-news-letter',
      formType: 'newsletter',
      maxRetries: cfg.maxRetries,
    });

    const processed = contactSummary.processed + newsletterSummary.processed;
    const synced = contactSummary.synced + newsletterSummary.synced;
    const failed = contactSummary.failed + newsletterSummary.failed;

    if (processed > 0) {
      strapi.log.info(`[zoho-crm] Fallback sync complete: processed=${processed}, synced=${synced}, failed=${failed}`);
    }
    return { processed, synced, failed, contact: contactSummary, newsletter: newsletterSummary };
  } catch (err) {
    strapi.log.error(`[zoho-crm] Fallback sync error: ${err.message}`);
    return { processed: 0, synced: 0, failed: 0, error: err.message };
  } finally {
    isSyncRunning = false;
  }
}

module.exports = {
  getConfig,
  isEnabled,
  clearTokenCache,
  getAccessToken,
  splitName,
  mapLeadToZohoPayload,
  insertLeads,
  insertSingleLead,
  syncPendingLeads,
};
