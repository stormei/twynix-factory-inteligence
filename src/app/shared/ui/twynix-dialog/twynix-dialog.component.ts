import {
  AfterViewInit,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  TemplateRef,
  ViewChild,
  booleanAttribute,
} from '@angular/core';
import {
  MatDialog,
  MatDialogConfig,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';

export type TwynixDialogSize = 'compact' | 'standard' | 'wide' | 'xl' | 'fullscreen';

@Component({
  selector: 'twx-dialog',
  standalone: true,
  imports: [MatDialogModule],
  template: `
    <ng-template #dialogTemplate>
      <ng-content />
    </ng-template>
  `,
})
export class TwynixDialogComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('dialogTemplate', { static: true })
  private dialogTemplate!: TemplateRef<unknown>;

  @Input({ transform: booleanAttribute }) open = false;
  @Input() size: TwynixDialogSize = 'standard';
  @Input({ transform: booleanAttribute }) disableClose = false;
  @Input() ariaLabel = '';
  @Input() ariaLabelledBy = '';

  @Output() readonly openChange = new EventEmitter<boolean>();

  private dialogRef?: MatDialogRef<unknown>;
  private viewReady = false;
  private destroyed = false;
  private syncQueued = false;

  constructor(private readonly dialog: MatDialog) {}

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.queueSync();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['open'] ||
      changes['size'] ||
      changes['disableClose'] ||
      changes['ariaLabel'] ||
      changes['ariaLabelledBy']
    ) {
      this.queueSync();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.dialogRef?.close();
    this.dialogRef = undefined;
  }

  private queueSync(): void {
    if (!this.viewReady || this.destroyed || this.syncQueued) return;

    this.syncQueued = true;
    queueMicrotask(() => {
      this.syncQueued = false;
      if (!this.destroyed) this.syncDialog();
    });
  }

  private syncDialog(): void {
    if (this.open && !this.dialogRef) {
      this.openDialog();
      return;
    }

    if (!this.open && this.dialogRef) {
      this.dialogRef.close();
      return;
    }

    if (this.dialogRef) {
      this.dialogRef.disableClose = this.disableClose;
    }
  }

  private openDialog(): void {
    const config: MatDialogConfig = {
      ...this.dialogDimensions(),
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      closeOnNavigation: true,
      disableClose: this.disableClose,
      hasBackdrop: true,
      panelClass: ['twx-app-dialog', 'twx-modal', `twx-modal--${this.size}`],
      backdropClass: 'twx-app-dialog-backdrop',
      ariaLabel: this.ariaLabel || undefined,
      ariaLabelledBy: this.ariaLabelledBy || undefined,
    };

    this.dialogRef = this.dialog.open(this.dialogTemplate, config);
    this.dialogRef.afterClosed().subscribe(() => {
      this.dialogRef = undefined;
      if (!this.destroyed && this.open) {
        this.open = false;
        this.openChange.emit(false);
      }
    });
  }

  private dialogDimensions(): Pick<MatDialogConfig, 'width' | 'height' | 'maxWidth' | 'maxHeight'> {
    const viewportWidth = 'calc(100vw - 32px)';
    const viewportHeight = 'calc(100vh - 32px)';

    switch (this.size) {
      case 'compact':
        return { width: '440px', maxWidth: viewportWidth, maxHeight: viewportHeight };
      case 'wide':
        return { width: '900px', maxWidth: viewportWidth, maxHeight: viewportHeight };
      case 'xl':
        return { width: '1180px', maxWidth: viewportWidth, maxHeight: viewportHeight };
      case 'fullscreen':
        return {
          width: viewportWidth,
          height: viewportHeight,
          maxWidth: viewportWidth,
          maxHeight: viewportHeight,
        };
      default:
        return { width: '640px', maxWidth: viewportWidth, maxHeight: viewportHeight };
    }
  }
}
