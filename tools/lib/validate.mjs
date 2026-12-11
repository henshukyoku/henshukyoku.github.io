/** HTML/CSSを専用の解析器で読み、公開前にリンクと危険な記述を検査する。 */
import path from 'node:path';
import { parse, parseFragment } from 'parse5';
import postcss from 'postcss';
import valueParser from 'postcss-value-parser';

export function elements(html, fragment = false) {
  const result = [];
  function visit(node) {
    if (node.tagName) result.push(node);
    for (const child of node.childNodes || []) visit(child);
    if (node.content) visit(node.content);
  }
  visit(fragment ? parseFragment(html) : parse(html));
  return result;
}

export function removeHtmlComments(html) {
  const positions = [];
  function visit(node) {
    if (node.nodeName === '#comment') positions.push(node.sourceCodeLocation);
    for (const child of node.childNodes || []) visit(child);
  }
  visit(parse(html, { sourceCodeLocationInfo: true }));
  for (const loc of positions.sort((a, b) => b.startOffset - a.startOffset))
    html = html.slice(0, loc.startOffset) + html.slice(loc.endOffset);
  return html;
}

export function validateSite(files) {
  const errors = [];
  const ids = new Map();
  const documents = new Map();
  for (const [name, data] of files) {
    if (!name.endsWith('.html') && !name.endsWith('.svg')) continue;
    const nodes = elements(data.toString(), name.endsWith('.svg'));
    documents.set(name, nodes);
    const found = new Set();
    for (const node of nodes) {
      const id = node.attrs.find((attr) => attr.name === 'id')?.value;
      if (id) {
        if (found.has(id)) errors.push(`${name}: 同じidが重複しています: ${id}`);
        found.add(id);
      }
    }
    ids.set(name, found);
  }
  function reference(owner, value, kind = 'link') {
    if (!value || (kind === 'css' && value.startsWith('#'))) return;
    if (value.includes('\\')) {
      errors.push(`${owner}: URLにバックスラッシュを使わないでください`);
      return;
    }
    let url;
    try {
      url = new URL(value, `https://site.invalid/${owner}`);
    } catch {
      errors.push(`${owner}: 不正なURL: ${value}`);
      return;
    }
    if (url.protocol === 'data:' && (kind === 'image' || kind === 'css')) {
      if (!/^data:image\//i.test(value)) errors.push(`${owner}: 画像以外のdata URLは使えません`);
      return;
    }
    const schemes = kind === 'link' ? ['https:', 'http:', 'mailto:', 'tel:'] : ['https:'];
    if (!schemes.includes(url.protocol)) {
      errors.push(`${owner}: 許可していないURL形式: ${url.protocol}`);
      return;
    }
    if (url.origin !== 'https://site.invalid') {
      const allowed = {
        script: [],
        iframe: ['https://www.google.com'],
        stylesheet: ['https://fonts.googleapis.com'],
        image: [],
        css: ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
        form: [],
      };
      if (kind in allowed && !allowed[kind].includes(url.origin))
        errors.push(`${owner}: 許可していない読み込み先: ${url.origin}`);
      return;
    }
    let target;
    try {
      target = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html';
    } catch {
      errors.push(`${owner}: URLの文字コードが不正です`);
      return;
    }
    if (!files.has(target)) {
      errors.push(`${owner}: 公開ファイルに参照先がありません: ${value}`);
      return;
    }
    if (url.hash && ids.has(target)) {
      let fragment;
      try {
        fragment = decodeURIComponent(url.hash.slice(1));
      } catch {
        errors.push(`${owner}: ページ内リンクの文字コードが不正です`);
        return;
      }
      if (!ids.get(target).has(fragment))
        errors.push(`${owner}: ページ内の移動先がありません: ${value}`);
    }
  }

  // CSSファイルだけでなく、HTML/SVGに直接書かれた装飾の画像参照も同じ基準で確かめる。
  function checkCss(name, css) {
    let root;
    try {
      root = postcss.parse(css, { from: name });
    } catch (error) {
      errors.push(`${name}: ${error.reason}`);
      return;
    }
    // @importを通常の指定の後ろに置くと、ブラウザが読み飛ばしてしまう。
    let passedImports = false;
    for (const node of root.nodes) {
      if (node.type === 'comment') continue;
      if (node.type === 'atrule' && node.name === 'import') {
        if (passedImports) errors.push(`${name}: @importはCSSの先頭にまとめてください`);
      } else if (
        !(
          node.type === 'atrule' &&
          (node.name === 'charset' || (node.name === 'layer' && !node.nodes))
        )
      )
        passedImports = true;
    }
    function checkValue(value) {
      valueParser(value).walk((node) => {
        if (node.type === 'function' && node.value.toLowerCase() === 'url')
          reference(name, node.nodes.map((part) => part.value).join(''), 'css');
      });
    }
    root.walkDecls((decl) => checkValue(decl.value));
    root.walkAtRules('import', (rule) => {
      const first = valueParser(rule.params).nodes.find(
        (node) => node.type !== 'space' && node.type !== 'comment',
      );
      // @import "file.css" と @import url("file.css") の両方がCSSの正規の書き方。
      if (first?.type === 'string') reference(name, first.value, 'css');
      else checkValue(rule.params);
    });
  }

  for (const [name, nodes] of documents)
    for (const node of nodes) {
      const attrs = Object.fromEntries(node.attrs.map((attr) => [attr.name, attr.value]));
      if (attrs.style) checkCss(name, `.inline { ${attrs.style} }`);
      if (node.tagName === 'style')
        checkCss(name, (node.childNodes || []).map((child) => child.value || '').join(''));
      for (const key of Object.keys(attrs))
        if (/^on/i.test(key))
          errors.push(`${name}: HTML内に操作コードを書かず、src/scripts/に分けてください: ${key}`);
      if (node.tagName === 'base') errors.push(`${name}: baseタグは使えません`);
      if (attrs.srcdoc !== undefined) errors.push(`${name}: srcdocは使えません`);
      if (node.tagName === 'script' && !attrs.src)
        errors.push(`${name}: scriptは外部ファイルに分けてください`);
      if (attrs.target?.toLowerCase() === '_blank' && !attrs.rel?.split(/\s+/).includes('noopener'))
        errors.push(`${name}: 別タブを開くリンクにrel="noopener"が必要です`);
      if (attrs.href)
        reference(
          name,
          attrs.href,
          node.tagName === 'image'
            ? 'image'
            : node.tagName === 'link' && attrs.rel === 'stylesheet'
              ? 'stylesheet'
              : 'link',
        );
      if (attrs.src)
        reference(
          name,
          attrs.src,
          node.tagName === 'script' ? 'script' : node.tagName === 'iframe' ? 'iframe' : 'image',
        );
      if (attrs.poster) reference(name, attrs.poster, 'image');
      if (attrs.action) reference(name, attrs.action, 'form');
      if (attrs.srcset)
        for (const candidate of attrs.srcset.split(','))
          reference(name, candidate.trim().split(/\s+/)[0], 'image');
    }
  for (const [name, data] of files) {
    if (path.extname(name) !== '.css') continue;
    checkCss(name, data.toString());
  }
  if (errors.length) throw new Error(errors.join('\n'));
}
