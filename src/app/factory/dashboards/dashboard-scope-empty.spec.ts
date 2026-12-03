import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardScopeEmpty } from './dashboard-scope-empty';
describe('shared empty dashboard recovery', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));
  it('shows a single scope explanation and no engineering action to a read-only caller', () => {
    const f = TestBed.createComponent(DashboardScopeEmpty);
    f.componentRef.setInput('location', 'Shop floor');
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Shop floor');
    expect(f.nativeElement.querySelector('a,button')).toBeNull();
    expect(f.nativeElement.textContent).toContain('Ask an engineer');
  });
  it('emits explicit scope editing intent rather than writing or changing location', () => {
    const f = TestBed.createComponent(DashboardScopeEmpty);
    f.componentRef.setInput('editable', true);
    f.detectChanges();
    const edit = vi.fn();
    f.componentInstance.editRequested.subscribe(edit);
    f.nativeElement.querySelector('button').click();
    expect(edit).toHaveBeenCalledOnce();
    expect(f.nativeElement.querySelector('a')).toBeNull();
  });
  it('uses the existing editor/return link and separately permitted location administration', () => {
    const f = TestBed.createComponent(DashboardScopeEmpty);
    f.componentRef.setInput('editHref', ['/dashboards', 'site', 'saved']);
    f.componentRef.setInput('editQuery', { edit: '1', returnTo: '/machines/a' });
    f.componentRef.setInput('manageLocations', true);
    f.detectChanges();
    const links = [...f.nativeElement.querySelectorAll('a')] as HTMLAnchorElement[];
    expect(links[0].getAttribute('href')).toContain(
      '/dashboards/site/saved?edit=1&returnTo=%2Fmachines%2Fa',
    );
    expect(links[1].getAttribute('href')).toBe('/organization');
  });
});
