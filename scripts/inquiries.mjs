import { randomUUID } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { TLSSocket } from 'node:tls';
import { createLocalAdminGate } from './admin-auth.mjs';

export { credentialsDigest, requireCredentials } from './admin-auth.mjs';

const endpoint = '/api/anfragen';
export const inquiryAdminRealm = 'Sozialstation Mobil Verwaltung';
const contactResult = '/kontakt/#anfrage-';
const maxRequestBytes = 64 * 1024;
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u;

class InquiryError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function openDatabase(filePath, options = {}) {
  const database = new DatabaseSync(filePath, options);
  database.exec('PRAGMA busy_timeout = 3000');
  return database;
}

function saveInquiry(filePath, inquiry, createDirectory) {
  if (createDirectory) mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  // Keep a new database readable only by the process owner.
  closeSync(openSync(filePath, 'a', 0o600));
  const database = openDatabase(filePath);
  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS inquiries (
        id TEXT PRIMARY KEY NOT NULL,
        request_id TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        topic TEXT NOT NULL,
        message TEXT NOT NULL,
        privacy_acknowledged INTEGER NOT NULL CHECK (privacy_acknowledged = 1),
        created_at TEXT NOT NULL
      ) STRICT;
    `);

    const { requestId, name, email, phone, topic, message } = inquiry;
    const id = randomUUID();
    const insert = database.prepare(`
      INSERT INTO inquiries (id, request_id, name, email, phone, topic, message, privacy_acknowledged, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
      ON CONFLICT (request_id) DO NOTHING
    `).run(id, requestId, name, email, phone, topic, message, new Date().toISOString());
    if (insert.changes === 1) return { id, status: 201 };

    const saved = database.prepare(`
      SELECT id, name, email, phone, topic, message FROM inquiries WHERE request_id = ?
    `).get(requestId);
    if (!saved || saved.name !== name || saved.email !== email || saved.phone !== phone ||
        saved.topic !== topic || saved.message !== message) {
      throw new InquiryError(409, 'Diese Anfrage-ID wurde bereits für eine andere Nachricht verwendet.');
    }
    return { id: saved.id, status: 200 };
  } finally {
    database.close();
  }
}

export function listInquiries(filePath, { limit = 50, offset = 0 } = {}) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
      !Number.isSafeInteger(offset) || offset < 0) {
    throw new RangeError('Invalid inquiry list bounds.');
  }
  if (!existsSync(filePath)) return { inquiries: [], total: 0 };

  const database = openDatabase(filePath, { readOnly: true });
  try {
    database.exec('BEGIN');
    const hasInquiries = database.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'inquiries'").get();
    if (!hasInquiries) {
      database.exec('COMMIT');
      return { inquiries: [], total: 0 };
    }
    const { total } = database.prepare('SELECT COUNT(*) AS total FROM inquiries').get();
    const inquiries = database.prepare(`
      SELECT id, name, email, phone, topic, message, privacy_acknowledged AS privacyAcknowledged,
             created_at AS createdAt
      FROM inquiries
      ORDER BY created_at DESC, rowid DESC
      LIMIT ? OFFSET ?
    `).all(limit, offset).map((row) => ({ ...row, privacyAcknowledged: row.privacyAcknowledged === 1 }));
    database.exec('COMMIT');
    return { inquiries, total };
  } finally {
    database.close();
  }
}

export function productionInquiryPath(environment) {
  const { INQUIRY_DB_PATH: explicitPath, RAILWAY_VOLUME_MOUNT_PATH: volumePath } = environment;
  if (explicitPath) return isAbsolute(explicitPath) ? explicitPath : null;
  return volumePath && isAbsolute(volumePath) ? join(volumePath, 'inquiries.sqlite') : null;
}

function localAddress(request) {
  const address = request.socket.remoteAddress;
  return address === '::1' || address?.startsWith('127.') || address?.startsWith('::ffff:127.');
}

function expectedOrigin(request, { localOnly, railwayProxy }) {
  if (localOnly && !localAddress(request)) return null;

  const forwardedHost = railwayProxy ? request.headers['x-forwarded-host'] : null;
  const host = forwardedHost ?? request.headers.host;
  if (!host || /[\s,/@\\?#]/u.test(host)) return null;

  if (railwayProxy && request.headers['x-forwarded-proto'] !== 'https') return null;
  const protocol = railwayProxy || request.socket instanceof TLSSocket ? 'https:' : 'http:';
  try {
    const url = new URL(`${protocol}//${host}`);
    if (localOnly && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function sameOrigin(request, origin, nativeForm) {
  if (!origin) return false;
  const fetchSite = request.headers['sec-fetch-site'];
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return false;
  if (request.headers.origin) return request.headers.origin === origin;
  if (request.method === 'GET') return true;
  if (!nativeForm || fetchSite !== 'same-origin') return false;

  try {
    return new URL(request.headers.referer).origin === origin;
  } catch {
    return false;
  }
}

async function readInput(request, contentType) {
  const nativeForm = contentType === 'application/x-www-form-urlencoded';
  if (!nativeForm && contentType !== 'application/json') {
    throw new InquiryError(415, 'Das Format dieser Anfrage wird nicht unterstützt.');
  }
  if (Number(request.headers['content-length']) > maxRequestBytes) {
    request.resume();
    throw new InquiryError(413, 'Die Anfrage ist zu groß.');
  }

  const chunks = [];
  let length = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > maxRequestBytes) {
      request.resume();
      throw new InquiryError(413, 'Die Anfrage ist zu groß.');
    }
    chunks.push(chunk);
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    return nativeForm ? Object.fromEntries(new URLSearchParams(text)) : JSON.parse(text);
  } catch {
    throw new InquiryError(400, 'Die Anfrage konnte nicht gelesen werden.');
  }
}

function textField(input, key, label, maxLength, required = true) {
  const raw = input[key];
  if (!required && raw == null) return '';
  const value = typeof raw === 'string' ? raw.trim() : '';
  const invalid = typeof raw !== 'string' || value.length > maxLength ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);
  if (invalid || (required && !value)) {
    throw new InquiryError(400, `Bitte prüfen Sie das Feld „${label}“ (maximal ${maxLength} Zeichen).`);
  }
  return value;
}

