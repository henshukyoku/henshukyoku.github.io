import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtemp, writeFile, symlink, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createStaticServer, requestPath } from '../tools/serve.mjs';

test('URLの文字コードを戻した後にも、秘密ファイルへの移動を拒否する', () => {
  for (const url of ['/../.env', '/%2e%2e/.env', '/%2eenv', '/%5csecret', '/%00', '//other/path'])
    assert.throws(() => requestPath(url));
  assert.equal(requestPath('/images/%E5%B1%8B%E5%8F%B0.png?v=1'), 'images/屋台.png');
});
test('確認用サーバーは公開ファイルだけを配信し、安全用ヘッダーを返す', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'tokosai-server-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, 'index.html'), '<h1>site</h1>');
  await writeFile(path.join(root, '.env'), 'fixture-private');
  await writeFile(path.join(root, 'README.md'), 'internal');
  await symlink(path.join(root, 'index.html'), path.join(root, 'linked.html'));
  const server = await createStaticServer(root);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const port = server.address().port;
  function get(url, options = {}) {
    return new Promise((resolve, reject) => {
      const req = request({ hostname: '127.0.0.1', port, path: url, ...options }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      });
      req.on('error', reject);
      req.end();
    });
  }
  const result = await get('/');
  assert.equal(result.status, 200);
  assert.equal(result.headers['x-content-type-options'], 'nosniff');
  assert.match(result.headers['content-security-policy'], /script-src 'self';/);
  assert.doesNotMatch(result.headers['content-security-policy'], /script-src[^;]*unsafe/);
  for (const url of ['/../.env', '/%2eenv', '/README.md', '/linked.html', '/src/pages/index.html'])
    assert.notEqual((await get(url)).status, 200, url);
  assert.equal((await get('/', { headers: { Host: 'attacker.invalid' } })).status, 403);
  assert.equal((await get('/', { method: 'POST' })).status, 405);
  assert.equal((await get('/', { method: 'HEAD' })).body, '');
});
