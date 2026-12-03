import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
/** Engineering task entry; the shell exposes it only for the existing authorized grants. */
@Component({
  selector: 'factory-configure-navigation',
  imports: [RouterLink],
  template: `<a
    routerLink="/configure"
    [class.active]="active()"
    [attr.aria-current]="active() ? 'page' : null"
    >Configure</a
  >`,
  styles: `
    :host {
      display: block;
    }
    a {
      display: block;
    }
    a {
      color: var(--tx-header-muted);
      font-size: 13px;
      text-decoration: none;
      padding: 10px 12px;
      border-radius: var(--tx-radius-sm);
      &:hover,
      &.active {
        color: var(--tx-header-text);
        background: var(--tx-header-hover);
      }
      &.active {
        box-shadow: inset 0 -2px var(--tx-header-accent);
      }
      &:focus-visible {
        outline: 2px solid var(--tx-header-accent);
        outline-offset: 2px;
      }
    }
    @media (max-width: 540px) {
      a {
        padding-inline: 6px;
        font-size: 12px;
      }
    }
  `,
})
export class ConfigureNavigation {
  readonly active = input(false);
}
