import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { prepareRasterImage } from '../../shared/images/prepare-raster-image';
import { parseAssetImage } from '../model/asset-image';
import type { FactoryAsset, FactoryPresentation } from '../model/factory-model';

@Component({
  selector: 'factory-asset-image-editor',
  imports: [MatButtonModule],
  template: `
    <section aria-labelledby="asset-image-title">
      <h3 id="asset-image-title">Asset image</h3>
      <div class="image-editor">
        @if (draft()) {
          <img [src]="draft()" alt="Asset image preview" />
        } @else {
          <div class="placeholder" aria-hidden="true"><i class="fa-regular fa-image"></i></div>
        }
        <div class="controls">
          <div class="actions">
            <button
              mat-stroked-button
              type="button"
              [disabled]="disabled() || busy()"
              (click)="file.click()"
            >
              {{ busy() ? 'Please wait…' : draft() ? 'Replace image' : 'Upload image' }}
            </button>
            @if (draft()) {
              <button mat-button type="button" [disabled]="disabled() || busy()" (click)="remove()">
                Remove
              </button>
            }
          </div>
          <small>PNG, JPEG or WebP · up to 10 MB</small>
          @if (error()) {
            <p role="alert">{{ error() }}</p>
          }
          @if (hasUnsavedChanges()) {
            <div class="actions">
              <button
                mat-flat-button
                type="button"
                [disabled]="disabled() || busy()"
                (click)="save()"
              >
                Save image
              </button>
              <button mat-button type="button" [disabled]="disabled() || busy()" (click)="reset()">
                Discard changes
              </button>
            </div>
          }
        </div>
      </div>
      <input
        #file
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp"
        (change)="upload($event)"
      />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      section {
        border-top: 1px solid var(--tx-border-default);
        padding: 20px 0;
      }
      h3 {
        margin: 0 0 12px;
        font-size: 14px;
        font-weight: 600;
      }
      .image-editor {
        display: flex;
        gap: 20px;
        align-items: center;
        flex-wrap: wrap;
      }
      img,
      .placeholder {
        width: 160px;
        height: 112px;
        object-fit: contain;
        background: var(--tx-surface-2);
        border: 1px solid var(--tx-border-default);
      }
      .placeholder {
        display: grid;
        place-items: center;
        color: var(--tx-text-secondary);
        font-size: 28px;
      }
      .controls {
        display: grid;
        gap: 10px;
        min-width: 0;
      }
      .actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      small {
        color: var(--tx-text-secondary);
      }
      p {
        margin: 0;
        color: var(--tx-danger, #b42318);
        max-width: 52ch;
      }
    `,
  ],
})
export class AssetImageEditor {
  readonly assetId = input.required<string>();
  readonly presentation = input.required<FactoryPresentation>();
  readonly disabled = input(false);
  readonly saved = output<FactoryAsset>();
  readonly saving = output<boolean>();
  readonly draft = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  private readonly savedImage = computed(() => this.presentation().image ?? '');
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly notifications = inject(OperationNotifications);
  constructor() {
    effect(() => {
      this.draft.set(this.savedImage());
    });
  }
  hasUnsavedChanges(): boolean {
    return this.draft() !== this.savedImage();
  }
  reset(): void {
    this.draft.set(this.savedImage());
    this.error.set('');
  }
  remove(): void {
    this.draft.set('');
    this.error.set('');
  }
  async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.busy() || this.disabled()) return;
    this.busy.set(true);
    this.saving.emit(true);
    this.error.set('');
    try {
      const image = await prepareRasterImage(file);
      this.draft.set(parseAssetImage(image.src));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not load image.');
    } finally {
      this.busy.set(false);
      this.saving.emit(false);
    }
  }
  async save(): Promise<void> {
    if (!this.hasUnsavedChanges() || this.busy() || this.disabled()) return;
    this.busy.set(true);
    this.saving.emit(true);
    this.error.set('');
    try {
      const expected = this.presentation();
      const { image: _image, ...rest } = expected;
      const presentation: FactoryPresentation = this.draft()
        ? { ...rest, image: parseAssetImage(this.draft()) }
        : rest;
      const saved = await firstValueFrom(
        this.api.saveMachinePresentation(this.assetId(), presentation, expected),
      );
      this.saved.emit(saved);
      this.notifications.success(this.draft() ? 'Asset image saved.' : 'Asset image removed.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save asset image.';
      this.error.set(message);
      this.notifications.failure(message);
    } finally {
      this.busy.set(false);
      this.saving.emit(false);
    }
  }
}
