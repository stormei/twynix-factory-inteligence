import { WorkspaceContext } from '../../core/config/workspace-context';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  type TemplateRef,
} from '@angular/core';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatMenuModule } from '@angular/material/menu';
import { ComparisonChart } from './comparison-chart';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom, Subject, takeUntil, timeout } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { ReportPdf } from './report-pdf';
import { ReportTemplateStore } from '../../core/config/report-template-store';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { MatDialog } from '@angular/material/dialog';
import { ReportExportDialog } from './report-export-dialog';
import { ReportAssetPicker, type ReportAssetPickerData } from './report-asset-picker';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import {
  comparisonCsv,
  authorizedComparisonSelection,
  comparisonRange,
  comparisonRow,
  sortComparison,
  type AssetComparisonRow,
  type ComparisonSort,
  type ComparisonMetric,
} from '../model/asset-comparison';

@Component({
  selector: 'factory-asset-comparison',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    DecimalPipe,
    MatButtonModule,
    MatMenuModule,
    ComparisonChart,
  ],
  templateUrl: './asset-comparison.html',
  styleUrl: './asset-comparison.scss',
})
export class AssetComparison {
  readonly typeControl = input<TemplateRef<unknown>>();
  readonly assets = input.required<MachineOverviewValue[]>();
  readonly inspect = output<AssetComparisonRow>();
  readonly initialDay = input('');
  readonly daySelected = output<string>();
  readonly initialIds = input<string[] | null>(null);
  readonly selectionChange = output<string[]>();
  readonly initialSort = input<ComparisonSort>('name');
  readonly sortChange = output<ComparisonSort>();
  private readonly context = inject(WorkspaceContext);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly pdf = inject(ReportPdf);
  private readonly templates = inject(ReportTemplateStore);
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly notifications = inject(OperationNotifications);
  private readonly dialog = inject(MatDialog);
  readonly exporting = signal(false);
  private readonly cancelled = new Subject<void>();
  private generation = 0;
  private destroyed = false;
  readonly rows = signal<AssetComparisonRow[]>([]);
  readonly loading = signal(false);
  readonly completed = signal(0);
  readonly error = signal('');
  readonly display = signal<'chart' | 'table'>('chart');
  readonly metric = signal<ComparisonMetric>('availability');
  readonly selectedIds = signal<string[]>([]);
  readonly sort = signal<ComparisonSort>('name');
  readonly ordered = computed(() => sortComparison(this.rows(), this.sort()));
  readonly selectedAssets = computed(() =>
    this.assets().filter((asset) => this.selectedIds().includes(asset.id)),
  );
  readonly maxDay = this.localDate(-1);
  readonly minDay = this.localDate(-31);
  day = this.maxDay;
  constructor() {
    const preference = this.context.read('comparison-presentation') as {
      display?: unknown;
      metric?: unknown;
    } | null;
    this.display.set(preference?.display === 'table' ? 'table' : 'chart');
    this.metric.set(preference?.metric === 'scheduledTime' ? 'scheduledTime' : 'availability');
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.generation++;
      this.cancelled.next();
      this.cancelled.complete();
    });
    effect(() => {
      const assets = this.assets();
      untracked(() => {
        this.day = this.initialDay() || this.maxDay;
        const previous = this.initialIds();
        this.selectedIds.set(
          authorizedComparisonSelection(
            previous,
            assets.map((asset) => asset.id),
          ),
        );
        this.sort.set(this.initialSort());
        void this.load();
      });
    });
  }
  setDisplay(value: 'chart' | 'table') {
    this.display.set(value);
    this.context.write('comparison-presentation', { display: value, metric: this.metric() });
  }
  setMetric(value: ComparisonMetric) {
    this.metric.set(value);
    this.context.write('comparison-presentation', { display: this.display(), metric: value });
  }
  private localDate(offset: number) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
  async choose() {
    const selected = await firstValueFrom(
      this.dialog
        .open<ReportAssetPicker, ReportAssetPickerData, string[]>(ReportAssetPicker, {
          data: { assets: this.assets(), selectedIds: this.selectedIds(), multiple: true },
          width: '520px',
          maxWidth: 'calc(100vw - 24px)',
          autoFocus: 'input[type="search"]',
        })
        .afterClosed(),
    );
    if (this.destroyed || !selected) return;
    this.selectedIds.set(
      authorizedComparisonSelection(
        selected,
        this.assets().map((asset) => asset.id),
      ),
    );
    void this.load();
  }
  async load() {
    const generation = ++this.generation;
    this.cancelled.next();
    this.rows.set([]);
    this.completed.set(0);
    this.error.set('');
    const range = comparisonRange(this.day);
    if (!range || this.day < this.minDay || this.day > this.maxDay) {
      this.loading.set(false);
      this.error.set('Choose a completed date from the last 31 days.');
      return;
    }
    const day = this.day;
    this.daySelected.emit(day);
    this.selectionChange.emit([...this.selectedIds()]);
    const assets = this.selectedAssets();
    this.loading.set(assets.length > 0);
    let index = 0;
    const worker = async () => {
      while (!this.destroyed && generation === this.generation && index < assets.length) {
        const asset = assets[index++];
        if (!asset) break;
        const identity = { id: asset.id, name: asset.label || asset.name || asset.id };
        let row: AssetComparisonRow;
        try {
          const readings = await firstValueFrom(
            this.api
              .loadDailyAvailability(asset.id, range.start, range.end)
              .pipe(timeout(20000), takeUntil(this.cancelled)),
          );
          row = comparisonRow(identity, day, readings);
        } catch {
          row = comparisonRow(identity, day, null);
        }
        if (this.destroyed || generation !== this.generation) return;
        this.rows.update((rows) => [...rows, row]);
        this.completed.update((value) => value + 1);
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, assets.length) }, worker));
    if (!this.destroyed && generation === this.generation) this.loading.set(false);
  }
  duration(seconds: number | undefined) {
    if (seconds === undefined) return '—';
    const minutes = Math.round(seconds / 60);
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  }
  csv() {
    if (this.loading() || !this.rows().length) return;
    this.pdf.download(
      new Blob(['\ufeff' + comparisonCsv(this.ordered(), this.day)], {
        type: 'text/csv;charset=utf-8',
      }),
      `asset-comparison-${this.day}.csv`,
    );
  }
  async exportPdf() {
    if (this.exporting() || this.loading() || !this.rows().length) return;
    // Freeze the reviewed scope while the lazy PDF engine loads.
    const rows = structuredClone(this.ordered());
    const day = this.day;
    this.exporting.set(true);
    try {
      const brand = this.settings.settings().brand;
      const blob = await this.pdf.generateComparison(
        rows,
        day,
        this.templates.template(),
        {
          machine: 'Selected assets',
          organization: brand.organizationName,
          product: brand.productName,
          generatedAt: Date.now(),
        },
        brand.logoUrl,
      );
      if (this.destroyed) return;
      this.dialog.open(ReportExportDialog, {
        data: { blob, filename: `asset-comparison-${day}.pdf`, title: `Asset comparison · ${day}` },
        width: '1000px',
        maxWidth: '96vw',
        maxHeight: '96vh',
      });
    } catch (error) {
      if (!this.destroyed)
        this.notifications.failure(
          error instanceof Error ? error.message : 'Could not export the comparison.',
        );
    } finally {
      if (!this.destroyed) this.exporting.set(false);
    }
  }
}
