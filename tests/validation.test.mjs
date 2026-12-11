import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSite } from '../tools/lib/validate.mjs';

const page = (body) =>
  new Map([
    [
      'index.html',
      `<!doctype html><html><head><title>test</title></head><body>${body}</body></html>`,
    ],
  ]);
test('コメント内の例示をリンクや実行コードと誤認しない', () => {
  assert.doesNotThrow(() =>
    validateSite(page('<!-- <img src="missing.png"><script>bad()</script> --><p>本文</p>')),
  );
});
test('紛失した画像、存在しない移動先、重複idを検出する', () => {
  assert.throws(() => validateSite(page('<img src="missing.png">')), /参照先/);
  assert.throws(() => validateSite(page('<a href="#missing">移動</a>')), /移動先/);
  assert.throws(() => validateSite(page('<div id="a"></div><div id="a"></div>')), /重複/);
});
test('スクリプト挿入と外部への意図しない読み込みを拒否する', () => {
  for (const html of [
    '<script>alert(1)</script>',
    '<img src="a.png" onerror="alert(1)">',
    '<a href="java&#x73;cript:alert(1)">link</a>',
    '<iframe src="https://unknown.invalid"></iframe>',
    '<script src="https://unknown.invalid/code.js"></script>',
    '<iframe srcdoc="<p>example</p>"></iframe>',
  ])
    assert.throws(() => validateSite(page(html)));
});
test('別タブの保護と、実際に使用するGoogleマップの読み込みを検査する', () => {
  assert.throws(
    () => validateSite(page('<a target="_blank" href="https://example.org">link</a>')),
    /noopener/,
  );
  assert.doesNotThrow(() =>
    validateSite(
      page(
        '<a target="_blank" rel="noopener noreferrer" href="https://example.org">link</a><iframe src="https://www.google.com/maps/embed"></iframe>',
      ),
    ),
  );
});
test('CSS内の画像参照を検査し、文字列内の括弧を誤解しない', () => {
  const files = page('<link rel="stylesheet" href="styles/a.css">');
  files.set('styles/a.css', '.a { background: url("../images/photo(1).png"); }');
  assert.throws(() => validateSite(files), /参照先/);
  files.set('images/photo(1).png', Buffer.from('fixture'));
  assert.doesNotThrow(() => validateSite(files));
});
test('CSSの別表記とHTML・SVG内の装飾も、外部読み込み検査を通す', () => {
  for (const css of [
    '@import "https://unknown.invalid/style.css";',
    '@import url("https://unknown.invalid/style.css");',
  ]) {
    const files = page('<p>本文</p>');
    files.set('styles/a.css', css);
    assert.throws(() => validateSite(files), /許可していない読み込み先/);
  }
  assert.throws(
    () => validateSite(page('<p style="background: url(missing.png)">本文</p>')),
    /参照先/,
  );
  const files = page('<img src="images/a.svg">');
  files.set('images/a.svg', '<svg><style>.a { fill: url(missing.svg); }</style></svg>');
  assert.throws(() => validateSite(files), /参照先/);
});

test('ブラウザに無視される位置へCSSの読み込みを書いたら知らせる', () => {
  const files = page('<p>本文</p>');
  files.set('styles/shared.css', 'p { color: black; }');
  files.set('styles/page.css', 'p { margin: 0; } @import "shared.css";');
  assert.throws(() => validateSite(files), /@importはCSSの先頭/);
  files.set('styles/page.css', '@import "shared.css"; p { margin: 0; }');
  assert.doesNotThrow(() => validateSite(files));
});
