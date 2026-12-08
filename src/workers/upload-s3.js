const { putObject, getProvider } = require('./object-storage');
const jsonRoutes = require('./json-routes');

/**
 * Look up which Strapi REST call produces the JSON file for a content type.
 * The per-project map lives in ./json-routes.js.
 *
 * @param {string} uid e.g. 'api::home.home'
 * @returns {{ apiPath: string, isCollection: boolean, localized?: boolean, jsonFile: string } | null}
 */
function getApiEndpointFromUid(uid = '') {
    const [, modelName] = uid.split('.');
    return jsonRoutes[modelName] ?? null;
}

function appendQuery(apiPath, queryParam) {
    if (!queryParam) return apiPath;
    if (apiPath.endsWith('?') || apiPath.endsWith('&')) return `${apiPath}${queryParam}`;
    return `${apiPath}${apiPath.includes('?') ? '&' : '?'}${queryParam}`;
}

async function getConfiguredLocales() {
    const fallback = { locales: ['en-IN', 'en-US'], defaultLocale: 'en-IN' };
    try {
        const res = await fetch(`${process.env.STRAPI_API_BASE}/i18n/locales`, {
            headers: {
                Authorization: `Bearer ${process.env.STRAPI_API_TOKEN}`,
            },
        });
        if (!res.ok) return fallback;
        const list = await res.json();
        if (!Array.isArray(list) || list.length === 0) return fallback;

        const defaultLoc = list.find((l) => l.isDefault)?.code || 'en-IN';
        const codes = list.map((l) => l.code);
        const filtered = codes.includes('en-IN') ? codes.filter((c) => c !== 'en') : codes;
        return {
            locales: filtered.length ? filtered : fallback.locales,
            defaultLocale: defaultLoc,
        };
    } catch {
        return fallback;
    }
}

async function fetchStrapiData(apiPath, isCollection = false) {
    if (!isCollection) {
        const fullUrl = `${process.env.STRAPI_API_BASE}/${apiPath}`;
        const response = await fetch(fullUrl, {
            headers: {
                Authorization: `Bearer ${process.env.STRAPI_API_TOKEN}`,
            },
        });

        if (!response.ok) {
            // An unpublished single type returns 404 from Strapi REST API — treat as empty snapshot
            if (response.status === 404) {
                return { data: null };
            }
            const errorText = await response.text();
            console.error(`Failed API call to ${fullUrl}:`, errorText);
            throw new Error(`Failed to fetch data from Strapi (${response.status})`);
        }

        return await response.json();
    }

    // For collections, fetch all pages
    const allData = [];
    let currentPage = 1;
    let totalPages = 1;

    do {
        const fullUrl = `${process.env.STRAPI_API_BASE}/${appendQuery(
            apiPath,
            `pagination[page]=${currentPage}&pagination[pageSize]=25`
        )}`;

        const response = await fetch(fullUrl, {
            headers: {
                Authorization: `Bearer ${process.env.STRAPI_API_TOKEN}`,
            },
        });

        if (!response.ok) {
            // An unpublished single type returns 404 from Strapi REST API — treat as empty snapshot
            if (response.status === 404) {
                return { data: null };
            }
            const errorText = await response.text();
            console.error(`Failed API call to ${fullUrl}:`, errorText);
            throw new Error(`Failed to fetch data from Strapi (${response.status})`);
        }

        const data = await response.json();
        totalPages = data?.meta?.pagination?.pageCount ?? 1;
        allData.push(...(data?.data ?? []));
        currentPage++;
    } while (currentPage <= totalPages);

    return { data: allData };
}

module.exports = {
    syncJSON: async (uid, targetLocale = null) => {
        try {
            if (!uid) {
                return { status: false, status_code: 400, message: 'Content type UID is required' };
            }

            const routeInfo = getApiEndpointFromUid(uid);
            if (!routeInfo) {
                return { status: false, status_code: 400, message: 'Invalid Content type UID' };
            }

            const provider = getProvider();
            const { apiPath, isCollection, jsonFile, localized = true, searchable = true } = routeInfo;
            const fileName = jsonFile;

            // Non-localized content types (e.g. redirections) export only to data/<fileName>
            if (localized === false) {
                const data = await fetchStrapiData(apiPath, isCollection);
                const uploadResult = await putObject({
                    key: `data/${fileName}`,
                    body: JSON.stringify(data, null, 2),
                    contentType: 'application/json',
                });
                return {
                    status: true,
                    status_code: 200,
                    message: 'Data fetched and uploaded successfully',
                    resp: uploadResult,
                    data,
                    localePayloads: [{ locale: null, data }],
                    localized: false,
                    searchable: searchable !== false,
                    fileName,
                };
            }

            // Localized content types export to data/<locale>/<fileName> (+ root data/<fileName> for default locale)
            const { locales: configuredLocales, defaultLocale } = await getConfiguredLocales();
            const targetLocales = Array.isArray(targetLocale)
                ? targetLocale.filter(Boolean)
                : targetLocale
                  ? [targetLocale]
                  : [];
            const localesToExport = targetLocales.length > 0 ? targetLocales : configuredLocales;

            let primaryData = null;
            const uploads = [];
            const localePayloads = [];

            for (const loc of localesToExport) {
                const localizedPath = appendQuery(apiPath, `locale=${encodeURIComponent(loc)}`);
                let data;
                try {
                    data = await fetchStrapiData(localizedPath, isCollection);
                } catch (err) {
                    console.warn(`[syncJSON] Skipping locale "${loc}" for ${uid}: ${err.message}`);
                    continue;
                }

                const body = JSON.stringify(data, null, 2);
                const resp = await putObject({
                    key: `data/${loc}/${fileName}`,
                    body,
                    contentType: 'application/json',
                });
                uploads.push({ locale: loc, resp });
                localePayloads.push({ locale: loc, data });

                if (loc === defaultLocale || primaryData === null) {
                    primaryData = data;
                }

                // Keep root data/<fileName> in sync for the default locale
                if (loc === defaultLocale) {
                    await putObject({
                        key: `data/${fileName}`,
                        body,
                        contentType: 'application/json',
                    });
                }
            }

            return {
                status: true,
                status_code: 200,
                message: 'Data fetched and uploaded successfully',
                resp: uploads[0]?.resp || {},
                uploads,
                localePayloads,
                localized: true,
                searchable: searchable !== false,
                data: primaryData,
                fileName,
            };
        } catch (err) {
            console.error('Issue handler failed:', err);
            return { status: false, status_code: 500, message: 'Internal Server Error' };
        }
    },
};
