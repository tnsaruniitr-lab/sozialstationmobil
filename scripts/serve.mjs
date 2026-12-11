import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import serveStatic from 'serve-static';
import {
  createInquiryMiddleware, credentialsDigest, inquiryAdminRealm, productionInquiryPath, requireCredentials,
} from './inquiries.mjs';
import { serveInquiryInbox } from './inquiry-inbox.mjs';
import { createReviewCommentsMiddleware } from './review-comments.mjs';

const { SITE_AUTH_USERNAME, SITE_AUTH_PASSWORD, SITE_ADMIN_USERNAME, SITE_ADMIN_PASSWORD } = process.env;
const siteCredentials = credentialsDigest(SITE_AUTH_USERNAME, SITE_AUTH_PASSWORD);
if (!siteCredentials) {
  throw new Error('Set a valid SITE_AUTH_USERNAME and SITE_AUTH_PASSWORD before starting the site.');
}
const adminCredentials = credentialsDigest(SITE_ADMIN_USERNAME, SITE_ADMIN_PASSWORD);

const siteDirectory = new URL('../dist/', import.meta.url);
const sitePath = fileURLToPath(siteDirectory);
const notFoundPage = readFileSync(new URL('404.html', siteDirectory));
const serveSite = serveStatic(sitePath, {
  cacheControl: false,
  redirect: false,
});
const configuredDbPath = productionInquiryPath(process.env);
const dbPath = configuredDbPath && !resolve(configuredDbPath).startsWith(sitePath) ? configuredDbPath : null;
const railwayProxy = Boolean(process.env.RAILWAY_ENVIRONMENT_ID || process.env.RAILWAY_SERVICE_ID);
const commentsEnabled = process.env.SITE_REVIEW_ENABLED === '1';
const handleInquiry = createInquiryMiddleware(dbPath, { railwayProxy });
const handleReview = commentsEnabled
  ? createReviewCommentsMiddleware(dbPath, { railwayProxy, createDirectory: false })
  : null;

createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Vary', 'Authorization');

  const requestTarget = request.url ?? '';
  const pathname = requestTarget.split('?', 1)[0];
  if (pathname === '/admin') {
    response.writeHead(308, { Location: `/admin/${new URL(requestTarget, 'http://localhost').search}` });
    response.end();
    return;
  }

  if (pathname === '/admin/') {
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (!adminCredentials) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Seite nicht gefunden.');
      return;
    }
    if (!requireCredentials(request, response, adminCredentials, inquiryAdminRealm)) return;
    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET', 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Diese Methode wird nicht unterstützt.');
      return;
    }
    if (!dbPath) {
      response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Das Anfragepostfach ist derzeit nicht verfügbar.');
      return;
    }
    await serveInquiryInbox(request, response, dbPath, { commentsEnabled });
    return;
  }

  if (!requireCredentials(request, response, siteCredentials, 'Sozialstation Mobil')) return;

  const servePage = () => {
    serveSite(request, response, (error) => {
      if (response.headersSent) {
        response.destroy(error);
        return;
      }

      if (error) {
        response.writeHead(error.statusCode ?? 500, error.headers);
        response.end();
        return;
      }

      response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(notFoundPage);
    });
  };
  const handleInquiryOrPage = () => handleInquiry(request, response, servePage);
  if (handleReview) await handleReview(request, response, handleInquiryOrPage);
  else await handleInquiryOrPage();
}).listen(Number(process.env.PORT || 4321), '0.0.0.0');
