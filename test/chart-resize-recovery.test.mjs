import test from 'node:test';
import assert from 'node:assert/strict';
import { observeChartSize } from '../dist/app/shared/ui/observe-chart-size.js';

test('Chart resize coalesces visible changes, ignores unchanged/hidden boxes and cancels teardown', (t) => {
  const originals = { ResizeObserver: globalThis.ResizeObserver, requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
  t.after(() => Object.assign(globalThis, originals));
  let observer;
  const frames = new Map();
  let next = 0;
  globalThis.ResizeObserver = class {
    constructor(callback) { this.callback = callback; observer = this; }
    observe(element) { this.element = element; }
    disconnect() { this.disconnected = true; }
  };
  globalThis.requestAnimationFrame = (callback) => { frames.set(++next, callback); return next; };
  globalThis.cancelAnimationFrame = (id) => frames.delete(id);
  const emit = (width, height) => observer.callback([{ contentRect: { width, height } }]);
  const flush = () => { const pending = [...frames.values()]; frames.clear(); pending.forEach((cb) => cb()); };
  let resized = 0;
  const element = {};
  const stop = observeChartSize(element, () => resized++);
  assert.equal(observer.element, element);
  emit(0, 100); emit(100, 0); emit(NaN, 100);
  assert.equal(frames.size, 0);
  emit(100, 100); emit(110, 100); emit(120, 120);
  assert.equal(frames.size, 1);
  assert.equal(resized, 0);
  flush();
  assert.equal(resized, 1);
  emit(120, 120);
  assert.equal(frames.size, 0);
  emit(130, 120);
  stop();
  assert.equal(observer.disconnected, true);
  assert.equal(frames.size, 0);
  emit(140, 140); flush();
  assert.equal(resized, 1);
});
