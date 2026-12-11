import { randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { TLSSocket } from 'node:tls';

const endpoint = '/api/review-comments';
const maxRequestBytes = 24 * 1024;
const maxBodyLength = 2000;
const maxSelectionLength = 500;
const maxPinPathLength = 40;
const pinRegions = new Set(['header', 'main', 'footer', 'body']);
const legacyMigrationName = 'review-comments.json';
const commentColumns = 'id, page, body, anchor, created_at AS createdAt';

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export class LegacyReviewImportError extends Error {
  constructor() {
    super('Die bisherigen Kommentare konnten nicht importiert werden. Die ursprüngliche Datei wurde beibehalten.');
  }
}

export class ReviewStorageUnavailableError extends Error {
  constructor() {
    super('Die Kommentardatenbank ist derzeit nicht verfügbar.');
  }
}

function getLocalOrigin(request) {
  const address = request.socket.remoteAddress;
  if (address !== '::1' && !address?.startsWith('127.') && !address?.startsWith('::ffff:127.')) {
    return null;
  }

  const host = request.headers.host ?? '';
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) return null;

  const protocol = request.socket instanceof TLSSocket ? 'https:' : 'http:';
  try {
    return new URL(`${protocol}//${host}`).origin;
  } catch {
    return null;
  }
}

function getRailwayOrigin(request) {
  const host = request.headers['x-forwarded-host'] ?? request.headers.host;
  if (request.headers['x-forwarded-proto'] !== 'https' || typeof host !== 'string' ||
      /[\s,/@\\?#]/u.test(host)) return null;

  try {
    return new URL(`https://${host}`).origin;
  } catch {
    return null;
  }
}

function getPagePath(page) {
  if (typeof page !== 'string' || page.length > 1024 || !page.startsWith('/') ||
      page.includes('//') || /[\\?#\s\u0000-\u001f\u007f]/u.test(page) ||
      new URL(page, 'http://localhost').pathname !== page) {
    throw new RequestError(400, 'Eine gültige Seitenadresse ist erforderlich.');
  }

  return page.endsWith('/') || /\.[^/]+$/.test(page) ? page : `${page}/`;
}

async function readRequestJson(request) {
  const contentType = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    throw new RequestError(415, 'Die Anfrage muss JSON enthalten.');
  }
  if (Number(request.headers['content-length']) > maxRequestBytes) {
    request.resume();
    throw new RequestError(413, 'Die Anfrage ist zu groß.');
  }

  const chunks = [];
  let length = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > maxRequestBytes) {
      request.resume();
      throw new RequestError(413, 'Die Anfrage ist zu groß.');
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw new RequestError(400, 'Die Anfrage enthält ungültiges JSON.');
  }
}

function createAnchor(anchor) {
  if (anchor == null) return null;

  if (anchor.type === 'pin') {
    const { region, path, x, y, fallbackX, fallbackY } = anchor;
    if (!pinRegions.has(region) || !Array.isArray(path) || path.length > maxPinPathLength ||
        !path.every((index) => Number.isSafeInteger(index) && index >= 0) ||
        ![x, y, fallbackX, fallbackY].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) {
      throw new RequestError(400, 'Die Position der Markierung ist ungültig.');
    }
    return { type: 'pin', region, path, x, y, fallbackX, fallbackY };
  }

  const { text, start, end } = anchor;
  if (typeof text !== 'string' || !text.trim() || text.length > maxSelectionLength ||
      !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
      start < 0 || end - start !== text.length) {
    throw new RequestError(400, 'Die Textmarkierung ist ungültig oder zu lang.');
  }
  return { text, start, end };
}

function createComment(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new RequestError(400, 'Der Kommentar muss als JSON-Objekt übermittelt werden.');
  }

  const page = getPagePath(input.page);
  const body = typeof input.body === 'string' ? input.body.trim() : '';
  if (!body || body.length > maxBodyLength) {
    throw new RequestError(400, `Der Kommentar muss zwischen 1 und ${maxBodyLength} Zeichen enthalten.`);
  }

  const anchor = createAnchor(input.anchor);
  return { id: randomUUID(), page, body, anchor, createdAt: new Date().toISOString() };
}

