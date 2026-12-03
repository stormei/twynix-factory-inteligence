import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  EventEmitter,
} from '@angular/core';
import QRCode from 'qrcode';
/** Adapted from TwynIX Studio QrCodeImageComponent; local rendering, no external QR service. */
@Component({
  selector: 'factory-qr-code-image',
  template: `@if (dataUrl) {
      <img [src]="dataUrl" width="160" height="160" alt="Asset QR code" />
    } @else if (value) {
      <span role="status">{{ error || 'Generating QR…' }}</span>
    }`,
  styles: [
    ':host{display:inline-flex;background:white;color:#172537;line-height:0;border-radius:4px}img{display:block;max-width:100%;height:auto}span{line-height:1.5;padding:12px}',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrCodeImage implements OnChanges, OnDestroy {
  @Input({ required: true }) value = '';
  @Output() ready = new EventEmitter<string>();
  dataUrl = '';
  error = '';
  private renderId = 0;
  constructor(private readonly changeDetector: ChangeDetectorRef) {}
  ngOnChanges(): void {
    void this.render();
  }
  ngOnDestroy(): void {
    this.renderId++;
  }
  private async render(): Promise<void> {
    const id = ++this.renderId;
    this.dataUrl = '';
    this.error = '';
    this.ready.emit('');
    if (!this.value) return;
    try {
      const data = await QRCode.toDataURL(this.value, {
        width: 640,
        margin: 4,
        errorCorrectionLevel: 'M',
      });
      if (id !== this.renderId) return;
      this.dataUrl = data;
      this.ready.emit(data);
      this.changeDetector.markForCheck();
    } catch {
      if (id !== this.renderId) return;
      this.error = 'QR could not be generated.';
      this.changeDetector.markForCheck();
    }
  }
}
