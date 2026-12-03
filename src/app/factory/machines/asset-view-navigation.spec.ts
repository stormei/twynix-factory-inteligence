import { TestBed } from '@angular/core/testing';
import { ApplicationRef, Component, signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetViewNavigation } from './asset-view-navigation';
@Component({
  selector: 'test-asset-navigation-slots',
  imports: [AssetViewNavigation],
  template: `<factory-asset-view-navigation
    ><ng-container dashboard-menu>
      @if (ready()) {
        <span data-testid="saved-view">Saved view</span>
      }</ng-container
    ><ng-container dashboard-edit>
      @if (ready()) {
        <button>Edit view</button>
      }
    </ng-container></factory-asset-view-navigation
  >`,
})
class Slots {
  readonly ready = signal(false);
}
describe('one consistent asset navigation toolbar', () => {
  beforeEach(() => TestBed.configureTestingModule({}));
  it('keeps the main sections distinct and emits intent without changing the current selection itself', () => {
    const f = TestBed.createComponent(AssetViewNavigation);
    f.componentRef.setInput('monitoring', true);
    f.detectChanges();
    const selected = vi.fn();
    f.componentInstance.selected.subscribe(selected);
    const buttons = [...f.nativeElement.querySelectorAll('nav button')] as HTMLButtonElement[];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      'Dashboard',
      'Timeline',
      'Trends',
      'Alarms',
      'Notes',
      'More',
    ]);
    buttons[0].click();
    expect(selected).not.toHaveBeenCalled();
    buttons[2].click();
    expect(selected).toHaveBeenCalledWith('trends');
    expect(f.componentInstance.view()).toBe('dashboard');
  });
  it('makes a secondary active section visible instead of leaving every section unselected', async () => {
    const f = TestBed.createComponent(AssetViewNavigation);
    f.componentRef.setInput('monitoring', true);
    f.componentRef.setInput('view', 'shift');
    f.detectChanges();
    const more = f.nativeElement.querySelector(
      '[aria-label="Shift summary — more asset sections"]',
    ) as HTMLButtonElement;
    expect(more.textContent).toContain('Shift summary');
    expect(more.getAttribute('aria-current')).toBe('page');
    more.click();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(document.querySelector('[role="menu"]')?.textContent).toContain('Downtime reasons');
  });
  it('does not offer machine-only sections for measurement-only assets', () => {
    const f = TestBed.createComponent(AssetViewNavigation);
    f.detectChanges();
    expect(f.nativeElement.textContent).not.toContain('Timeline');
    expect(f.nativeElement.querySelector('[aria-label="More asset sections"]')).toBeNull();
    expect(f.nativeElement.textContent).toContain('Trends');
  });
  it('projects deferred view selection and edit controls into the same toolbar', () => {
    const f = TestBed.createComponent(Slots);
    f.detectChanges();
    expect(f.nativeElement.textContent).not.toContain('Saved view');
    f.componentInstance.ready.set(true);
    f.detectChanges();
    const tools = f.nativeElement.querySelector('.dashboard-tools');
    expect(tools?.textContent).toContain('Saved view');
    expect(tools?.textContent).toContain('Edit view');
  });
});
