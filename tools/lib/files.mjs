/** 作業用のファイルを公開範囲へ混ぜないための、ファイル操作の共通処理。 */
import { lstat, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
export const ignoredNames = new Set(['.DS_Store', '.gitkeep']);

export function isInside(root, filename) {
  const relative = path.relative(path.resolve(root), path.resolve(filename));
  return (
    relative === '' ||
    (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
  );
}

/** ショートカット（symlink）で範囲外のファイルを公開しない。 */
export async function regularFiles(root) {
  const result = [];
  if ((await lstat(root)).isSymbolicLink())
    throw new Error(`リンクされたフォルダは使えません: ${root}`);
  const canonicalRoot = await realpath(root);
  async function visit(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (ignoredNames.has(entry.name)) continue;
      const filename = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`リンクされたファイルは使えません: ${filename}`);
      if (entry.name.startsWith('.'))
        throw new Error(`隠しファイルを公開対象に置かないでください: ${filename}`);
      if (!isInside(canonicalRoot, await realpath(filename)))
        throw new Error(`範囲外のファイル: ${filename}`);
      if (entry.isDirectory()) await visit(filename);
      else if (entry.isFile()) result.push(path.relative(root, filename).split(path.sep).join('/'));
      else throw new Error(`通常のファイルではありません: ${filename}`);
    }
  }
  await visit(root);
  return result.sort();
}

export const publicExtensions = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.ico',
  '.pdf',
  '.woff',
  '.woff2',
]);

export function isPublicAsset(name) {
  return (
    !name.split('/').some((part) => part.startsWith('.')) &&
    publicExtensions.has(path.extname(name).toLowerCase())
  );
}
