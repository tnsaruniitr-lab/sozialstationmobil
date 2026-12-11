import { listInquiries } from './inquiries.mjs';
import { LegacyReviewImportError, listReviewComments, ReviewStorageUnavailableError } from './review-comments.mjs';

const inboxPath = '/admin/';
const pageSize = 50;
const dateFormat = new Intl.DateTimeFormat('de-DE', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Berlin',
});

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => htmlEntities[character]);
}

function pageHref(page, tab) {
  const query = new URLSearchParams();
  if (tab === 'kommentare') query.set('bereich', tab);
  if (page > 1) query.set('seite', String(page));
  return query.size ? `${inboxPath}?${query}` : inboxPath;
}

function renderDate(createdAt) {
  const timestamp = new Date(createdAt);
  return Number.isNaN(timestamp.valueOf())
    ? '<span class="date">Ohne Datum</span>'
    : `<time class="date" datetime="${timestamp.toISOString()}">${dateFormat.format(timestamp)} Uhr</time>`;
}

function renderRow(inquiry) {
  const phone = inquiry.phone
    ? `<div><dt>Telefon</dt><dd>${escapeHtml(inquiry.phone)}</dd></div>`
    : '';
  const acknowledged = inquiry.privacyAcknowledged
    ? '<p class="receipt">Datenschutzhinweis bestätigt</p>'
    : '';

  return `<li>
    <details>
      <summary>
        <span class="subject"><strong>${escapeHtml(inquiry.name)}</strong><span>${escapeHtml(inquiry.topic)}</span></span>
        ${renderDate(inquiry.createdAt)}
      </summary>
      <div class="details">
        <dl><div><dt>E-Mail</dt><dd>${escapeHtml(inquiry.email)}</dd></div>${phone}</dl>
        <p class="message-label">Nachricht</p>
        <p class="message">${escapeHtml(inquiry.message)}</p>
        ${acknowledged}
      </div>
    </details>
  </li>`;
}

function renderComment(comment) {
  const sourcePage = new URL(comment.page, 'http://localhost');
  const page = escapeHtml(comment.page);
  const pin = comment.anchor?.type === 'pin';
  const type = pin ? 'Punktmarkierung' : comment.anchor ? 'Textmarkierung' : 'Seitenkommentar';
  const quote = !pin && comment.anchor
    ? `<blockquote>${escapeHtml(comment.anchor.text)}</blockquote>`
    : '';
  let sourceLink = '';
  if (sourcePage.origin === 'http://localhost' && sourcePage.pathname === comment.page) {
    sourcePage.searchParams.set('kommentar', comment.id);
    sourceLink = `<a class="comment-link" href="${escapeHtml(sourcePage.pathname + sourcePage.search)}">Auf der Seite öffnen</a>`;
  }

  return `<li class="comment">
    <div class="comment-head">
      <div class="subject"><strong>${page}</strong><span>${type}</span></div>
      ${renderDate(comment.createdAt)}
    </div>
    ${quote}
    <p class="message">${escapeHtml(comment.body)}</p>
    ${sourceLink}
  </li>`;
}

function renderPagination(page, pageCount, tab) {
  if (pageCount <= 1) return '';

  const previous = page > 1 ? `<a class="page-link" rel="prev" href="${escapeHtml(pageHref(page - 1, tab))}">Zurück</a>` : '';
  const next = page < pageCount ? `<a class="page-link" rel="next" href="${escapeHtml(pageHref(page + 1, tab))}">Weiter</a>` : '';
  return `<nav class="pagination" aria-label="Seitennavigation">
    <span>Seite ${page} von ${pageCount}</span>
    <div>${previous}${next}</div>
  </nav>`;
}

