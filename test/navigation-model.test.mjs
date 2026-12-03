import assert from 'node:assert/strict';
import test from 'node:test';
import {
  primaryDestinations,
  configurationDestination,
  destinationActive,
  assetAlarmContext,
  workspaceReturnUrl,
} from '../dist/app/core/layout/navigation-model.js';

test('direct destinations keep engineering and viewer access experiences distinct', () => {
  assert.deepEqual(
    primaryDestinations(false).map((d) => d.label),
    ['Monitor', 'Dashboards', 'Reports'],
  );
  assert.deepEqual(
    primaryDestinations(true).map((d) => d.path),
    ['/my-assets', '/dashboards', '/reports'],
  );
  assert.equal(
    primaryDestinations(true).some((d) => d.path === '/machines' || d.path === '/configuration'),
    false,
  );
});
test('each task route selects exactly one destination including dashboard editors and legacy links', () => {
  const cases = {
    '/overview': '/overview',
    '/machines': '/overview',
    '/machines/new': '/configure',
    '/machines/m10': '/overview',
    '/machines/m10?view=alarms': '/overview',
    '/machines/m10/edit?tab=calendar': '/configure',
    '/organization': '/configure',
    '/dashboards': '/dashboards',
    '/dashboards/site/custom': '/dashboards',
    '/dashboards/assets/m10/custom/edit': '/dashboards',
    '/machines/m10/dashboard/custom': '/overview',
    '/machines/m10/dashboard/__automatic': '/overview',
    '/machines/m10/dashboards/custom/edit': '/dashboards',
    '/reports?machine=m10&days=7': '/reports',
    '/insights?machine=m10&days=7': '/reports',
    '/analytics': '/reports',
  };
  for (const [url, expected] of Object.entries(cases)) {
    const active = [...primaryDestinations(false), configurationDestination(true)].filter((d) =>
      destinationActive(d.path, url),
    );
    assert.deepEqual(
      active.map((d) => d.path),
      [expected],
      url,
    );
  }
  assert.equal(destinationActive('/overview', '/dashboards-other'), false);
  assert.equal(destinationActive('/my-assets', '/machines/m10'), true);
  assert.equal(destinationActive('/my-assets', '/machines/m10/dashboard/custom'), true);
});
test('alarm shortcut carries current equipment without retargeting global views', () => {
  assert.deepEqual(assetAlarmContext('/machines/m12?view=timeline'), { asset: 'm12' });
  for (const url of ['/overview', '/machines', '/machines/new', '/dashboards/site/custom'])
    assert.deepEqual(assetAlarmContext(url), {});
});
test('edit return retains exact local view, report period, and Setup context', () => {
  for (const url of [
    '/machines/m10/dashboard/custom?display=1',
    '/machines/m10?view=alarms&alarmAsset=m10',
    '/reports?machine=m10&days=31&view=shift',
    '/setup?section=views',
    '/machines',
    '/dashboards/site/view',
    '/overview#main-content',
  ])
    assert.equal(workspaceReturnUrl(url, '/setup'), url);
});
test('return targets reject external redirects, editor loops and malformed addresses', () => {
  for (const value of [
    'https://example.com',
    '//example.com',
    '/\\example.com',
    '/machines/m10/edit',
    '/configuration',
    '/dashboards/assets/m10/custom/edit',
    '/machines/%2f%2fevil',
    '/setup\n',
    '/unknown',
    null,
    42,
  ])
    assert.equal(workspaceReturnUrl(value, '/setup'), '/setup', String(value));
});

test('dashboard management lists are safe edit origins while editor loops remain blocked', () => {
  for (const path of [
    '/dashboards/assets/m10',
    '/dashboards/assets/m10?action=create',
    '/dashboards/assets/m10/other',
  ])
    assert.equal(workspaceReturnUrl(path, '/setup'), path);
  for (const path of ['/dashboards/assets/m10/custom/edit', '/machines/m10/edit'])
    assert.equal(workspaceReturnUrl(path, '/setup'), '/setup');
});
