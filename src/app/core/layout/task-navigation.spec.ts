import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskNavigation } from './task-navigation';
import { AuthSession } from '../auth/auth-session';
import { ApplicationSettingsStore } from '../config/application-settings';
import { WorkspaceContext } from '../config/workspace-context';
describe('task selection memory is viewing metadata only', () => {
  const account = signal('manager'),
    connection = signal('one'),
    values = new Map<string, unknown>();
  const key = () => `${account()}:${connection()}`;
  const write = vi.fn((_scope: string, value: unknown) => values.set(key(), value));
  let events: Subject<NavigationEnd>;
  beforeEach(() => {
    events = new Subject();
    account.set('manager');
    connection.set('one');
    values.clear();
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { url: '/', events } },
        { provide: AuthSession, useValue: { username: account } },
        {
          provide: ApplicationSettingsStore,
          useValue: { settings: () => ({ connection: connection() }) },
        },
        { provide: WorkspaceContext, useValue: { read: () => values.get(key()), write } },
      ],
    });
  });
  it('keeps the exact report URL when moving between tasks without retaining results or operational values', () => {
    const state = TestBed.inject(TaskNavigation),
      url = '/reports?machine=m11&days=31&view=downtime&day=all&reason=setup';
    state.record(url);
    expect(state.reportsHref()).toBe(url);
    state.record('/overview');
    expect(state.reportsHref()).toBe(url);
    expect(write).toHaveBeenCalledWith('task-navigation', { reports: url });
  });
  it('restores Insights routes, while rejecting external, editor and malformed destinations', () => {
    const state = TestBed.inject(TaskNavigation);
    for (const url of [
      'https://evil.invalid/reports',
      '//evil.invalid',
      '/reports\\evil',
      '/reports\n',
      '/machines/m10/edit',
      '/dashboards/assets/a/b/edit',
    ])
      state.record(url);
    expect(state.reportsHref()).toBe('/reports');
    expect(write).not.toHaveBeenCalled();
    state.record('/insights?machine=m11&days=7');
    expect(state.reportsHref()).toContain('/insights?');
  });
  it('does not carry selections into another account or connection', () => {
    const state = TestBed.inject(TaskNavigation);
    state.record('/reports?machine=m11');
    account.set('operator');
    expect(state.reportsHref()).toBe('/reports');
    account.set('manager');
    expect(state.reportsHref()).toBe('/reports?machine=m11');
    connection.set('two');
    expect(state.reportsHref()).toBe('/reports');
  });
  it('records only completed route navigation and ignores invalid stored preferences', () => {
    values.set(key(), { reports: 'https://evil.invalid' });
    const state = TestBed.inject(TaskNavigation);
    expect(state.reportsHref()).toBe('/reports');
    events.next(new NavigationEnd(1, '/reports?days=31', '/reports?days=31'));
    expect(state.reportsHref()).toBe('/reports?days=31');
  });
});
