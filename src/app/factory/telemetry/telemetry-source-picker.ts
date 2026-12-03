import { DatePipe } from '@angular/common';
import { A11yModule } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of } from 'rxjs';
import {
  ThingsBoardFactoryApi,
  type TelemetryKeyValue,
  type TelemetrySource,
} from '../../core/api/thingsboard-factory-api.js';

export interface TelemetrySelection {
  source: TelemetrySource;
  key: string | null;
  point?: TelemetryKeyValue | null;
}

@Component({
  selector: 'factory-telemetry-source-picker',
  imports: [A11yModule, DatePipe, NgTemplateOutlet],
  templateUrl: './telemetry-source-picker.html',
  styleUrl: './telemetry-source-picker.scss',
})
export class TelemetrySourcePicker implements OnInit, OnChanges {
  @Input() includeEntityViews=false;
  @Input() disabled = false;
  @Input() mode: 'browser' | 'picker' = 'browser';
  @Input() selectedSourceId = '';
  @Input() selectedTelemetryKey = '';
  @Output() selectionChange = new EventEmitter<TelemetrySelection>();
  @Output() selected = new EventEmitter<TelemetrySelection>();
  @Output() previewError = new EventEmitter<string>();
  @Output() valueLoaded = new EventEmitter<TelemetrySelection>();

  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly destroyRef = inject(DestroyRef);
  private keyLoadSequence = 0;
  private valueLoadSequence = 0;

  protected readonly sources = signal<TelemetrySource[]>([]);
  protected readonly sourceSearch = signal('');
  protected readonly keySearch = signal('');
  protected readonly selectedSource = signal<TelemetrySource | null>(null);
  protected readonly keys = signal<string[]>([]);
  protected readonly selectedKey = signal('');
  protected readonly selectedValue = signal<TelemetryKeyValue | null>(null);
  protected readonly loadingSources = signal(true);
  protected readonly loadingKeys = signal(false);
  protected readonly loadingValue = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly sourceErrors = signal<string[]>([]);
  protected readonly keyError = signal('');
  protected readonly valueError = signal('');

  ngOnInit(): void {
    if (this.mode === 'browser') this.loadSources();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedSourceId'] && this.selectedSourceId && !this.sources().length)
      this.loadSources();
    else if (changes['selectedSourceId'] && this.sources().length) this.restoreInputSelection();
    else if (changes['selectedTelemetryKey'] && this.selectedSource()) this.restoreInputKey();
  }

  openPicker(): void {
    if (this.mode !== 'picker' || this.disabled) return;
    ++this.keyLoadSequence;
    ++this.valueLoadSequence;
    this.loadingKeys.set(false);
    this.loadingValue.set(false);
    this.dialogOpen.set(true);
    this.sourceSearch.set('');
    this.keySearch.set('');
    this.selectedSource.set(null);
    this.selectedKey.set('');
    this.selectedValue.set(null);
    this.keys.set([]);
    if (this.sources().length) this.restoreInputSelection();
    else this.loadSources();
  }

  protected closePicker(): void {
    this.dialogOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    if (this.dialogOpen()) this.closePicker();
  }

  protected confirmSelection(): void {
    const source = this.selectedSource();
    const key = this.selectedKey();
    if (!source || !key || this.loadingKeys() || this.loadingValue()) return;
    this.selected.emit({ source, key, point: this.selectedValue() });
    this.closePicker();
  }

  protected selectionSummary(): string {
    const source = this.selectedSource();
    const key = this.selectedKey();
    return source && key ? `${source.name} · ${source.entityType} › ${key}` : '';
  }

  protected filteredSources(): TelemetrySource[] {
    const term = this.sourceSearch().trim().toLocaleLowerCase();
    return this.sources().filter(
      (source) =>
        !term ||
        `${source.label ?? ''} ${source.name} ${source.entityType}`
          .toLocaleLowerCase()
          .includes(term),
    );
  }

  protected filteredKeys(): string[] {
    const term = this.keySearch().trim().toLocaleLowerCase();
    return this.keys().filter((key) => !term || key.toLocaleLowerCase().includes(term));
  }

