'use strict';

const { encryptPii } = require('../pii-encryption');
const zohoCrm = require('../zoho-crm');

describe('zoho-crm utility', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      ZOHO_CRM_ENABLED: 'true',
      ZOHO_ACCOUNTS_URL: 'https://accounts.zoho.in',
      ZOHO_API_DOMAIN: 'https://www.zohoapis.in',
      ZOHO_CLIENT_ID: 'cid',
      ZOHO_CLIENT_SECRET: 'csec',
      ZOHO_REFRESH_TOKEN: 'rtok',
      ZOHO_LEADS_MODULE: 'Leads',
      ZOHO_LEAD_SOURCE: 'Direct',
      ZOHO_MAX_RETRIES: '2',
      LEADS_ENCRYPTION_KEY: 'test-leads-encryption-key-for-jest',
    };
    zohoCrm.clearTokenCache();
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('mapLeadToZohoPayload maps contact fields and locale cleanly', () => {
    const mapped = zohoCrm.mapLeadToZohoPayload({
      name: '  Aarav Sharma ',
      email: 'AARAV@Example.COM ',
      mobile: '9876543210',
      details: 'Interested in funds',
      locale: 'en-US',
    });

    expect(mapped).toEqual({
      Last_Name: 'Aarav Sharma',
      Full_Name: 'Aarav Sharma',
      Email: 'aarav@example.com',
      Phone: '9876543210',
      Description: 'Interested in funds',
      Lead_Source: 'Direct',
      Country: 'United States',
    });
  });

  test('caches access token across calls and refreshes once on 401', async () => {
    let tokenCalls = 0;
    let leadPostCalls = 0;

    global.fetch = jest.fn(async (url) => {
      if (String(url).includes('/oauth/v2/token')) {
        tokenCalls += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            access_token: `tok-${tokenCalls}`,
            expires_in: 3600,
            api_domain: 'https://www.zohoapis.in',
          }),
        };
      }

      leadPostCalls += 1;
      if (leadPostCalls === 2) {
        return {
          ok: false,
          status: 401,
          json: async () => ({ code: 'INVALID_TOKEN' }),
        };
      }

      return {
        ok: true,
        status: 201,
        json: async () => ({
          data: [{ status: 'success', details: { id: `rec-${leadPostCalls}` } }],
        }),
      };
    });

    const r1 = await zohoCrm.insertSingleLead({ name: 'User One', email: 'u1@example.com' });
    expect(r1).toEqual({ ok: true, recordId: 'rec-1', error: null });
    expect(tokenCalls).toBe(1);

    // Second call uses cached token, gets 401, refreshes once, and succeeds on retry
    const r2 = await zohoCrm.insertSingleLead({ name: 'User Two', email: 'u2@example.com' });
    expect(r2).toEqual({ ok: true, recordId: 'rec-3', error: null });
    expect(tokenCalls).toBe(2);
    expect(leadPostCalls).toBe(3);
  });

  test('syncPendingLeads decrypts PII, batches to Zoho, and updates synced / error_count', async () => {
    const rows = [
      {
        id: 101,
        name: encryptPii('Priya Nair'),
        email: encryptPii('priya@example.com'),
        mobile: encryptPii('9123456789'),
        message: 'Hello',
        consent: true,
        locale: 'en-IN',
        synced: false,
        error_count: 0,
      },
      {
        id: 102,
        name: encryptPii('Bad Lead'),
        email: encryptPii('bad@example.com'),
        mobile: encryptPii('9000000000'),
        message: 'Oops',
        consent: false,
        locale: 'en-US',
        synced: false,
        error_count: 1,
      },
    ];

    global.fetch = jest.fn(async (url, init) => {
      if (String(url).includes('/oauth/v2/token')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            access_token: 'tok-batch',
            expires_in: 3600,
            api_domain: 'https://www.zohoapis.in',
          }),
        };
      }

      const body = JSON.parse(init.body);
      expect(body.data).toHaveLength(2);
      expect(body.data[0].Email).toBe('priya@example.com');
      expect(body.data[0].Country).toBe('India');
      expect(body.data[1].Country).toBe('United States');

      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { status: 'success', details: { id: 'zoho-101' } },
            { status: 'error', code: 'INVALID_DATA', message: 'invalid data' },
          ],
        }),
      };
    });

    const updates = [];
    const mockStrapi = {
      log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
      db: {
        query: () => ({
          findMany: async () => rows,
          update: async (args) => {
            updates.push(args);
          },
        }),
      },
    };

    const summary = await zohoCrm.syncPendingLeads({ strapi: mockStrapi });
    expect(summary).toEqual({ processed: 2, synced: 1, failed: 1 });
    expect(updates).toEqual([
      { where: { id: 101 }, data: { synced: true } },
      { where: { id: 102 }, data: { synced: false, error_count: 2 } },
    ]);
  });

  test('when ZOHO_CRM_ENABLED=false, isEnabled is false and syncPendingLeads skips without calling fetch', async () => {
    process.env.ZOHO_CRM_ENABLED = 'false';
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy;

    expect(zohoCrm.isEnabled()).toBe(false);

    const findManySpy = jest.fn();
    const mockStrapi = {
      log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
      db: { query: () => ({ findMany: findManySpy }) },
    };

    const res = await zohoCrm.syncPendingLeads({ strapi: mockStrapi });
    expect(res.skipped).toBe(true);
    expect(findManySpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
