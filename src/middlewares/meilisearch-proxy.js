'use strict';

const http = require('node:http');
const https = require('node:https');

const PROXY_PREFIX = '/meilisearch';

// Hop-by-hop headers must not be forwarded by a reverse proxy (RFC 7230 §6.1).
const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'host',
]);

/**
 * Build the upstream URL for a `/meilisearch/*` request.
 *
 * @param {string} baseUrl - e.g. http://127.0.0.1:7700
 * @param {string} reqPath - Koa ctx.path
 * @param {string} querystring - Koa ctx.querystring (without leading '?')
 * @returns {URL}
 */
function buildUpstreamUrl(baseUrl, reqPath, querystring) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const subPath = reqPath.slice(PROXY_PREFIX.length) || '/';
  const normalizedPath = subPath.startsWith('/') ? subPath : `/${subPath}`;
  const query = querystring ? `?${querystring}` : '';
  return new URL(`${cleanBase}${normalizedPath}${query}`);
}

/**
 * Filter incoming headers and inject MEILI_API_KEY from env if no
 * Authorization header was provided by the caller.
 *
 * @param {object} rawHeaders
 * @param {string} apiKey
 * @returns {object}
 */
function buildForwardHeaders(rawHeaders, apiKey) {
  const headers = {};
  for (const [key, value] of Object.entries(rawHeaders || {})) {
    if (HOP_BY_HOP_HEADERS.has(key.toLowerCase())) continue;
    if (value !== undefined) {
      headers[key] = value;
    }
  }
  if (!headers.authorization && apiKey) {
    headers.authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

/**
 * Forward a Koa request to Meilisearch and pipe the response back.
 *
 * @param {object} ctx
 * @param {URL} targetUrl
 * @param {object} headers
 * @returns {Promise<void>}
 */
function forwardRequest(ctx, targetUrl, headers) {
  const transport = targetUrl.protocol === 'https:' ? https : http;

  return new Promise((resolve) => {
    const proxyReq = transport.request(
      targetUrl,
      {
        method: ctx.method,
        headers,
        timeout: 30000,
      },
      (proxyRes) => {
        ctx.status = proxyRes.statusCode || 502;

        for (const [key, value] of Object.entries(proxyRes.headers)) {
          const lower = key.toLowerCase();
          if (HOP_BY_HOP_HEADERS.has(lower) || lower === 'content-length') continue;
          if (value !== undefined) {
            ctx.set(key, value);
          }
        }

        ctx.body = proxyRes;
        resolve();
      }
    );

    proxyReq.on('timeout', () => {
      proxyReq.destroy(new Error('Upstream request timed out'));
    });

    proxyReq.on('error', (err) => {
      if (!ctx.headerSent) {
        ctx.status = 502;
        ctx.type = 'application/json';
        ctx.body = {
          error: 'Meilisearch upstream unavailable',
          message: err.message,
        };
      }
      resolve();
    });

    if (ctx.method === 'GET' || ctx.method === 'HEAD') {
      proxyReq.end();
    } else {
      ctx.req.pipe(proxyReq);
    }
  });
}

/**
 * MeilisearchProxy — forwards `/meilisearch/*` to `MEILI_HOST` (default
 * `http://127.0.0.1:7700`) using `MEILI_API_KEY` from `.env`.
 */
module.exports = () => {
  return async (ctx, next) => {
    const isProxyPath =
      ctx.path === PROXY_PREFIX || ctx.path.startsWith(`${PROXY_PREFIX}/`);

    if (!isProxyPath) {
      await next();
      return;
    }

    if (process.env.MEILI_ENABLE === 'false') {
      ctx.status = 503;
      ctx.body = { error: 'Meilisearch is disabled (MEILI_ENABLE=false)' };
      return;
    }

    const baseUrl = process.env.MEILI_HOST || 'http://127.0.0.1:7700';
    const apiKey = process.env.MEILI_API_KEY || '';
    const targetUrl = buildUpstreamUrl(baseUrl, ctx.path, ctx.querystring);
    const headers = buildForwardHeaders(ctx.headers, apiKey);

    await forwardRequest(ctx, targetUrl, headers);
  };
};
