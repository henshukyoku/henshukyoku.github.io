/** npm run check: 公開用ファイルと編集元の一致、URL、安全上のルール、JS文法を確認する。 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { collectSite } from './build.mjs';
import { projectRoot, regularFiles } from './lib/files.mjs';

const files = await collectSite();
const output = path.join(projectRoot, 'dist');
const actual = await regularFiles(output);
const errors = [];
for (const name of actual)
  if (!files.has(name)) errors.push(`公開対象外のファイルがdist/にあります: ${name}`);
for (const [name, expected] of files) {
  const current = await readFile(path.join(output, name)).catch(() => null);
  if (!current || !current.equals(Buffer.from(expected)))
    errors.push(`未反映または変更済み: ${name}。npm run build を実行してください。`);
}
for (const directory of ['src/scripts', 'tools', 'tests']) {
  for (const name of await regularFiles(path.join(projectRoot, directory))) {
    if (!/\.(js|mjs)$/.test(name)) continue;
    const result = spawnSync(
      process.execPath,
      ['--check', path.join(projectRoot, directory, name)],
      { encoding: 'utf8' },
    );
    if (result.status !== 0) errors.push(`${directory}/${name}: ${result.stderr || result.error}`);
  }
}
if (errors.length) throw new Error(errors.join('\n'));
console.log(
  '公開ファイル・リンク・安全上のルール・JavaScriptの書き方に問題は見つかりませんでした。画面も確認してください。',
);
