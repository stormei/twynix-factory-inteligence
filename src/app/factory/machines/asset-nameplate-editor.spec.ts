import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControlName } from '@angular/forms';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetNameplateQr } from './asset-nameplate-qr';
import { AssetNameplateEditor } from './asset-nameplate-editor';
import { QrCodeImage } from '../../shared/qr/qr-code-image';
import type { AssetIdentity } from '../model/factory-model';

@Component({ selector: 'factory-qr-code-image', template: '' })
class QrImageStub {
  readonly value = input.required<string>();
  readonly ready = output<string>();
}
const identity: AssetIdentity = {
  manufacturer: 'Maker & <Company>',
  model: 'Mill',
  serialNumber: 'S-123',
  nameplate: {
    schemaVersion: 1,
    productUri: 'urn:example:product:123',
    productType: 'CNC',
    yearOfConstruction: '2020',
    countryOfOrigin: 'NO',
  },
};
describe('nameplate and QR editor regression', () => {
  const downloads: { href: string; name: string }[] = [];
  const blobs: Blob[] = [];
  beforeEach(() => {
    downloads.length = 0;
    blobs.length = 0;
    const OriginalURL = URL;
    vi.stubGlobal(
      'URL',
      class extends OriginalURL {
        static override createObjectURL(blob: Blob) {
          blobs.push(blob);
          return 'blob:test-nameplate';
        }
        static override revokeObjectURL = vi.fn();
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    TestBed.overrideComponent(AssetNameplateQr, {
      remove: { imports: [QrCodeImage] },
      add: { imports: [QrImageStub] },
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  async function create() {
    const fixture = TestBed.createComponent(AssetNameplateEditor);
    fixture.componentRef.setInput('identity', structuredClone(identity));
    fixture.componentRef.setInput('assetId', 'asset-id');
    fixture.componentRef.setInput('assetName', 'Mill <A>');
    await fixture.whenStable();
    return fixture;
  }
  function field(fixture: Awaited<ReturnType<typeof create>>, key: string): HTMLInputElement {
    return fixture.debugElement
      .queryAll(By.directive(FormControlName))
      .find((node) => node.injector.get(FormControlName).name === key)!.nativeElement;
  }
  async function edit(fixture: Awaited<ReturnType<typeof create>>, key: string, value: string) {
    const input = field(fixture, key);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
  }
  function button(root: HTMLElement, label: string) {
    return Array.from(root.querySelectorAll('button')).find(
      (item) => item.textContent?.trim() === label,
    )!;
  }
  function qr(fixture: Awaited<ReturnType<typeof create>>) {
    return fixture.debugElement.query(By.directive(QrImageStub))?.componentInstance as
      QrImageStub | undefined;
  }
  async function blobText(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
  }
  it('reopens saved fields and retains a draft when unrelated shared identity changes', async () => {
    const fixture = await create();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Maker & <Company>');
    await edit(fixture, 'productType', 'Draft product');
    fixture.componentRef.setInput('identity', {
      ...structuredClone(identity),
      manufacturer: 'Updated maker',
    });
    await fixture.whenStable();
    expect(field(fixture, 'productType').value).toBe('Draft product');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    button(fixture.nativeElement, 'Discard').click();
    await fixture.whenStable();
    expect(field(fixture, 'productType').value).toBe('CNC');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });
  it('validates and trims saved output without declaring the draft saved before readback', async () => {
    const fixture = await create();
    const saved = vi.fn();
    fixture.componentInstance.save.subscribe(saved);
    await edit(fixture, 'yearOfConstruction', '20');
    button(fixture.nativeElement, 'Save nameplate').click();
    await fixture.whenStable();
    expect(saved).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('four digits');
    await edit(fixture, 'yearOfConstruction', '2021');
    await edit(fixture, 'productType', '  Updated type  ');
    button(fixture.nativeElement, 'Save nameplate').click();
    await fixture.whenStable();
    expect(saved).toHaveBeenCalledWith({
      ...identity.nameplate,
      yearOfConstruction: '2021',
      productType: 'Updated type',
    });
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    fixture.componentRef.setInput('identity', { ...identity, nameplate: saved.mock.calls[0]![0] });
    await fixture.whenStable();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });
  it('keeps busy controls disabled and identification navigation as an emitted action', async () => {
    const fixture = await create();
    const details = vi.fn();
    fixture.componentInstance.detailsRequested.subscribe(details);
    button(fixture.nativeElement, 'Edit identification').click();
    expect(details).toHaveBeenCalledOnce();
    await edit(fixture, 'productType', 'Draft');
    fixture.componentRef.setInput('saving', true);
    await fixture.whenStable();
    expect(button(fixture.nativeElement, 'Edit identification').disabled).toBe(true);
    expect(button(fixture.nativeElement, 'Discard').disabled).toBe(true);
    expect(button(fixture.nativeElement, 'Saving…').disabled).toBe(true);
  });
  it('keeps QR origin settings local and rejects credentials, paths, queries and non-HTTP schemes', async () => {
    const fixture = await create();
    const input = fixture.nativeElement.querySelector(
      'aside input[type="url"]',
    ) as HTMLInputElement;
    for (const value of [
      'https://user:pass@example.com',
      'https://example.com/path',
      'https://example.com/?token=x',
      'javascript:alert(1)',
    ]) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
      expect(qr(fixture)).toBeUndefined();
      expect(button(fixture.nativeElement, 'QR PNG').disabled).toBe(true);
    }
    input.value = 'https://monitor.example.com';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(qr(fixture)!.value()).toBe('https://monitor.example.com/machines/asset-id');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });
  it('generates product QR from the current draft and restores it on Discard', async () => {
    const fixture = await create();
    const select = fixture.nativeElement.querySelector('aside select') as HTMLSelectElement;
    select.value = 'product';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(qr(fixture)!.value()).toBe('urn:example:product:123');
    await edit(fixture, 'productUri', 'urn:example:product:456');
    expect(qr(fixture)!.value()).toBe('urn:example:product:456');
    button(fixture.nativeElement, 'Discard').click();
    await fixture.whenStable();
    expect(qr(fixture)!.value()).toBe('urn:example:product:123');
  });
  it('preserves PNG/SVG/AAS filenames and exports escaped label content without saving', async () => {
    const fixture = await create();
    const saved = vi.fn();
    fixture.componentInstance.save.subscribe(saved);
    qr(fixture)!.ready.emit('data:image/png;base64,dGVzdA==');
    await fixture.whenStable();
    button(fixture.nativeElement, 'QR PNG').click();
    expect(downloads.at(-1)!.name).toBe('asset-id-qr.png');
    button(fixture.nativeElement, 'Download label').click();
    expect(downloads.at(-1)!.name).toBe('asset-id-nameplate.svg');
    const svg = await blobText(blobs.at(-1)!);
    expect(svg).toContain('Mill &lt;A&gt;');
    expect(svg).toContain('Maker &amp; &lt;Company&gt;');
    expect(svg).toContain('Sign-in required');
    button(fixture.nativeElement, 'Download AAS draft').click();
    expect(downloads.at(-1)!.name).toBe('asset-id-nameplate-draft.json');
    const draft = JSON.parse(await blobText(blobs.at(-1)!));
    expect(draft.modelType).toBe('Submodel');
    expect(draft.id).toBe('urn:factory:nameplate:asset-id');
    expect(draft.submodelElements).toContainEqual(
      expect.objectContaining({ idShort: 'SerialNumber', value: 'S-123' }),
    );
    expect(saved).not.toHaveBeenCalled();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    await vi.waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2), { timeout: 1600 });
  });
});
