/** npm run build: 公開してよいファイルだけをdist/に組み立てる。検査失敗時は前回のdist/を残す。 */
import { readFile, mkdir, writeFile, mkdtemp, rename, rm, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import postcss from 'postcss';
import { createRenderer } from './lib/templates.mjs';
import { projectRoot, regularFiles, isPublicAsset, isInside } from './lib/files.mjs';
import { removeHtmlComments, validateSite } from './lib/validate.mjs';

export async function collectSite(root = projectRoot) {
  const sourceRoot = path.join(root, 'src');
  const render = createRenderer(sourceRoot);
  const files = new Map();
  for (const page of await regularFiles(path.join(sourceRoot, 'pages'))) {
    if (!/^[\w-]+\.html$/.test(page)) throw new Error(`ページ名を確認してください: ${page}`);
    files.set(page, removeHtmlComments(render(`pages/${page}`, { currentPage: page })));
  }
  for (const name of await regularFiles(path.join(sourceRoot, 'styles'))) {
    if (!name.endsWith('.css')) throw new Error(`CSS以外のファイル: ${name}`);
    // CSSは標準の@importをそのまま使う。HTML用の組み立て指示は混ぜない。
    const source = await readFile(path.join(sourceRoot, 'styles', name), 'utf8');
    const css = postcss.parse(source, { from: name });
    css.walkComments((comment) => comment.remove());
    files.set(`styles/${name}`, css.toString());
  }
  for (const name of await regularFiles(path.join(sourceRoot, 'scripts'))) {
    if (!name.endsWith('.js')) throw new Error(`JavaScript以外のファイル: ${name}`);
    files.set(`scripts/${name}`, await readFile(path.join(sourceRoot, 'scripts', name)));
  }
  for (const name of await regularFiles(path.join(root, 'public'))) {
    if (!isPublicAsset(name)) throw new Error(`公開用の画像・PDF等ではありません: public/${name}`);
    files.set(name, await readFile(path.join(root, 'public', name)));
  }
  const vendors = JSON.parse(await readFile(path.join(root, 'vendor/manifest.json'), 'utf8'));
  for (const entry of vendors) {
    // ライセンス表記を含む配布物をそのまま使う。変更された場合はビルドを止める。
    if (
      !/^(node_modules|vendor)\/[\w./-]+$/.test(entry.source) ||
      entry.source.split('/').includes('..')
    )
      throw new Error('外部ライブラリの参照先が不正です');
    if (!/^scripts\/vendors\/[\w.-]+\.js$/.test(entry.output))
      throw new Error('外部ライブラリの出力先が不正です');
    const data = await readFile(path.join(root, entry.source));
    if (createHash('sha256').update(data).digest('hex') !== entry.sha256)
      throw new Error(`外部ライブラリの中身が登録時と違います: ${entry.name}`);
    files.set(entry.output, data);
  }
  validateSite(files);
  return files;
}

/** distは作り直せる完成品専用フォルダ。編集元を消さないよう場所を固定する。 */
export async function writeOutput(files, root = projectRoot) {
  const output = path.join(root, 'dist');
  const cache = path.join(root, '.cache');
  await mkdir(cache, { recursive: true });
  if ((await lstat(cache)).isSymbolicLink())
    throw new Error('.cacheを別フォルダへのリンクにしないでください');
  const existing = await lstat(output).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (existing && (!existing.isDirectory() || existing.isSymbolicLink()))
    throw new Error('distは通常のフォルダである必要があります');
  const stage = await mkdtemp(path.join(cache, 'build-'));
  const backup = `${stage}-previous`;
  let moved = false;
  try {
    for (const [name, content] of files) {
      const filename = path.resolve(stage, name);
      if (!isInside(stage, filename) || path.isAbsolute(name))
        throw new Error(`出力範囲外のファイル: ${name}`);
      await mkdir(path.dirname(filename), { recursive: true });
      await writeFile(filename, content);
    }
    if (existing) {
      await rename(output, backup);
      moved = true;
    }
    try {
      await rename(stage, output);
    } catch (error) {
      if (moved) await rename(backup, output);
      throw error;
    }
    if (moved) await rm(backup, { recursive: true });
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

export async function build(root = projectRoot) {
  const files = await collectSite(root);
  await writeOutput(files, root);
  console.log(`dist/に${files.size}ファイルを作成しました。ネット上への公開はしていません。`);
  return files;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await build();
