/**
 * Nunjucksという既存の道具で、各ページのHTMLと共通部品を組み合わせる。
 * テンプレートは管理者が編集したローカルファイルだけを使う。外部入力は読み込まない。
 */
import fs from 'node:fs';
import path from 'node:path';
import nunjucks from 'nunjucks';
import { isInside } from './files.mjs';

export function createRenderer(sourceRoot) {
  if (fs.lstatSync(sourceRoot).isSymbolicLink())
    throw new Error('src/を別フォルダへのリンクにしないでください');
  const canonicalRoot = fs.realpathSync(sourceRoot);
  class LocalLoader extends nunjucks.Loader {
    isRelative() {
      return false;
    }
    getSource(name) {
      const filename = path.resolve(canonicalRoot, name);
      if (
        path.isAbsolute(name) ||
        name.split(/[\\/]/).includes('..') ||
        !isInside(canonicalRoot, filename) ||
        !/\.html$/.test(name)
      ) {
        throw new Error(`src/内のHTMLだけを読み込めます: ${name}`);
      }
      const real = fs.realpathSync(filename);
      if (!isInside(canonicalRoot, real) || real !== filename)
        throw new Error(`リンクされた部品は使えません: ${name}`);
      return { src: fs.readFileSync(filename, 'utf8'), path: name, noCache: true };
    }
  }
  const loader = new LocalLoader();
  const environment = new nunjucks.Environment(loader, {
    autoescape: true,
    throwOnUndefined: true,
  });

  function verifyIncludes(name, parents = []) {
    if (parents.includes(name))
      throw new Error(`部品の読み込みが循環しています: ${[...parents, name].join(' → ')}`);
    const parsed = nunjucks.parser.parse(loader.getSource(name).src);
    for (const include of parsed.findAll(nunjucks.nodes.Include)) {
      if (
        !(include.template instanceof nunjucks.nodes.Literal) ||
        typeof include.template.value !== 'string'
      ) {
        throw new Error(`includeには部品のファイル名を直接書いてください: ${name}`);
      }
      verifyIncludes(include.template.value, [...parents, name]);
    }
  }

  return (name, values = {}) => {
    verifyIncludes(name);
    return environment.render(name, values);
  };
}