function validatedInquiry(input, nativeForm) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      (input.website != null && input.website !== '')) {
    throw new InquiryError(400, 'Die Anfrage konnte nicht verarbeitet werden.');
  }
  const requestId = nativeForm && !input.requestId ? randomUUID() : input.requestId;
  if (typeof requestId !== 'string' || !uuidPattern.test(requestId)) {
    throw new InquiryError(400, 'Die Anfrage-ID ist ungültig. Laden Sie die Seite bitte neu.');
  }

  const name = textField(input, 'name', 'Name', 120);
  const email = textField(input, 'email', 'E-Mail', 254);
  if (!emailPattern.test(email)) throw new InquiryError(400, 'Bitte geben Sie eine gültige E-Mail-Adresse ein.');
  const phone = textField(input, 'phone', 'Telefon', 60, false);
  const topic = textField(input, 'topic', 'Anliegen', 120);
  const message = textField(input, 'message', 'Nachricht', 5000);
  const acknowledged = nativeForm
    ? ['on', 'true', '1'].includes(input.privacyAcknowledged)
    : input.privacyAcknowledged === true;
  if (!acknowledged) {
    throw new InquiryError(400, 'Bitte bestätigen Sie, dass Sie die Datenschutzerklärung gelesen haben.');
  }
  return { requestId: requestId.toLowerCase(), name, email, phone, topic, message };
}

function safeHeaders(response) {
  response.removeHeader('Access-Control-Allow-Origin');
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  response.setHeader('X-Content-Type-Options', 'nosniff');
}

function sendJson(response, status, payload) {
  safeHeaders(response);
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

function sendFormResult(response, result) {
  safeHeaders(response);
  response.writeHead(303, { Location: `${contactResult}${result}` });
  response.end();
}

export function createInquiryMiddleware(filePath, {
  localOnly = false, railwayProxy = false, serveInbox, adminCredentials = null,
} = {}) {
  const localAdmin = localOnly && serveInbox ? createLocalAdminGate(adminCredentials) : null;
  return async (request, response, next) => {
    const requestTarget = request.url ?? '';
    const pathname = requestTarget.split('?', 1)[0];
    const isInbox = localAdmin && (pathname === '/admin' || pathname === '/admin/');
    if (!isInbox && pathname !== endpoint && pathname !== `${endpoint}/`) {
      next();
      return;
    }

    const contentType = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
    const nativeForm = contentType === 'application/x-www-form-urlencoded';
    const origin = expectedOrigin(request, { localOnly, railwayProxy });

    if (isInbox) {
      try {
        if (await localAdmin(request, response, origin)) await serveInbox(request, response, filePath);
      } catch {
        if (request.destroyed && !request.complete) return;
        if (response.headersSent) response.destroy();
        else sendJson(response, 500, { error: 'Die Verwaltung konnte gerade nicht geladen werden.' });
      }
      return;
    }

    if (!sameOrigin(request, origin, nativeForm)) {
      sendJson(response, 403, { error: 'Diese Anfrage ist nur von derselben Website aus möglich.' });
      return;
    }

    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      sendJson(response, 405, { error: 'Diese Methode wird nicht unterstützt.' });
      return;
    }

    try {
      if (!filePath) throw new InquiryError(503, 'Das Kontaktformular ist derzeit nicht verfügbar.');

      const input = validatedInquiry(await readInput(request, contentType), nativeForm);
      const saved = saveInquiry(filePath, input, localOnly);
      if (nativeForm) sendFormResult(response, 'gespeichert');
      else sendJson(response, saved.status, { id: saved.id });
    } catch (error) {
      if (request.destroyed && !request.complete) return;
      if (response.headersSent) {
        response.destroy();
        return;
      }
      if (nativeForm) sendFormResult(response, 'fehler');
      else if (error instanceof InquiryError) sendJson(response, error.status, { error: error.message });
      else sendJson(response, 503, { error: 'Die Anfrage konnte gerade nicht gespeichert werden. Bitte versuchen Sie es erneut.' });
    }
  };
}
