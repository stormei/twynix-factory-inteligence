import { effect, signal } from '@angular/core';
import type { OperationNotifications } from '../../shared/ui/operation-snackbar';

/** Browser-local catalogue preferences only; never dashboard data or an access grant. */
export class DashboardLibraryFavorites {
  readonly values = signal<string[]>([]);
  constructor(
    private readonly document: Document,
    private readonly key: () => string,
    private readonly notices: Pick<OperationNotifications, 'warning' | 'failure'>,
  ) {
    effect(() => {
      const key = this.key();
      try {
        const value = JSON.parse(this.document.defaultView?.localStorage.getItem(key) ?? '[]');
        this.values.set(
          Array.isArray(value)
            ? value.filter((v): v is string => typeof v === 'string' && v.length < 300).slice(0, 50)
            : [],
        );
      } catch {
        this.values.set([]);
      }
    });
  }
  toggle(key: string) {
    const current = this.values();
    if (!current.includes(key) && current.length >= 50) {
      this.notices.warning('Keep up to 50 favorite dashboards.');
      return;
    }
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    try {
      this.document.defaultView?.localStorage.setItem(this.key(), JSON.stringify(next));
      this.values.set(next);
    } catch {
      this.notices.failure('Favorite could not be saved in this browser.');
    }
  }
}
