/** npm run dev: 最初に組み立て、保存するたびに作り直す。ブラウザは手動で再読み込みする。 */
import { watch } from 'node:fs';
import path from 'node:path';
import { build } from './build.mjs';
import { serve } from './serve.mjs';
import { projectRoot } from './lib/files.mjs';

await build();
const server = await serve();
let running = false;
let pending = false;
let timer;
async function rebuild() {
  if (running) {
    pending = true;
    return;
  }
  running = true;
  do {
    pending = false;
    try {
      await build();
      console.log('反映しました。ブラウザを再読み込みしてください。');
    } catch (error) {
      console.error(`組み立てを中止しました。前の画面を保持します。\n${error.message}`);
    }
  } while (pending);
  running = false;
}
const watchers = ['src', 'public', 'vendor'].map((directory) =>
  watch(path.join(projectRoot, directory), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 150);
  }),
);
function close() {
  clearTimeout(timer);
  watchers.forEach((watcher) => watcher.close());
  server.close();
}
process.once('SIGINT', close);
process.once('SIGTERM', close);
