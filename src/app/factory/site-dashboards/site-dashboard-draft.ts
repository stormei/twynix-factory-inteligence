import { computed, signal, type Signal } from '@angular/core';
import type { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import type { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { RemoveWidgetDialog } from '../machines/remove-widget-dialog';
import { layoutsOverlap } from '../model/dashboard-layout';
import {
  siteSummary,
  type SiteDashboard,
  type SiteWidget,
  type SiteWidgetType,
} from '../model/site-dashboards';
import { siteWidgetLabel } from './site-dashboard-widget-label';

/** One page-local presentation draft. The page retains native access, saved baseline and persistence. */
export class SiteDashboardDraft {
  readonly value = signal<SiteDashboard | null>(null);
  readonly isDefault = signal(false);
  readonly selectedId = signal<string | null>(null);
  readonly settings = computed(
    () => this.value()?.widgets.find((w) => w.id === this.selectedId()) ?? null,
  );
  constructor(
    private readonly saving: Signal<boolean>,
    private readonly dialog: MatDialog,
    private readonly notices: OperationNotifications,
  ) {}
  add(type: SiteWidgetType, position?: { x: number; y: number; cols: number; rows: number }) {
    const d = this.value();
    if (!d || this.saving()) return;
    if (d.widgets.length >= 50) {
      this.notices.warning('A dashboard can have up to 50 widgets.');
      return;
    }
    const layout = position
      ? { ...position, cols: Math.max(4, position.cols), rows: Math.max(4, position.rows) }
      : { x: 0, y: 0, cols: type === 'statusGrid' ? 24 : siteSummary(type) ? 12 : 8, rows: 7 };
    if (layout.x + layout.cols > 24) layout.x = 0;
    while (d.widgets.some((w) => layoutsOverlap(w.layout, layout))) {
      layout.y++;
      if (layout.y + layout.rows > 2000) return;
    }
    const w: SiteWidget = {
      id: 'widget-' + crypto.randomUUID(),
      type,
      title: siteWidgetLabel(type),
      layout,
      appearance: 'standard',
    };
    this.value.set({ ...d, widgets: [...d.widgets, w] });
    this.selectedId.set(siteSummary(type) ? null : w.id);
  }
  patch(patch: Partial<SiteWidget>) {
    if (this.saving()) return;
    this.value.update((d) =>
      d
        ? {
            ...d,
            widgets: d.widgets.map((w) => (w.id === this.selectedId() ? { ...w, ...patch } : w)),
          }
        : d,
    );
  }
  setBound(key: 'min' | 'max', value: string) {
    if (value === '') this.patch({ [key]: undefined });
    else if (Number.isFinite(+value)) this.patch({ [key]: +value });
  }
  async removeWidget(w: SiteWidget) {
    if (this.saving()) return;
    const ok = await firstValueFrom(
      this.dialog
        .open(RemoveWidgetDialog, { data: { title: w.title }, width: '420px' })
        .afterClosed(),
    );
    if (ok) {
      this.value.update((d) => (d ? { ...d, widgets: d.widgets.filter((x) => x.id !== w.id) } : d));
      this.selectedId.set(null);
    }
  }
  move(event: KeyboardEvent, w: SiteWidget) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) || this.saving())
      return;
    event.preventDefault();
    const l = { ...w.layout };
    if (event.key === 'ArrowLeft') l.x--;
    if (event.key === 'ArrowRight') l.x++;
    if (event.key === 'ArrowUp') l.y--;
    if (event.key === 'ArrowDown') l.y++;
    if (
      l.x < 0 ||
      l.y < 0 ||
      l.x + l.cols > 24 ||
      l.y + l.rows > 2000 ||
      this.value()?.widgets.some((other) => other.id !== w.id && layoutsOverlap(other.layout, l))
    )
      return;
    this.value.update((d) =>
      d
        ? {
            ...d,
            widgets: d.widgets.map((item) => (item.id === w.id ? { ...item, layout: l } : item)),
          }
        : d,
    );
  }
  gridChanged(): void {
    this.value.update((d) => (d ? { ...d, widgets: [...d.widgets] } : d));
  }
}
