'use strict';

const { encryptPii } = require('../pii-encryption');
const zohoCrm = require('../zoho-crm');

describe('zoho-crm Contacts v8 utility', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      ZOHO_CRM_ENABLED: 'true',
      ZOHO_ACCOUNTS_URL: 'https://accounts.zoho.in',
      ZOHO_API_DOMAIN: 'https://sandbox.zohoapis.in',
      ZOHO_CLIENT_ID: 'cid',
      ZOHO_CLIENT_SECRET: 'csec',
      ZOHO_REFRESH_TOKEN: 'rtok',
      ZOHO_CONTACTS_MODULE: 'Contacts',
      ZOHO_REFERENCE_SOURCE: 'Corporate Website',
      ZOHO_TRIGGER: 'workflow',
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

  test('mapLeadToZohoPayload splits multi-word name, prefixes BIO, and sets Reference_Source', () => {
    const mapped = zohoCrm.mapLeadToZohoPayload({
      formType: 'contact',
      name: '  Rahul Sharma ',
      email: 'RAHUL.Sharma@Example.COM ',
      mobile: '+919876543210',
      details: 'I would like to know more about your PMS offerings.',
    });

    expect(mapped).toEqual({
      First_Name: 'Rahul',
      Last_Name: 'Sharma',
      Email: 'rahul.sharma@example.com',
      Mobile: '+919876543210',
      BIO: 'Web Form : I would like to know more about your PMS offerings.',
      Reference_Source: 'Corporate Website',
    });
  });

  test('mapLeadToZohoPayload handles single-word name and trims BIO under 2000 chars', () => {
    const longMsg = 'a'.repeat(2500);
    const mapped = zohoCrm.mapLeadToZohoPayload({
      formType: 'contact',
      name: 'Aarav',
      email: 'aarav@example.com',
      details: longMsg,
    });

    expect(mapped.First_Name).toBeUndefined();
    expect(mapped.Last_Name).toBe('Aarav');
    expect(mapped.BIO.startsWith('Web Form : ')).toBe(true);
    expect(mapped.BIO.length).toBeLessThan(2000);
  });

  test('mapLeadToZohoPayload falls back to "-" when Last_Name and email are both missing', () => {
    const mapped = zohoCrm.mapLeadToZohoPayload({
      formType: 'contact',
      name: '   ',
      email: '',
    });

    expect(mapped.Last_Name).toBe('-');
  });

  test('mapLeadToZohoPayload maps newsletter subscription with email as Last_Name and empty BIO', () => {
    const mapped = zohoCrm.mapLeadToZohoPayload({
      formType: 'newsletter',
      email: 'Subscriber@Example.COM ',
    });

    expect(mapped).toEqual({
      Last_Name: 'subscriber@example.com',
      Email: 'subscriber@example.com',
      BIO: '',
      Reference_Source: 'Corporate Website',
    });
  });

  test('uses configured sandbox ZOHO_API_DOMAIN, sends trigger:["workflow"], and refreshes once on 401', async () => {
    let tokenCalls = 0;
    let postCalls = 0;

    global.fetch = jest.fn(async (url, init) => {
      if (String(url).includes('/oauth/v2/token')) {
        tokenCalls += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            access_token: `tok-${tokenCalls}`,
            expires_in: 3600,
            // Even if Zoho returns www.zohoapis.in, explicit ZOHO_API_DOMAIN wins
            api_domain: 'https://www.zohoapis.in',
          }),
        };
      }

      expect(String(url)).toBe('https://sandbox.zohoapis.in/crm/v8/Contacts');
      const body = JSON.parse(init.body);
      expect(body.trigger).toEqual(['workflow']);

      postCalls += 1;
      if (postCalls === 2) {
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
          data: [{ status: 'success', details: { id: `rec-${postCalls}` } }],
        }),
      };
    });

    const r1 = await zohoCrm.insertSingleLead({ formType: 'contact', name: 'User One', email: 'u1@example.com' });
    expect(r1).toEqual({ ok: true, recordId: 'rec-1', error: null });
    expect(tokenCalls).toBe(1);

    const r2 = await zohoCrm.insertSingleLead({ formType: 'newsletter', email: 'sub@example.com' });
    expect(r2).toEqual({ ok: true, recordId: 'rec-3', error: null });
    expect(tokenCalls).toBe(2);
    expect(postCalls).toBe(3);
  });

  test('syncPendingLeads syncs both lead-contact and lead-news-letter and updates synced / error_count', async () => {
    const contactRows = [
      {
        id: 101,
        name: encryptPii('Priya Nair'),
        email: encryptPii('priya@example.com'),
        mobile: encryptPii('+919123456789'),
        message: 'Hello',
        synced: false,
        error_count: 0,
      },
    ];
    const newsletterRows = [
      {
        id: 201,
        email: encryptPii('news@example.com'),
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
            api_domain: 'https://sandbox.zohoapis.in',
          }),
        };
      }

      const body = JSON.parse(init.body);
      const item = body.data[0];
      if (item.Email === 'priya@example.com') {
        expect(item.First_Name).toBe('Priya');
        expect(item.Last_Name).toBe('Nair');
        return {
          ok: true,
          status: 201,
          json: async () => ({ data: [{ status: 'success', details: { id: 'zoho-101' } }] }),
        };
      }
      expect(item.Last_Name).toBe('news@example.com');
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: [{ status: 'error', code: 'INVALID_DATA', message: 'invalid' }] }),
      };
    });

    const updates = [];
    const mockStrapi = {
      log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
      db: {
        query: (uid) => ({
          findMany: async () => (uid === 'api::lead-contact.lead-contact' ? contactRows : newsletterRows),
          update: async (args) => updates.push({ uid, ...args }),
        }),
      },
    };

    const summary = await zohoCrm.syncPendingLeads({ strapi: mockStrapi });
    expect(summary).toEqual({
      processed: 2,
      synced: 1,
      failed: 1,
      contact: { processed: 1, synced: 1, failed: 0 },
      newsletter: { processed: 1, synced: 0, failed: 1 },
    });
    expect(updates).toEqual([
      { uid: 'api::lead-contact.lead-contact', where: { id: 101 }, data: { synced: true } },
      { uid: 'api::lead-news-letter.lead-news-letter', where: { id: 201 }, data: { synced: false, error_count: 2 } },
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