function renderDocument(content, { tab, commentsEnabled, showLogout }) {
  const comments = tab === 'kommentare';
  const title = comments ? 'Website-Kommentare' : 'Kontaktanfragen';
  const tabs = commentsEnabled ? `<nav class="tabs" aria-label="Postfachbereiche">
    <a href="${inboxPath}"${comments ? '' : ' aria-current="page"'}>Anfragen</a>
    <a href="${pageHref(1, 'kommentare')}"${comments ? ' aria-current="page"' : ''}>Kommentare</a>
  </nav>` : '';
  const logout = showLogout ? `<form method="post" action="${inboxPath}">
    <button class="logout" type="submit" name="action" value="logout">Abmelden</button>
  </form>` : '';
  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} | Sozialstation Mobil</title>
  <style>
    :root { color-scheme: light; color: #1c2b39; background: #faf9f6; font: 100%/1.5 system-ui, sans-serif; }
    * { box-sizing: border-box; }
    body { margin: 0; }
    a { color: #a81648; font-weight: 650; }
    :focus-visible { outline: 2px solid #c71a55; outline-offset: 3px; }
    header { border-bottom: 1px solid #e9e3d6; background: #fff; }
    .site-bar { width: min(100% - 2rem, 54rem); min-height: 4.25rem; margin-inline: auto; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; column-gap: 1rem; }
    .brand { color: #5a0c29; font-size: 1.12rem; font-weight: 750; text-decoration: none; }
    .brand span { color: #c71a55; }
    .site-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .65rem 1rem; }
    .logout { color: #a81648; background: none; border: 0; padding: .4rem 0; font: inherit; font-weight: 650; cursor: pointer; }
    .logout:hover { text-decoration: underline; }
    main { width: min(100% - 2rem, 54rem); margin: clamp(2rem, 7vw, 4.75rem) auto 4rem; }
    .tabs { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1.65rem; }
    .tabs a { padding: .5rem .85rem; border: 1px solid #f9c4d6; border-radius: .65rem; background: #fff; text-decoration: none; }
    .tabs a:hover { background: #fef4f7; }
    .tabs a[aria-current="page"] { color: #fff; border-color: #a81648; background: #a81648; }
    h1 { color: #5a0c29; font-size: clamp(2rem, 6vw, 3rem); line-height: 1.1; margin: 0; }
    .intro { color: #46566a; margin: .65rem 0 1.75rem; }
    ul { display: grid; gap: .65rem; list-style: none; margin: 0; padding: 0; }
    details, .empty, .comment { border: 1px solid #e9e3d6; border-radius: 1rem; background: #fff; }
    details[open] { border-color: #f59cba; }
    summary { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 1rem; align-items: center; min-height: 3.75rem; padding: .85rem 1.1rem; list-style: none; border-radius: .95rem; cursor: pointer; }
    summary::-webkit-details-marker { display: none; }
    summary:hover, details[open] > summary { background: #fef4f7; }
    summary::after { width: .55rem; height: .55rem; margin: 0 .2rem .2rem; border: solid #a81648; border-width: 0 2px 2px 0; content: ''; transform: rotate(45deg); }
    details[open] > summary::after { margin-top: .35rem; transform: rotate(225deg); }
    .subject { display: grid; min-width: 0; overflow-wrap: anywhere; }
    .subject strong { color: #5a0c29; }
    .subject span, .date, .receipt { color: #46566a; font-size: .88rem; }
    .details { padding: 1rem 1.1rem 1.2rem; }
    .details dl { display: flex; flex-wrap: wrap; gap: .65rem 2rem; margin: 0 0 .9rem; }
    dt, .message-label { color: #5a0c29; font-size: .9rem; font-weight: 700; }
    dd { margin: 0; overflow-wrap: anywhere; }
    .message-label { margin: 0 0 .25rem; }
    .message { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .comment { padding: 1rem 1.1rem; }
    .comment-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem 1rem; margin-bottom: .65rem; }
    .comment blockquote { margin: 0 0 .65rem; padding: .35rem .7rem; border-left: .2rem solid #f59cba; color: #5a0c29; white-space: pre-wrap; overflow-wrap: anywhere; }
    .comment-link { display: inline-block; margin-top: .65rem; }
    .receipt { margin: .95rem 0 0; }
    .empty { padding: 1.25rem; }
    .empty p { margin: .25rem 0 0; color: #46566a; }
    .pagination { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .65rem; margin-top: 1rem; color: #46566a; }
    .pagination div { display: flex; gap: .5rem; }
    .page-link { display: inline-flex; align-items: center; min-height: 2.5rem; padding-inline: .8rem; border: 1px solid #f9c4d6; border-radius: .65rem; background: #fff; text-decoration: none; }
    .page-link:hover { background: #fef4f7; }
    @media (max-width: 32rem) {
      summary { grid-template-columns: minmax(0, 1fr) auto; gap: .2rem .65rem; }
      summary::after { grid-column: 2; grid-row: 1 / 3; }
      .date { grid-column: 1; }
    }
  </style>
</head>
<body>
  <header><div class="site-bar"><a class="brand" href="/">Sozialstation <span>Mobil</span></a><div class="site-actions"><a href="/kontakt/">Zum Kontaktformular</a>${logout}</div></div></header>
  <main>${tabs}<h1>${title}</h1>${content}</main>
</body>
</html>`;
}

export async function serveInquiryInbox(request, response, databasePath, {
  legacyReviewPath,
  commentsEnabled = Boolean(legacyReviewPath),
  showLogout = false,
  createReviewDirectory = showLogout,
} = {}) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Content-Security-Policy', `default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action ${showLogout ? "'self'" : "'none'"}`);
  response.setHeader('Referrer-Policy', showLogout ? 'same-origin' : 'no-referrer');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Robots-Tag', 'noindex, nofollow');

  const parameters = new URL(request.url, 'http://localhost').searchParams;
  const showComments = commentsEnabled && parameters.get('bereich') === 'kommentare';
  const tab = showComments ? 'kommentare' : 'anfragen';
  const view = { tab, commentsEnabled, showLogout };
  const parameter = parameters.get('seite');
  const page = /^[1-9]\d{0,5}$/.test(parameter ?? '') ? Number(parameter) : 1;
  const bounds = { limit: pageSize, offset: (page - 1) * pageSize };

  try {
    const result = showComments
      ? listReviewComments(databasePath, { ...bounds, legacyPath: legacyReviewPath, createDirectory: createReviewDirectory })
      : await listInquiries(databasePath, bounds);
    const { total } = result;
    const items = showComments ? result.comments : result.inquiries;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    if (page > pageCount) {
      response.writeHead(302, { Location: pageHref(pageCount, tab) });
      response.end();
      return;
    }

    const count = showComments
      ? (total === 1 ? '1 gespeicherter Kommentar' : `${total} gespeicherte Kommentare`)
      : (total === 1 ? '1 gespeicherte Anfrage' : `${total} gespeicherte Anfragen`);
    const empty = showComments
      ? '<strong>Es sind noch keine Kommentare gespeichert.</strong><p>Kommentare zur Website erscheinen hier.</p>'
      : '<strong>Es sind noch keine Anfragen gespeichert.</strong><p>Neue Anfragen aus dem Kontaktformular erscheinen hier.</p>';
    const results = `<p class="intro">${count}</p>` + (items.length
      ? `<ul>${items.map(showComments ? renderComment : renderRow).join('')}</ul>${renderPagination(page, pageCount, tab)}`
      : `<div class="empty">${empty}</div>`);
    response.end(renderDocument(results, view));
  } catch (error) {
    response.statusCode = error instanceof ReviewStorageUnavailableError ? 503 : 500;
    const message = error instanceof LegacyReviewImportError || error instanceof ReviewStorageUnavailableError
      ? error.message
      : (showComments ? 'Die Kommentare konnten gerade nicht geladen werden.' : 'Die Anfragen konnten gerade nicht geladen werden.');
    response.end(renderDocument(`<p class="intro">${escapeHtml(message)}</p>`, view));
  }
}
