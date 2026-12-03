import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { fixtures, parse, reportLink, chooseAssetDashboard } from './model.mjs';
import { catalogue, configure } from './work-views.js';
import { assetPage, dashboardBody } from './monitor-views.js';
const state = () => ({
  role: 'engineer',
  data: fixtures(),
  hash: '#/dashboards',
  dashboardSearch: '',
  configurationSearch: '',
  signals: {},
});
const dom = (html) => new JSDOM(html).window.document;
test('catalogue renders all authorized dashboards with source labels and explicit read/edit links', () => {
  const s = state(),
    document = dom(catalogue(s));
  assert.equal(document.querySelectorAll('tbody tr').length, 4);
  const row = [...document.querySelectorAll('tbody tr')].find((r) =>
    r.textContent.includes('Workshop overview'),
  );
  assert.ok(row.textContent.includes('3 assets'));
  assert.equal([...row.querySelectorAll('a')].filter((a) => a.textContent === 'Edit').length, 1);
});
test('configuration search cannot filter dashboard discovery; catalogue searches asset source names too', () => {
  const s = state();
  s.configurationSearch = 'room';
  assert.equal(dom(catalogue(s)).querySelectorAll('tbody tr').length, 4);
  s.dashboardSearch = 'M10';
  assert.equal(dom(catalogue(s)).querySelectorAll('tbody tr').length, 2);
});
test('asset dashboard switching renders the selected layout without a second primary reader route', () => {
  const s = state();
  s.hash = chooseAssetDashboard('#/assets/m10', 'workshop');
  const document = dom(assetPage(s, parse(s.hash)));
  assert.ok(document.querySelector('h1').textContent.includes('Maskinsenter M10'));
  assert.ok(document.querySelector('h2').textContent.includes('Workshop overview'));
  const cards = [...document.querySelectorAll('.reading')];
  assert.equal(cards.length, 3);
  assert.ok(cards.some((c) => c.textContent.includes('FAULT')));
  assert.equal(cards[0].querySelector('header').textContent.match(/Maskinsenter M10/g).length, 1);
});
test('measurement-only dashboard never fabricates a machine state or availability reading', () => {
  const s = state(),
    d = s.data.dashboards.find((d) => d.id === 'room');
  const document = dom(dashboardBody(s, d));
  assert.equal(document.querySelectorAll('.reading').length, 2);
  assert.ok(document.body.textContent.includes('22.4'));
  assert.ok(document.body.textContent.includes('46'));
  assert.ok(!document.body.textContent.includes('RUNNING'));
  assert.ok(!document.body.textContent.includes('Availability'));
});
test('restricted viewer templates contain no dashboard editor or creation controls', () => {
  const s = state();
  s.role = 'viewer';
  const document = dom(catalogue(s));
  assert.equal(document.querySelectorAll('tbody tr').length, 2);
  assert.ok(!document.querySelector('[data-action="new-dashboard"]'));
  assert.ok(![...document.querySelectorAll('a')].some((a) => a.textContent === 'Edit'));
});

import { sampleReport, reportCsv } from './report-data.mjs';
import { reports } from './report-views.js';
test('sample CSV exports exactly the displayed stop rows and scope', () => {
  const s = state(),
    report = sampleReport(s.data.assets[1], 'downtime', '31');
  const document = dom(reports(s, parse(reportLink('m11', 'downtime', '31'))));
  assert.equal(document.querySelectorAll('tbody tr').length, report.rows.length);
  const csv = reportCsv(report);
  assert.equal(csv.split('\r\n').length, report.rows.length + 1);
  assert.ok(csv.includes('"08:42","09:06","24m","Setup"'));
  assert.ok(csv.includes('"Maskinsenter M11","31","Europe/Oslo"'));
});
test('a requested measurement-only asset never silently becomes a reporting machine', () => {
  const s = state(),
    document = dom(reports(s, parse('#/reports?asset=room')));
  assert.ok(document.body.textContent.includes('No availability report'));
  assert.equal(document.querySelector('#report-asset option[selected]').value, '');
  assert.equal(document.querySelectorAll('tbody tr').length, 0);
});
