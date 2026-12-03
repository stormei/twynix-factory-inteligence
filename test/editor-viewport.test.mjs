import test from 'node:test';
import assert from 'node:assert/strict';
import { editorViewportTransform } from '../dist/app/shared/svg/editor-viewport.js';

test('SVG rulers align with a centered, letterboxed canvas', () => {
  const transform = editorViewportTransform({ x: 0, y: 0, w: 1600, h: 1000 }, 1000, 600);
  assert.deepEqual(transform, { zoom: 0.6, panX: 20, panY: 0 });
  assert.equal(transform.panX + 1600 * transform.zoom, 980);
});
test('SVG rulers follow a zoomed and panned viewBox', () => {
  const transform = editorViewportTransform({ x: 300, y: 200, w: 800, h: 500 }, 1000, 600);
  assert.deepEqual(transform, { zoom: 1.2, panX: -340, panY: -240 });
  assert.equal(transform.panX + 300 * transform.zoom, 20);
  assert.equal(transform.panY + 200 * transform.zoom, 0);
});
test('SVG ruler transforms reject unmeasured or invalid viewports', () => {
  for (const view of [
    { x: 0, y: 0, w: 0, h: 100 },
    { x: NaN, y: 0, w: 100, h: 100 },
  ]) {
    assert.equal(editorViewportTransform(view, 1000, 600), null);
  }
  assert.equal(editorViewportTransform({ x: 0, y: 0, w: 100, h: 100 }, 0, 600), null);
});
