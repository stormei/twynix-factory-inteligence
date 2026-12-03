import { Component, input } from '@angular/core';

/** Presentation adapter for Studio screen/dashboard/twin toolbars; callers own commands. */
@Component({
  selector: 'twx-editor-toolbar',
  template: `<div
    class="twx-editor-toolbar"
    data-twx-editor-toolbar
    role="toolbar"
    [attr.aria-label]="label()"
    [class.toolbar--spread]="spread()"
  >
    <ng-content />
  </div>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .twx-editor-toolbar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      width: 100%;
      min-height: 44px;
      padding: 4px 10px;
      box-sizing: border-box;
      border-block: 1px solid var(--tx-border-muted);
      background: var(--tx-surface-1);
      color: var(--tx-text-default);
    }
    .toolbar--spread {
      justify-content: space-between;
    }
  `,
})
export class TwynixEditorToolbar {
  readonly label = input('Editor tools');
  readonly spread = input(false);
}
