import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostBinding,
  HostListener,
  Input,
  Output,
} from '@angular/core';

export type TwynixTreeRowDensity = 'compact' | 'comfortable';

/**
 * Shared visual and accessibility shell for trees across Twynix.
 *
 * Expansion, selection and data loading deliberately remain with the owning
 * feature. This component only standardises row geometry and interaction cues.
 */
@Component({
  selector: 'twx-tree-row',
  standalone: true,
  template: '<ng-content></ng-content>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TwynixTreeRowComponent {
  @Input() depth = 0;
  @Input() density: TwynixTreeRowDensity = 'compact';
  @Input() selected = false;
  @Input() included = false;
  @Input() activePath = false;
  @Input() interactive = false;
  @Input() disabled = false;
  @Input() ariaLabel = '';

  @Output() readonly activated = new EventEmitter<void>();

  @HostBinding('class.twx-tree-row') readonly treeRowClass = true;
  @HostBinding('class.twx-tree-row--comfortable') get comfortableClass(): boolean {
    return this.density === 'comfortable';
  }
  @HostBinding('class.is-selected') get selectedClass(): boolean {
    return this.selected;
  }
  @HostBinding('class.is-included') get includedClass(): boolean {
    return this.included;
  }
  @HostBinding('class.is-active-path') get activePathClass(): boolean {
    return this.activePath;
  }
  @HostBinding('class.is-interactive') get interactiveClass(): boolean {
    return this.interactive && !this.disabled;
  }
  @HostBinding('class.is-disabled') get disabledClass(): boolean {
    return this.disabled;
  }
  @HostBinding('style.--twx-tree-depth') get depthStyle(): string {
    return String(Math.max(0, this.depth));
  }
  @HostBinding('attr.role') get role(): string | null {
    return this.interactive ? 'treeitem' : null;
  }
  @HostBinding('attr.tabindex') get tabIndex(): number | null {
    return this.interactive && !this.disabled ? 0 : null;
  }
  @HostBinding('attr.aria-selected') get ariaSelected(): string | null {
    return this.interactive ? String(this.selected) : null;
  }
  @HostBinding('attr.aria-disabled') get ariaDisabled(): string | null {
    return this.disabled ? 'true' : null;
  }
  @HostBinding('attr.aria-label') get hostAriaLabel(): string | null {
    return this.ariaLabel || null;
  }

  @HostListener('click')
  activateFromClick(): void {
    if (this.interactive && !this.disabled) {
      this.activated.emit();
    }
  }

  @HostListener('keydown', ['$event'])
  activateFromKeyboard(event: KeyboardEvent): void {
    if (!this.interactive || this.disabled || (event.key !== 'Enter' && event.key !== ' ')) {
      return;
    }
    event.preventDefault();
    this.activated.emit();
  }
}
