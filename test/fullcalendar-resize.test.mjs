import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  patchResizeObserverSource,
  prepareFullCalendar,
} from '../tools/fullcalendar/patch-resize-observer.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
await prepareFullCalendar(root);
const chunks = join(root, 'node_modules/fullcalendar/chunks');
let source;
for (const name of await readdir(chunks)) {
  if (!name.endsWith('.js')) continue;
  const candidate = await readFile(join(chunks, name), 'utf8');
  if (candidate.includes('let resizeFlushScheduled = false;')) source = candidate;
}
assert.ok(source, 'test the installed ESM observer used by the application');

function harness() {
  let delivering = false;
  const frames = [];
  const values = [];
  const element = {};
  const context = {
    configMap: new Map([
      [
        element,
        {
          watchWidth: true,
          watchHeight: true,
          callback: (width, height) => values.push([width, height]),
        },
      ],
    ]),
    isHandling: false,
    nativeBorderBoxEnabled: true,
    isDimsEqual: (a, b) => a != null && Math.abs(a - b) < 0.01,
    requestAnimationFrame: (callback) => frames.push(callback),
    flushSync: (callback) => {
      assert.equal(delivering, false, 'no synchronous layout commit inside ResizeObserver');
      callback();
    },
    flushAfterSize: () => {
      context.flushes++;
    },
    flushes: 0,
    ResizeObserver: class {
      constructor(callback) {
        this.callback = callback;
      }
    },
  };
  const start = source.indexOf('let resizeFlushScheduled = false;');
  const end = source.indexOf('/*\nPRECONDITION:', start);
  assert.ok(end > start);
  runInNewContext(
    source.slice(start, end) + '\nglobalThis.observer = globalResizeObserver;',
    context,
  );
  return {
    context,
    frames,
    values,
    deliver(width, height) {
      delivering = true;
      try {
        context.observer.callback([
          { target: element, borderBoxSize: [{ inlineSize: width, blockSize: height }] },
        ]);
      } finally {
        delivering = false;
      }
    },
  };
}

test('FullCalendar observer defers its layout commit and coalesces notifications into one frame', () => {
  const h = harness();
  h.deliver(600, 400);
  h.deliver(640, 450);
  assert.equal(h.context.flushes, 0);
  assert.equal(h.frames.length, 1);
  assert.deepEqual(h.values, [
    [600, 400],
    [640, 450],
  ]);
  h.frames.shift()();
  assert.equal(h.context.flushes, 1);
  assert.equal(h.context.isHandling, false);
  h.deliver(650, 450);
  assert.equal(h.frames.length, 1);
});

test('FullCalendar keeps native size deduplication and observers active', () => {
  const h = harness();
  h.deliver(600, 400);
  h.frames.shift()();
  h.deliver(600, 400);
  h.frames.shift()();
  assert.equal(h.values.length, 1);
  h.deliver(700, 400);
  h.frames.shift()();
  assert.deepEqual(h.values.at(-1), [700, 400]);
});

test('FullCalendar layout errors propagate and the scheduler recovers instead of suppressing errors', () => {
  const h = harness();
  const failure = new Error('Layout failed');
  h.context.flushAfterSize = () => {
    throw failure;
  };
  h.deliver(600, 400);
  assert.throws(
    () => h.frames.shift()(),
    (error) => error === failure,
  );
  assert.equal(h.context.isHandling, false);
  h.context.flushAfterSize = () => {
    h.context.flushes++;
  };
  h.deliver(700, 450);
  h.frames.shift()();
  assert.equal(h.context.flushes, 1);
});

test('FullCalendar patch applies on a pristine install and can be reapplied safely', () => {
  const pristine = `const globalResizeObserver = typeof ResizeObserver !== 'undefined' && new ResizeObserver((entries) => {
    isHandling = true;
    flushSync(() => {
        flushAfterSize();
        isHandling = false;
    });
});`;
  const result = patchResizeObserverSource(pristine);
  assert.notEqual(result, pristine);
  assert.ok(result.includes('requestAnimationFrame('));
  assert.equal(patchResizeObserverSource(result), result);
});

test('FullCalendar compatibility patch is idempotent and rejects an unknown implementation', () => {
  assert.equal(patchResizeObserverSource(source), source);
  assert.throws(
    () => patchResizeObserverSource('unrecognized implementation'),
    /implementation changed/,
  );
});

test('FullCalendar upgrade requires an explicit review rather than silently applying an old patch', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'fullcalendar-patch-test-'));
  try {
    await mkdir(join(directory, 'node_modules/fullcalendar'), { recursive: true });
    await writeFile(
      join(directory, 'node_modules/fullcalendar/package.json'),
      JSON.stringify({ version: '7.2.0' }),
    );
    await assert.rejects(prepareFullCalendar(directory), /Review the FullCalendar resize patch/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
