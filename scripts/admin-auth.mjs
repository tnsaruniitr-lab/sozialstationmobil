import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const adminPath = '/admin/';
const cookieName = 'sozialstationAdminSession';
const sessionSeconds = 20 * 60;
const maxFormBytes = 4096;

export function credentialsDigest(username, password) {
  if (!username || username.includes(':') || !password) return null;
  return createHash('sha256').update(`${username}:${password}`).digest();
}

function matchesBasic(request, expected) {
  const basic = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(request.headers.authorization ?? '');
  const actual = basic && createHash('sha256').update(Buffer.from(basic[1], 'base64')).digest();
  return expected && actual && timingSafeEqual(actual, expected);
}

export function requireCredentials(request, response, expected, realm) {
  if (matchesBasic(request, expected)) return true;
  response.writeHead(401, {
    'Content-Type': 'text/plain; charset=utf-8',
    'WWW-Authenticate': `Basic realm="${realm}", charset="UTF-8"`,
  });
  response.end('Anmeldung erforderlich.');
  return false;
}

function sendText(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(message);
}

function redirect(response, status, location) {
  response.writeHead(status, { Location: location });
  response.end();
}

function showLogin(response, destination, hasError = false) {
  const action = destination.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  response.end(`<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Anmelden | Sozialstation Mobil</title>
  <style>
    :root { color-scheme: light; font: 100%/1.5 system-ui, sans-serif; color: #1c2b39; background: #faf9f6; }
    * { box-sizing: border-box; } body { margin: 0; }
    main { max-width: 25rem; margin: clamp(2rem, 12vh, 7rem) auto; padding-inline: 1rem; }
    .brand { color: #5a0c29; font-size: 1.05rem; font-weight: 750; margin: 0 0 .9rem; }
    .brand span { color: #c71a55; }
    form { display: grid; gap: .85rem; padding: 1.45rem; border: 1px solid #e9e3d6; border-radius: 1.1rem; background: #fff; }
    h1 { margin: 0; color: #5a0c29; font-size: 1.6rem; }
    label { display: grid; gap: .3rem; font-weight: 650; }
    input, button { padding: .62rem .8rem; border-radius: .55rem; font: inherit; }
    input { width: 100%; color: inherit; border: 1px solid #d9d0bd; background: #fff; }
    button { min-height: 2.6rem; margin-top: .3rem; cursor: pointer; border: 0; color: #fff; background: #a81648; font-weight: 700; }
    button:hover { background: #8a123c; }
    :focus-visible { outline: 2px solid #c71a55; outline-offset: 2px; }
    .error { margin: 0; padding: .6rem .75rem; border-radius: .5rem; color: #8a123c; background: #fce4ec; }
  </style>
</head>
<body><main><p class="brand">Sozialstation <span>Mobil</span></p>
  <form action="${action}" method="post">
    <h1>Zur Verwaltung anmelden</h1>
    ${hasError ? '<p class="error" role="alert">Benutzername oder Passwort stimmt nicht.</p>' : ''}
    <input name="action" type="hidden" value="login">
    <label>Benutzername<input name="username" autocomplete="username" required></label>
    <label>Passwort<input name="password" type="password" autocomplete="current-password" required></label>
    <button type="submit">Anmelden</button>
  </form>
</main></body>
</html>`);
}

async function readForm(request) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') return null;
  if (Number(request.headers['content-length']) > maxFormBytes) {
    request.resume();
    return null;
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxFormBytes) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

function sessionCookie(value, maxAge, origin) {
  const secure = origin.startsWith('https:') ? '; Secure' : '';
  return `${cookieName}=${value}; Path=${adminPath}; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure}`;
}

export function createLocalAdminGate(expected) {
  const sessionKey = randomBytes(32);
  const sign = (payload, origin) => createHmac('sha256', sessionKey).update(origin).update('|').update(payload).digest();

  function hasSession(request, origin) {
    const value = request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
    const token = /^(\d{10,12}\.[a-f0-9]{32})\.([a-f0-9]{64})$/.exec(value?.slice(cookieName.length + 1) ?? '');
    if (!token || Number(token[1].split('.')[0]) <= Math.floor(Date.now() / 1000)) return false;
    return timingSafeEqual(sign(token[1], origin), Buffer.from(token[2], 'hex'));
  }

  return async (request, response, origin) => {
    response.removeHeader('Access-Control-Allow-Origin');
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    response.setHeader('Referrer-Policy', 'same-origin');
    response.setHeader('Vary', 'Cookie, Authorization, Sec-Fetch-Site, Sec-Fetch-Mode, Sec-Fetch-Dest');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Robots-Tag', 'noindex, nofollow');

    const requestOrigin = request.headers.origin;
    const fetchSite = request.headers['sec-fetch-site'];
    const crossSite = Boolean(fetchSite && fetchSite !== 'none' && fetchSite !== 'same-origin');
    const canShowCrossSiteLogin = request.method === 'GET' && !requestOrigin &&
      request.headers['sec-fetch-mode'] === 'navigate' && request.headers['sec-fetch-dest'] === 'document';
    if (!origin || (requestOrigin && requestOrigin !== origin) || (crossSite && !canShowCrossSiteLogin)) {
      sendText(response, 403, 'Die Verwaltung ist nur in der lokalen Vorschau erreichbar.');
      return false;
    }
    if (!expected) {
      sendText(response, 404, 'Seite nicht gefunden.');
      return false;
    }

    const requested = new URL(request.url ?? adminPath, origin);
    const destination = `${adminPath}${requested.search}`;
    if (request.method === 'GET') {
      if (requested.pathname !== adminPath) redirect(response, 308, destination);
      else if (!crossSite && (hasSession(request, origin) || matchesBasic(request, expected))) return true;
      else showLogin(response, destination);
      return false;
    }

    if (request.method !== 'POST' || requested.pathname !== adminPath) {
      response.setHeader('Allow', 'GET, POST');
      sendText(response, 405, 'Diese Methode wird nicht unterstützt.');
      return false;
    }
    if (requestOrigin !== origin || (fetchSite && fetchSite !== 'same-origin')) {
      sendText(response, 403, 'Die Anmeldung ist nur von derselben Website aus möglich.');
      return false;
    }

    const form = await readForm(request);
    if (form?.get('action') === 'logout') {
      response.setHeader('Set-Cookie', sessionCookie('', 0, origin));
      redirect(response, 303, adminPath);
      return false;
    }
    const actual = form && credentialsDigest(form.get('username'), form.get('password'));
    if (form?.get('action') !== 'login' || !actual || !timingSafeEqual(actual, expected)) {
      showLogin(response, destination, true);
      return false;
    }

    const expires = Math.floor(Date.now() / 1000) + sessionSeconds;
    const payload = `${expires}.${randomBytes(16).toString('hex')}`;
    const token = `${payload}.${sign(payload, origin).toString('hex')}`;
    response.setHeader('Set-Cookie', sessionCookie(token, sessionSeconds, origin));
    redirect(response, 303, destination);
    return false;
  };
}
