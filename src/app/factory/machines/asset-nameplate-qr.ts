import { Component, computed, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { QrCodeImage } from '../../shared/qr/qr-code-image';
import { validProductUri } from '../model/asset-nameplate';
import type { AssetIdentity } from '../model/factory-model';
import { downloadNameplateFile, downloadNameplateBlob } from './nameplate-download';

/** Local label preview/download settings; never saves or changes the asset. */
@Component({
  selector: 'factory-asset-nameplate-qr',
  imports: [FormsModule, MatButtonModule, MatInputModule, QrCodeImage],
  templateUrl: './asset-nameplate-qr.html',
  styleUrl: './asset-nameplate-qr.scss',
})
export class AssetNameplateQr {
  readonly identity = input.required<AssetIdentity>();
  readonly assetId = input.required<string>();
  readonly assetName = input.required<string>();
  readonly productUri = input('');
  readonly yearOfConstruction = input('');
  protected readonly qrMode = signal<'dashboard' | 'product'>('dashboard');
  protected readonly dashboardOrigin = signal(window.location.origin);
  protected readonly qrImage = signal('');
  protected readonly qrPayload = computed(() => {
    if (this.qrMode() === 'product')
      return validProductUri(this.productUri().trim()) ? this.productUri().trim() : '';
    try {
      const url = new URL(this.dashboardOrigin().trim());
      if (
        !['https:', 'http:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.pathname !== '/'
      )
        return '';
      return this.assetId() ? `${url.origin}/machines/${encodeURIComponent(this.assetId())}` : '';
    } catch {
      return '';
    }
  });
  protected readonly localOrigin = computed(() =>
    /localhost|127\.0\.0\.1/.test(this.dashboardOrigin()),
  );
  protected downloadQr(): void {
    if (this.qrImage()) downloadNameplateFile(this.assetId(), this.qrImage(), 'qr.png');
  }
  protected downloadLabel(): void {
    if (!this.qrImage()) return;
    const escape = (s: string) =>
      s.replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!,
      );
    const identity = this.identity();
    const rows = [
      ['Manufacturer', identity.manufacturer],
      ['Product', identity.model],
      ['Serial', identity.serialNumber],
      ['Year', this.yearOfConstruction()],
    ];
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="300" viewBox="0 0 800 300">',
      '<rect width="800" height="300" fill="white"/>',
      '<rect x="1" y="1" width="798" height="298" fill="none" stroke="#172537"/>',
      `<text x="24" y="42" font-family="Arial,sans-serif" font-size="24" font-weight="bold">${escape(this.assetName().slice(0, 45))}</text>`,
      ...rows.map(
        ([label, value], i) =>
          `<text x="24" y="${84 + i * 36}" font-family="Arial,sans-serif" font-size="16" fill="#172537">${label}: ${escape((value ?? '—').slice(0, 48))}</text>`,
      ),
      `<image x="530" y="12" width="270" height="270" href="${this.qrImage()}"/>`,
      `<text x="24" y="276" font-family="Arial,sans-serif" font-size="12">${this.qrMode() === 'dashboard' ? 'Scan to open asset · Sign-in required' : 'Scan product identity'}</text>`,
      '</svg>',
    ].join('');
    downloadNameplateBlob(this.assetId(), svg, 'image/svg+xml', 'nameplate.svg');
  }
}
