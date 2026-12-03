import { AssetNameplateForm } from './asset-nameplate-form';
import { AssetNameplateQr } from './asset-nameplate-qr';
import { downloadNameplateBlob } from './nameplate-download';
import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import type { AssetIdentity } from '../model/factory-model.js';
import {
  NAMEPLATE_FIELDS,
  parseAssetNameplate,
  nameplateSubmodelDraft,
  type AssetNameplate,
} from '../model/asset-nameplate.js';

@Component({
  selector: 'factory-asset-nameplate-editor',
  imports: [MatButtonModule, AssetNameplateForm, AssetNameplateQr],
  templateUrl: './asset-nameplate-editor.html',
  styleUrl: './asset-nameplate-editor.scss',
})
export class AssetNameplateEditor {
  readonly identity = input.required<AssetIdentity>();
  readonly assetId = input.required<string>();
  readonly assetName = input.required<string>();
  readonly saving = input(false);
  readonly save = output<AssetNameplate>();
  readonly detailsRequested = output<void>();
  protected readonly form = new FormGroup(
    Object.fromEntries(
      NAMEPLATE_FIELDS.map((key) => [key, new FormControl('', { nonNullable: true })]),
    ) as Record<(typeof NAMEPLATE_FIELDS)[number], FormControl<string>>,
  );
  private readonly revision = signal(0);
  private snapshot = '';
  private loadedPlate = '';
  protected readonly error = signal('');
  protected readonly draft = computed(() => {
    this.revision();
    return this.form.getRawValue();
  });
  constructor() {
    this.form.valueChanges.subscribe(() => {
      this.revision.update((v) => v + 1);
      this.error.set('');
    });
    effect(() => {
      const value = this.identity().nameplate;
      const fingerprint = JSON.stringify(value ?? {});
      if (fingerprint === this.loadedPlate) return;
      this.loadedPlate = fingerprint;
      this.form.reset(Object.fromEntries(NAMEPLATE_FIELDS.map((key) => [key, value?.[key] ?? ''])));
      this.snapshot = JSON.stringify(this.form.getRawValue());
      this.revision.update((v) => v + 1);
    });
  }
  hasUnsavedChanges(): boolean {
    this.revision();
    return this.snapshot !== JSON.stringify(this.form.getRawValue());
  }
  protected discard(): void {
    this.form.reset(JSON.parse(this.snapshot));
    this.error.set('');
  }
  protected submit(): void {
    try {
      this.save.emit(parseAssetNameplate({ schemaVersion: 1, ...this.form.getRawValue() }));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Check the nameplate fields.');
    }
  }
  protected exportDraft(): void {
    try {
      const plate = parseAssetNameplate({ schemaVersion: 1, ...this.form.getRawValue() });
      downloadNameplateBlob(
        this.assetId(),
        JSON.stringify(
          nameplateSubmodelDraft(this.assetId(), { ...this.identity(), nameplate: plate }),
          null,
          2,
        ),
        'application/json',
        'nameplate-draft.json',
      );
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Check the fields.');
    }
  }
}
