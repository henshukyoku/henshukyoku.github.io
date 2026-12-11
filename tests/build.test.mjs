import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, symlink, rm, unlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRenderer } from '../tools/lib/templates.mjs';
import { collectSite, writeOutput } from '../tools/build.mjs';
import { regularFiles, isPublicAsset, projectRoot } from '../tools/lib/files.mjs';

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'tokosai-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('テンプレートは文字列をHTMLとして実行させず、共通部品を組み合わせる', async (t) => {
  const root = await fixture(t);
  await writeFile(path.join(root, 'page.html'), '{% include "part.html" %}{{ value }}');
  await writeFile(path.join(root, 'part.html'), '<h1>見出し</h1>');
  assert.equal(
    createRenderer(root)('page.html', { value: '<script>alert(1)</script>' }),
    '<h1>見出し</h1>&lt;script&gt;alert(1)&lt;/script&gt;',
  );
});
test('範囲外・リンク・循環した部品は組み立てを止める', async (t) => {
  const root = await fixture(t);
  await writeFile(path.join(root, 'page.html'), '{% include "page.html" %}');
  const render = createRenderer(root);
  assert.throws(() => render('../secret.html'), /HTMLだけ/);
  assert.throws(() => render('page.html'), /循環/);
  await symlink(path.join(root, 'page.html'), path.join(root, 'linked.html'));
  assert.throws(() => render('linked.html'), /リンク/);
  await assert.rejects(regularFiles(root), /リンク/);
});
test('出力先の異常があっても、前回の完成品と範囲外ファイルを壊さない', async (t) => {
  const root = await fixture(t);
  await mkdir(path.join(root, 'dist'));
  await writeFile(path.join(root, 'dist/index.html'), 'previous');
  await writeFile(path.join(root, 'important.txt'), 'keep');
  await assert.rejects(writeOutput(new Map([['../important.txt', 'bad']]), root), /出力範囲外/);
  assert.equal(await readFile(path.join(root, 'important.txt'), 'utf8'), 'keep');
  assert.equal(await readFile(path.join(root, 'dist/index.html'), 'utf8'), 'previous');
  await writeOutput(new Map([['index.html', 'new']]), root);
  assert.equal(await readFile(path.join(root, 'dist/index.html'), 'utf8'), 'new');
});
test('秘密設定・制作原本を公開素材として扱わない', () => {
  for (const name of [
    '.env',
    '.env.local.png',
    'images/design.psd',
    'images/agreement.docx',
    'images/data.xmp',
    '../secret.png',
  ])
    assert.equal(isPublicAsset(name), false, name);
  assert.equal(isPublicAsset('images/屋台.png'), true);
});
test('編集元の各ページを出力し、編集元・制作原本・未使用ライブラリを公開しない', async () => {
  const files = await collectSite();
  const sourcePages = await regularFiles(path.join(projectRoot, 'src/pages'));
  assert.ok(sourcePages.includes('index.html'), 'トップページを用意してください');
  assert.deepEqual(
    [...files.keys()].filter((name) => name.endsWith('.html')).sort(),
    sourcePages.sort(),
  );
  for (const name of files.keys())
    assert.doesNotMatch(
      name,
      /(^src\/|^tools\/|\.psd$|\.docx$|\.xmp$|swiper|hero-slider|package\.json|README|\.env)/,
    );
  assert.doesNotMatch(files.get('index.html'), /<!--|\{[%{]/);
  assert.ok(files.has('scripts/pace-config.js'));
  for (const [name, content] of files)
    if (name.endsWith('.css')) assert.doesNotMatch(content.toString(), /\{%|\{\{/, name);
});

test('ページを追加・削除すると、ページ数の設定変更なしで完成品も増減する', async (t) => {
  const root = await fixture(t);
  for (const directory of ['src/pages', 'src/styles', 'src/scripts', 'public', 'vendor'])
    await mkdir(path.join(root, directory), { recursive: true });
  await writeFile(path.join(root, 'vendor/manifest.json'), '[]');
  await writeFile(path.join(root, 'src/pages/index.html'), '<!doctype html><title>トップ</title>');
  await writeFile(
    path.join(root, 'src/pages/new-page.html'),
    '<!doctype html><title>新ページ</title>',
  );
  await writeOutput(await collectSite(root), root);
  assert.equal((await regularFiles(path.join(root, 'dist'))).length, 2);
  assert.match(await readFile(path.join(root, 'dist/new-page.html'), 'utf8'), /新ページ/);
  await unlink(path.join(root, 'src/pages/new-page.html'));
  await writeOutput(await collectSite(root), root);
  assert.deepEqual(await regularFiles(path.join(root, 'dist')), ['index.html']);
});
