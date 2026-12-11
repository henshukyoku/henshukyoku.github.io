/** npm run preview: dist/だけを、このパソコン内で表示する。編集元や秘密ファイルは配信しない。 */
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { lstat, realpath, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectRoot, isInside, isPublicAsset } from './lib/files.mjs';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

export function requestPath(url) {
  const decoded = decodeURIComponent(url.split('?')[0]);
  if (
    decoded.includes('\\') ||
    decoded.includes('\0') ||
    !decoded.startsWith('/') ||
    decoded.startsWith('//')
  )
    throw new Error('Invalid URL');
  const parts = decoded.split('/').filter(Boolean);
  if (parts.some((part) => part.startsWith('.'))) throw new Error('Private path');
  return parts.join('/') || 'index.html';
}

export async function createStaticServer(root = path.join(projectRoot, 'dist')) {
  if ((await lstat(root)).isSymbolicLink())
    throw new Error('配信フォルダをリンクにしないでください');
  const canonicalRoot = await realpath(root);
  const config = JSON.parse(await readFile(path.join(projectRoot, 'vercel.json'), 'utf8'));
  const headers = Object.fromEntries(
    config.headers[0].headers.map(({ key, value }) => [key, value]),
  );
  return createServer(async (req, res) => {
    for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
    res.setHeader('Cache-Control', 'no-store');
    const end = (status, text) => {
      res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(req.method === 'HEAD' ? undefined : text);
    };
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || ''))
      return end(403, 'Forbidden');
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return end(405, 'Method not allowed');
    }
    try {
      const name = requestPath(req.url);
      if (
        !/^[\w-]+\.html$/.test(name) &&
        !/^(scripts\/.+\.js|styles\/.+\.css)$/.test(name) &&
        !isPublicAsset(name)
      )
        return end(404, 'Not found');
      const filename = path.resolve(canonicalRoot, name);
      if (!isInside(canonicalRoot, filename)) return end(403, 'Forbidden');
      const actual = await realpath(filename);
      if (!isInside(canonicalRoot, actual) || actual !== filename) return end(403, 'Forbidden');
      const info = await lstat(actual);
      if (!info.isFile()) return end(404, 'Not found');
      const type = types[path.extname(actual).toLowerCase()];
      if (!type) return end(404, 'Not found');
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size });
      if (req.method === 'HEAD') return res.end();
      createReadStream(actual)
        .on('error', () => res.destroy())
        .pipe(res);
    } catch (error) {
      if (res.headersSent) return res.destroy();
      end(
        error.code === 'ENOENT' ? 404 : 400,
        error.code === 'ENOENT' ? 'Not found' : 'Bad request',
      );
    }
  });
}

export async function serve() {
  const server = await createStaticServer();
  const port = Number(process.env.PORT || 4173);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORTが不正です');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  console.log(`確認用URL: http://127.0.0.1:${port} （このパソコン内だけ。終了はCtrl+C）`);
  return server;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await serve();
