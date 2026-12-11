import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import serveStatic from 'serve-static';

const { SITE_AUTH_USERNAME: username, SITE_AUTH_PASSWORD: password } = process.env;
if (!username || username.includes(':') || !password) {
  throw new Error('Set a valid SITE_AUTH_USERNAME and SITE_AUTH_PASSWORD before starting the site.');
}

const siteDirectory = new URL('../dist/', import.meta.url);
const notFoundPage = readFileSync(new URL('404.html', siteDirectory));
const serveSite = serveStatic(fileURLToPath(siteDirectory), {
  cacheControl: false,
  redirect: false,
});
const expectedCredentials = createHash('sha256').update(`${username}:${password}`).digest();

createServer((request, response) => {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Vary', 'Authorization');

  const basic = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(request.headers.authorization ?? '');
  const credentials = basic && createHash('sha256').update(Buffer.from(basic[1], 'base64')).digest();
  if (!credentials || !timingSafeEqual(credentials, expectedCredentials)) {
    response.writeHead(401, {
      'Content-Type': 'text/plain; charset=utf-8',
      'WWW-Authenticate': 'Basic realm="Sozialstation Mobil", charset="UTF-8"',
    });
    response.end('Anmeldung erforderlich.');
    return;
  }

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
}).listen(Number(process.env.PORT || 4321), '0.0.0.0');
