import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthSession } from '../../core/auth/auth-session.js';
import { ApplicationSettingsStore } from '../../core/config/application-settings.js';
import { OperationNotifications } from './operation-snackbar.js';
import {
  ORGANIZATION_FILTER_FIELDS,
  type OrganizationFilter,
} from '../../factory/model/equipment-context.js';
export interface MachineView {
  search: string;
  filter: string;
  organization: OrganizationFilter;
  tileSize?: string;
}
interface SavedView {
  id: string;
  name: string;
  value: MachineView;
}
@Component({
  selector: 'factory-saved-machine-views',
  imports: [MatButtonModule],
  template: `<div class="saved-views" aria-label="Saved views">
    <label
      ><span class="sr-only">Saved view</span
      ><select class="twx-input" [value]="selected()" (change)="apply($any($event.target).value)">
        <option value="" disabled>{{ views().length ? 'Custom view' : 'No saved views' }}</option>
        @for (view of views(); track view.id) {
          <option [value]="view.id" [selected]="view.id === selected()">{{ view.name }}</option>
        }
      </select></label
    >
    @if (adding()) {
      <input
        class="twx-input"
        aria-label="View name"
        placeholder="View name"
        maxlength="64"
        [value]="name()"
        (input)="name.set($any($event.target).value)"
        (keydown.enter)="save()"
      /><button mat-button type="button" (click)="save()" [disabled]="!name().trim()">
        {{ replacing() ? 'Update view' : 'Save view' }}</button
      ><button mat-button type="button" (click)="adding.set(false)">Cancel</button>
    } @else {
      <button mat-button type="button" (click)="adding.set(true); name.set('')">Save view</button>
      @if (selected()) {
        <button mat-button type="button" (click)="remove()" aria-label="Remove saved view">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      }
    }
  </div>`,
  styles: `
    .saved-views {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin: 8px 0 16px;
    }
    :host-context(.overview-toolbar) .saved-views {
      margin: 0;
    }
    select {
      min-width: 160px;
    }
    input {
      max-width: 220px;
    }
  `,
})
export class SavedMachineViews {
  readonly scope = input.required<'overview' | 'machines'>();
  readonly value = input.required<MachineView>();
  readonly changed = output<MachineView>();
  private readonly doc = inject(DOCUMENT);
  private readonly session = inject(AuthSession);
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly notifications = inject(OperationNotifications);
  protected readonly views = signal<SavedView[]>([]);
  protected readonly selected = signal('');
  protected readonly adding = signal(false);
  protected readonly name = signal('');
  protected readonly replacing = computed(() =>
    this.views().some((view) => view.name === this.name().trim()),
  );
  private readonly key = computed(
    () =>
      `factory.saved-views.v1:${JSON.stringify([this.settings.settings().connection, this.session.username(), this.scope()])}`,
  );
  constructor() {
    effect(() => {
      const key = this.key();
      try {
        const raw = JSON.parse(this.doc.defaultView?.localStorage.getItem(key) ?? '[]');
        this.views.set(
          Array.isArray(raw)
            ? raw
                .filter(
                  (v: SavedView) =>
                    typeof v?.id === 'string' &&
                    typeof v?.name === 'string' &&
                    v.name.length <= 64 &&
                    typeof v?.value?.search === 'string' &&
                    typeof v?.value?.filter === 'string' &&
                    typeof v?.value?.organization === 'object' &&
                    v.value.organization !== null,
                )
                .slice(0, 20)
            : [],
        );
      } catch {
        this.views.set([]);
      }
      this.selected.set('');
    });
    effect(() => {
      const selected = this.views().find((view) => view.id === this.selected());
      const current = this.value();
      if (
        selected &&
        (selected.value.search !== current.search ||
          selected.value.filter !== current.filter ||
          selected.value.tileSize !== current.tileSize ||
          ORGANIZATION_FILTER_FIELDS.some(
            (field) =>
              (selected.value.organization[field] || '') !== (current.organization[field] || ''),
          ))
      )
        this.selected.set('');
    });
  }
  protected apply(id: string) {
    const item = this.views().find((v) => v.id === id);
    this.selected.set(id);
    if (item) this.changed.emit(structuredClone(item.value));
  }
  protected save() {
    const name = this.name().trim();
    if (!name || name.length > 64) return;
    const current = this.views();
    const existing = current.find((v) => v.name === name);
    if (!existing && current.length >= 20) {
      this.notifications.warning('Keep up to 20 saved views.');
      return;
    }
    const view = {
      id: existing?.id ?? crypto.randomUUID(),
      name,
      value: structuredClone(this.value()),
    };
    if (this.persist([...current.filter((v) => v.id !== view.id), view])) {
      this.selected.set(view.id);
      this.adding.set(false);
      this.notifications.success('View saved in this browser.');
    }
  }
  protected remove() {
    if (this.persist(this.views().filter((v) => v.id !== this.selected()))) {
      this.selected.set('');
      this.notifications.success('Saved view removed.');
    }
  }
  private persist(views: SavedView[]) {
    try {
      this.doc.defaultView!.localStorage.setItem(this.key(), JSON.stringify(views));
      this.views.set(views);
      return true;
    } catch {
      this.notifications.failure('Could not save views in this browser.');
      return false;
    }
  }
}
