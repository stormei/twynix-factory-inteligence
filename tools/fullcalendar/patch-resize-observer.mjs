import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// FullCalendar 7.1.0: layout writes in its ResizeObserver delivery trigger a browser loop warning.
// Apply only to the ESM implementation used by Angular. Never replace ResizeObserver or hide errors.
// Review/remove on upgrade: https://github.com/fullcalendar/fullcalendar/issues/8082
const original = `    flushSync(() => {
        flushAfterSize();
        isHandling = false;
    });
});`;
const patched = `    // TwynIX: commit size-dependent DOM writes outside ResizeObserver delivery.
    if (!resizeFlushScheduled) {
        resizeFlushScheduled = true;
        requestAnimationFrame(() => {
            resizeFlushScheduled = false;
            flushSync(() => {
                try {
                    flushAfterSize();
                } finally {
                    isHandling = false;
                }
            });
        });
    }
});`;
const observer =
  "const globalResizeObserver = typeof ResizeObserver !== 'undefined' && new ResizeObserver((entries) => {";

export function patchResizeObserverSource(source) {
  if (source.includes(patched) && source.includes('let resizeFlushScheduled = false;'))
    return source;
  if (source.split(original).length !== 2 || source.split(observer).length !== 2)
    throw new Error(
      'FullCalendar resize implementation changed. Review the compatibility patch before building.',
    );
  return source
    .replace(observer, 'let resizeFlushScheduled = false;\n' + observer)
    .replace(original, patched);
}

export async function prepareFullCalendar(root) {
  const directory = join(root, 'node_modules/fullcalendar');
  const { version } = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
  if (version !== '7.1.0')
    throw new Error(`Review the FullCalendar resize patch for version ${version}; expected 7.1.0.`);
  const chunks = join(directory, 'chunks');
  const candidates = [];
  for (const name of await readdir(chunks)) {
    if (!name.endsWith('.js')) continue;
    const path = join(chunks, name);
    const source = await readFile(path, 'utf8');
    if (source.includes(observer)) candidates.push({ path, source });
  }
  if (candidates.length !== 1)
    throw new Error('Expected one FullCalendar ESM resize observer implementation.');
  const { path, source } = candidates[0];
  const result = patchResizeObserverSource(source);
  if (result !== source) await writeFile(path, result);
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepareFullCalendar(root);
}
