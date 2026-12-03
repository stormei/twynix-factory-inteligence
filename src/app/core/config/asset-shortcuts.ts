import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthSession } from '../auth/auth-session';
import { ApplicationSettingsStore } from './application-settings';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { parseAssetShortcuts, type AssetShortcuts } from '../../factory/model/asset-shortcuts';

@Injectable({ providedIn: 'root' })
export class AssetShortcutStore {
  private readonly document = inject(DOCUMENT);
  private readonly auth = inject(AuthSession);
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly notifications = inject(OperationNotifications);
  private readonly key = computed(
    () =>
      'factory.asset-shortcuts.v1:' +
      JSON.stringify([this.settings.settings().connection, this.auth.username()]),
  );
  private readonly state = signal<AssetShortcuts>({ pinned: [], recent: [] });
  readonly shortcuts = this.state.asReadonly();
  constructor() {
    effect(() => {
      const key = this.key();
      if (!this.auth.isAuthenticated()) {
        this.state.set({ pinned: [], recent: [] });
        return;
      }
      try {
        this.state.set(
          parseAssetShortcuts(
            JSON.parse(this.document.defaultView?.localStorage.getItem(key) ?? 'null'),
          ),
        );
      } catch {
        this.state.set({ pinned: [], recent: [] });
      }
    });
  }
  isPinned(id: string) {
    return this.state().pinned.includes(id);
  }
  togglePin(id: string) {
    const state = this.state();
    if (!state.pinned.includes(id) && state.pinned.length >= 20) {
      this.notifications.warning('Keep up to 20 pinned assets.');
      return;
    }
    const next = {
      ...state,
      pinned: state.pinned.includes(id)
        ? state.pinned.filter((value) => value !== id)
        : [...state.pinned, id],
    };
    this.persist(next, true);
  }
  visited(id: string) {
    const state = this.state();
    this.persist(
      { ...state, recent: [id, ...state.recent.filter((value) => value !== id)].slice(0, 10) },
      false,
    );
  }
  private persist(value: AssetShortcuts, notify: boolean) {
    if (!this.auth.isAuthenticated()) return;
    const normalized = parseAssetShortcuts(value);
    try {
      this.document.defaultView!.localStorage.setItem(this.key(), JSON.stringify(normalized));
      this.state.set(normalized);
    } catch {
      if (notify) this.notifications.failure('Asset shortcut could not be saved in this browser.');
    }
  }
}
