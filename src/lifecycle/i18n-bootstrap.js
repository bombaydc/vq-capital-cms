'use strict';

/**
 * Ensures regional locales (`en-IN` as default, `en-US`) exist on Strapi boot.
 */

const REQUIRED_LOCALES = [
  { code: 'en-IN', name: 'English (India)', isDefault: true },
  { code: 'en-US', name: 'English (United States)', isDefault: false },
];

async function bootstrap({ strapi }) {
  try {
    const localesService = strapi.plugin('i18n')?.service('locales');
    if (!localesService) {
      strapi.log.warn('[i18n-bootstrap] i18n plugin locales service not available');
      return;
    }

    const existing = await localesService.find();
    const byCode = new Map(existing.map((l) => [l.code, l]));

    for (const loc of REQUIRED_LOCALES) {
      const found = byCode.get(loc.code);
      if (!found) {
        await localesService.create({
          code: loc.code,
          name: loc.name,
          isDefault: loc.isDefault,
        });
        strapi.log.info(`[i18n-bootstrap] Created locale "${loc.code}" (${loc.name})`);
      } else if (loc.isDefault && !found.isDefault) {
        if (typeof localesService.setIsDefault === 'function') {
          await localesService.setIsDefault(found);
          strapi.log.info(`[i18n-bootstrap] Set "${loc.code}" as default locale`);
        } else if (typeof localesService.update === 'function') {
          await localesService.update({ id: found.id }, { isDefault: true });
          strapi.log.info(`[i18n-bootstrap] Set "${loc.code}" as default locale`);
        }
      }
    }
  } catch (err) {
    strapi.log.warn(`[i18n-bootstrap] Locale setup skipped: ${err.message}`);
  }
}

module.exports = { bootstrap, REQUIRED_LOCALES };
