'use strict';

/**
 * Bootstrap security & defaults for the Contact form.
 *
 * 1. Public role: REVOKES public access to `/api/csrf-token` and
 *    `/api/contact-form-submission` so all form requests require a valid
 *    Strapi API Bearer Token (`Authorization: Bearer <token>`).
 *
 * 2. Contact Page: seeds `form_schema` only when the single type has no
 *    schema yet (safe fallback for fresh databases).
 */

const DEFAULT_CONTACT_SCHEMA = require('../api/form-submission/form-schema/inquire.json');
const DEFAULT_NEWSLETTER_SCHEMA = require('../api/form-submission/form-schema/newsletter.json');

const REVOKED_PUBLIC_ACTIONS = [
  'api::csrf-token.csrf-token.generateToken',
  'api::form-submission.form-submission.contactFormSubmission',
  'api::form-submission.form-submission.newsLetterFormSubmission',
];

async function revokePublicFormAccess(strapi) {
  const role = await strapi.db
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: 'public' } });
  if (!role) return;

  const permQuery = strapi.db.query('plugin::users-permissions.permission');
  const removed = [];
  for (const action of REVOKED_PUBLIC_ACTIONS) {
    const existing = await permQuery.findMany({ where: { action, role: role.id } });
    for (const row of existing) {
      await permQuery.delete({ where: { id: row.id } });
      removed.push(action);
    }
  }
  if (removed.length) {
    strapi.log.info(`[public-access] Revoked Public role permissions (Bearer token required): ${removed.join(', ')}`);
  }
}

async function seedContactPage(strapi) {
  const uid = 'api::contact-page.contact-page';
  const page = await strapi.documents(uid).findFirst();
  const hasSchema = page?.form_schema && Object.keys(page.form_schema).length > 0;
  if (hasSchema) return;

  if (page) {
    await strapi.documents(uid).update({ documentId: page.documentId, data: { form_schema: DEFAULT_CONTACT_SCHEMA } });
  } else {
    await strapi.documents(uid).create({ data: { form_schema: DEFAULT_CONTACT_SCHEMA, emails: '' } });
  }
  strapi.log.info('[public-access] Contact Page form_schema seeded with default VQ fields.');
}

async function seedCommonNewsletterSchema(strapi) {
  const uid = 'api::common.common';
  const common = await strapi.documents(uid).findFirst();
  const hasSchema = common?.form_schema && Object.keys(common.form_schema).length > 0;
  if (hasSchema) return;

  if (common) {
    await strapi.documents(uid).update({ documentId: common.documentId, data: { form_schema: DEFAULT_NEWSLETTER_SCHEMA } });
  } else {
    await strapi.documents(uid).create({ data: { form_schema: DEFAULT_NEWSLETTER_SCHEMA, emails: '' } });
  }
  strapi.log.info('[public-access] Common form_schema seeded with default Newsletter fields.');
}

module.exports = {
  REVOKED_PUBLIC_ACTIONS,
  DEFAULT_CONTACT_SCHEMA,
  DEFAULT_NEWSLETTER_SCHEMA,
  async bootstrap({ strapi }) {
    try {
      await revokePublicFormAccess(strapi);
      await seedContactPage(strapi);
      await seedCommonNewsletterSchema(strapi);
    } catch (err) {
      strapi.log.error(`[public-access] bootstrap failed: ${err.message}`);
    }
  },
};