  protected loadSources(): void {
    this.loadingSources.set(true);
    this.sourceErrors.set([]);
    const errors: string[] = [];
    forkJoin({
      views: this.includeEntityViews?this.api.listTelemetryEntityViews(0,100).pipe(catchError((error:unknown)=>{errors.push(`Entity views: ${this.errorLabel(error)}`);return of([]);})):of([]),
      assets: this.api.listTelemetryAssets(0, 100).pipe(
        catchError((error: unknown) => {
          errors.push(`Assets: ${this.errorLabel(error)}`);
          return of([]);
        }),
      ),
      devices: this.api.listTelemetryDevices(0, 100).pipe(
        catchError((error: unknown) => {
          errors.push(`Devices: ${this.errorLabel(error)}`);
          return of([]);
        }),
      ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ assets, devices, views }) => {
        this.sources.set(
          [...assets, ...devices, ...views].sort((left, right) =>
            left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }),
          ),
        );
        this.sourceErrors.set(errors);
        if (errors.length) this.previewError.emit(errors.join(' '));
        this.loadingSources.set(false);
        this.restoreInputSelection();
      });
  }

  protected selectSource(source: TelemetrySource): void {
    this.selectedSource.set(source);
    this.selectedKey.set('');
    this.selectedValue.set(null);
    this.keySearch.set('');
    this.keyError.set('');
    this.valueError.set('');
    if (this.mode === 'browser') this.selectionChange.emit({ source, key: null });
    this.loadKeys(source, '');
  }

  protected retryKeys(): void {
    const source = this.selectedSource();
    if (source && !this.loadingKeys()) this.loadKeys(source, this.selectedKey());
  }

  protected selectKey(key: string): void {
    if (this.loadingKeys() || !this.keys().includes(key)) return;
    this.selectedValue.set(null);
    this.selectedKey.set(key);
    const source = this.selectedSource();
    if (!source) return;
    if (this.mode === 'browser') this.selectionChange.emit({ source, key, point: null });
    this.loadSelectedValue();
  }

  protected loadSelectedValue(): void {
    const source = this.selectedSource();
    const key = this.selectedKey();
    if (!source || !key) return;
    const sequence = ++this.valueLoadSequence;
    this.loadingValue.set(true);
    this.valueError.set('');
    this.previewError.emit('');
    this.api
      .latestTelemetryKey(source, key)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (point) => {
          if (sequence !== this.valueLoadSequence) return;
          this.selectedValue.set(point);
          this.loadingValue.set(false);
          this.valueLoaded.emit({ source, key, point });
          if (this.mode === 'browser') this.selectionChange.emit({ source, key, point });
        },
        error: (error: unknown) => {
          if (sequence !== this.valueLoadSequence) return;
          this.selectedValue.set(null);
          this.valueError.set(`Could not load the latest value (${this.errorLabel(error)}).`);
          this.loadingValue.set(false);
          this.valueLoaded.emit({ source, key, point: null });
          this.previewError.emit(this.valueError());
        },
      });
  }

  protected clearSearchOnEscape(event: Event, pane: 'source' | 'key'): void {
    const search = pane === 'source' ? this.sourceSearch : this.keySearch;
    if (!search()) return;
    event.preventDefault();
    event.stopPropagation();
    search.set('');
  }

  protected updateSourceSearch(event: Event): void {
    this.sourceSearch.set((event.target as HTMLInputElement).value);
  }

  protected updateKeySearch(event: Event): void {
    this.keySearch.set((event.target as HTMLInputElement).value);
  }

  private restoreInputSelection(): void {
    if (!this.selectedSourceId) return;
    const source = this.sources().find((item) => item.id === this.selectedSourceId);
    if (!source) {
      if (!this.loadingSources())
        this.previewError.emit('Signal source is unavailable. Choose another source.');
      return;
    }
    if (this.selectedSource()?.id === source.id) {
      this.restoreInputKey();
      return;
    }
    this.selectedSource.set(source);
    this.loadKeys(source, this.selectedTelemetryKey);
  }

  private restoreInputKey(): void {
    const key = this.selectedTelemetryKey;
    if (key && this.selectedKey() !== key) {
      this.selectedKey.set(key);
      this.loadSelectedValue();
    }
  }

  private loadKeys(source: TelemetrySource, keyToRestore: string): void {
    ++this.valueLoadSequence;
    this.loadingValue.set(false);
    this.selectedValue.set(null);
    this.valueError.set('');
    this.keys.set([]);
    this.selectedKey.set('');
    this.loadingKeys.set(true);
    this.keyError.set('');
    const sequence = ++this.keyLoadSequence;
    this.api
      .listTelemetryKeys(source)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (keys) => {
          if (sequence !== this.keyLoadSequence) return;
          this.keys.set(keys);
          this.loadingKeys.set(false);
          const key =
            keyToRestore || (source.id === this.selectedSourceId ? this.selectedTelemetryKey : '');
          if (key) {
            this.selectedKey.set(key);
            this.loadSelectedValue();
          }
        },
        error: (error: unknown) => {
          if (sequence !== this.keyLoadSequence) return;
          this.keys.set([]);
          this.keyError.set(`Could not load keys (${this.errorLabel(error)}).`);
          this.previewError.emit(this.keyError());
          this.loadingKeys.set(false);
        },
      });
  }

  private errorLabel(error: unknown): string {
    return error instanceof HttpErrorResponse && error.status
      ? `HTTP ${error.status}`
      : 'service unavailable';
  }
}