function readLegacyComment(record) {
  if (!record || typeof record !== 'object' ||
      typeof record.id !== 'string' || !/^[A-Za-z0-9_.-]{1,160}$/.test(record.id) ||
      typeof record.body !== 'string' || !record.body.trim() || record.body.length > maxBodyLength ||
      typeof record.createdAt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(record.createdAt) ||
      !Number.isFinite(Date.parse(record.createdAt))) {
    throw new LegacyReviewImportError();
  }
  getPagePath(record.page);
  return {
    id: record.id,
    page: record.page,
    body: record.body,
    anchor: createAnchor(record.anchor),
    createdAt: record.createdAt,
  };
}

function anchorData(comment) {
  return comment.anchor === null ? null : JSON.stringify(comment.anchor);
}

function saveComment(database, comment) {
  database.prepare(`
    INSERT INTO review_comments (id, page, body, anchor, created_at, created_ms)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(comment.id, comment.page, comment.body, anchorData(comment), comment.createdAt, Date.parse(comment.createdAt));
}

function importLegacyReviewComments(database, legacyPath) {
  if (!legacyPath) return;
  const findMigration = database.prepare('SELECT name FROM review_comment_migrations WHERE name = ?');
  if (findMigration.get(legacyMigrationName)) return;

  let entries;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(legacyPath));
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new LegacyReviewImportError();
    entries = data.map(readLegacyComment);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw new LegacyReviewImportError();
  }

  database.exec('BEGIN IMMEDIATE');
  try {
    if (!findMigration.get(legacyMigrationName)) {
      const findComment = database.prepare(`SELECT ${commentColumns} FROM review_comments WHERE id = ?`);
      for (const entry of entries) {
        const saved = findComment.get(entry.id);
        if (!saved) saveComment(database, entry);
        else if (saved.page !== entry.page || saved.body !== entry.body ||
                 saved.anchor !== anchorData(entry) || saved.createdAt !== entry.createdAt) {
          throw new LegacyReviewImportError();
        }
      }
      database.prepare('INSERT INTO review_comment_migrations (name) VALUES (?)').run(legacyMigrationName);
    }
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

function openReviewDatabase(filePath, createDirectory) {
  if (!filePath) throw new ReviewStorageUnavailableError();
  let database;
  try {
    if (createDirectory) mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
    closeSync(openSync(filePath, 'a', 0o600));
    database = new DatabaseSync(filePath);
    database.exec(`
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS review_comments (
        id TEXT PRIMARY KEY NOT NULL,
        page TEXT NOT NULL,
        body TEXT NOT NULL,
        anchor TEXT,
        created_at TEXT NOT NULL,
        created_ms INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX IF NOT EXISTS review_comments_by_page ON review_comments (page);
      CREATE INDEX IF NOT EXISTS review_comments_by_date ON review_comments (created_ms);
      CREATE TABLE IF NOT EXISTS review_comment_migrations (
        name TEXT PRIMARY KEY NOT NULL
      ) STRICT;
    `);
    return database;
  } catch {
    database?.close();
    throw new ReviewStorageUnavailableError();
  }
}

function useReviewDatabase(filePath, { legacyPath, createDirectory }, operation) {
  const database = openReviewDatabase(filePath, createDirectory);
  try {
    importLegacyReviewComments(database, legacyPath);
    return operation(database);
  } finally {
    database.close();
  }
}

function decodeComment(row) {
  return { ...row, anchor: row.anchor === null ? null : JSON.parse(row.anchor) };
}

export function listReviewComments(filePath, { limit = 50, offset = 0, legacyPath, createDirectory = true } = {}) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
      !Number.isSafeInteger(offset) || offset < 0) {
    throw new RangeError('Invalid review comment list bounds.');
  }

  return useReviewDatabase(filePath, { legacyPath, createDirectory }, (database) => {
    database.exec('BEGIN');
    const { total } = database.prepare('SELECT COUNT(*) AS total FROM review_comments').get();
    const comments = database.prepare(`
      SELECT ${commentColumns} FROM review_comments
      ORDER BY created_ms DESC, rowid DESC
      LIMIT ? OFFSET ?
    `).all(limit, offset).map(decodeComment);
    database.exec('COMMIT');
    return { comments, total };
  });
}

function sendJson(response, status, payload) {
  response.removeHeader('Access-Control-Allow-Origin');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.statusCode = status;
  response.end(JSON.stringify(payload));
}

export function createReviewCommentsMiddleware(filePath, {
  railwayProxy = false,
  expectedOrigin,
  createDirectory = !railwayProxy && !expectedOrigin,
  legacyPath = createDirectory && filePath ? join(dirname(filePath), legacyMigrationName) : null,
} = {}) {
  const databaseOptions = { legacyPath, createDirectory };
  const originForRequest = expectedOrigin ?? (railwayProxy ? getRailwayOrigin : getLocalOrigin);

  return async (request, response, next) => {
    const requestTarget = request.url ?? '';
    const pathname = requestTarget.split('?', 1)[0];
    if (pathname !== endpoint && pathname !== `${endpoint}/`) {
      next();
      return;
    }

    try {
      const requestOrigin = originForRequest(request);
      const origin = request.headers.origin;
      const fetchSite = request.headers['sec-fetch-site'];
      if (typeof requestOrigin !== 'string' || !requestOrigin || (origin && origin !== requestOrigin) ||
          (request.method === 'POST' && !origin) ||
          (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none')) {
        sendJson(response, 403, { error: 'Kommentare sind nur von derselben Website aus möglich.' });
        return;
      }

      if (request.method === 'GET') {
        const url = new URL(requestTarget, 'http://localhost');
        const page = getPagePath(url.searchParams.get('page'));
        const legacyPage = page !== '/' && page.endsWith('/') ? page.slice(0, -1) : page;
        const comments = useReviewDatabase(filePath, databaseOptions, (database) => database.prepare(`
          SELECT ${commentColumns} FROM review_comments WHERE page IN (?, ?) ORDER BY rowid
        `).all(page, legacyPage).map(decodeComment));
        sendJson(response, 200, { comments });
      } else if (request.method === 'POST') {
        const comment = createComment(await readRequestJson(request));
        useReviewDatabase(filePath, databaseOptions, (database) => saveComment(database, comment));
        sendJson(response, 201, { comment });
      } else {
        response.setHeader('Allow', 'GET, POST');
        sendJson(response, 405, { error: 'Für Kommentare sind nur GET und POST verfügbar.' });
      }
    } catch (error) {
      if (request.destroyed && !request.complete) return;
      if (error instanceof RequestError) {
        sendJson(response, error.status, { error: error.message });
        return;
      }
      if (error instanceof LegacyReviewImportError) {
        sendJson(response, 500, { error: error.message });
        return;
      }
      if (error instanceof ReviewStorageUnavailableError) {
        sendJson(response, 503, { error: error.message });
        return;
      }
      sendJson(response, 500, { error: 'Kommentare konnten nicht geladen oder gespeichert werden.' });
    }
  };
}

export function reviewComments() {
  return {
    name: 'local-review-comments',
    apply: /** @type {const} */ ('serve'),
    configureServer: {
      order: /** @type {const} */ ('post'),
      handler(server) {
        const filePath = join(server.config.root, '.data', 'inquiries.sqlite');
        return () => {
          // Astro installs its trailing-slash middleware in a post hook.
          server.middlewares.stack.unshift({ route: '', handle: createReviewCommentsMiddleware(filePath) });
        };
      },
    },
  };
}
