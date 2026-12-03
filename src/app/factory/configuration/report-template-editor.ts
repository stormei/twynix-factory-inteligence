import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PdfPreview } from '../../shared/ui/pdf-preview';
import { MatButtonModule } from '@angular/material/button';
import { ReportTemplateStore } from '../../core/config/report-template-store';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { DEFAULT_REPORT_TEMPLATE, validateReportTemplate } from '../model/report-template';
import type { DailyAvailability } from '../model/daily-availability';
import { ReportPdf } from '../reports/report-pdf';
const end = Date.parse('2026-10-01T00:00:00+02:00');
const SAMPLE: DailyAvailability[] = [
  {
    periodId: '2026-09-30',
    timezone: 'Europe/Oslo',
    periodStart: end - 86400000,
    periodEnd: end,
    calculatedAt: end + 300000,
    finalizedAt: end + 300000,
    finalizerVersion: 1,
    reportRevision: 1,
    calendarRevision: 'sample-calendar-r1',
    scheduledSeconds: 27000,
    uptimeSeconds: 21600,
    downtimeSeconds: 5400,
    unknownSeconds: 0,
    pendingSeconds: 0,
    status: 'COMPLETE',
    availabilityValid: true,
    availabilityPercent: 80,
    coveragePercent: 100,
    stateSeconds: { RUNNING: 21600, IDLE: 1800, STOPPED: 1800, SETUP: 1200, FAULT: 600 },
    ...{ schemaVersion: 1, finalized: true },
  },
];
@Component({
  selector: 'factory-report-template-editor',
  imports: [ReactiveFormsModule, MatButtonModule, PdfPreview],
  templateUrl: './report-template-editor.html',
  styleUrl: './report-template-editor.scss',
})
export class ReportTemplateEditor {
  readonly active = input(false);
  private readonly store = inject(ReportTemplateStore);
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly pdf = inject(ReportPdf);
  private readonly notifications = inject(OperationNotifications);
  private readonly destroy = inject(DestroyRef);
  private baseline = this.store.template();
  readonly form = new FormGroup({
    title: new FormControl(this.baseline.title, {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.maxLength(80),
        (control) => (String(control.value).trim() ? null : { required: true }),
      ],
    }),
    subtitle: new FormControl(this.baseline.subtitle, { nonNullable: true }),
    accent: new FormControl(this.baseline.accent, { nonNullable: true }),
    orientation: new FormControl(this.baseline.orientation, { nonNullable: true }),
    showLogo: new FormControl(this.baseline.showLogo, { nonNullable: true }),
    showStates: new FormControl(this.baseline.showStates, { nonNullable: true }),
    showEvidence: new FormControl(this.baseline.showEvidence, { nonNullable: true }),
    footer: new FormControl(this.baseline.footer, { nonNullable: true }),
  });
  readonly error = signal('');
  readonly loading = signal(false);
  readonly preview = signal<Blob | null>(null);
  private blob: Blob | null = null;
  private revision = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.error.set('');
      if (this.active()) this.schedule();
    });
    effect(() => {
      this.settings.settings();
      if (this.active()) this.schedule();
    });
    this.destroy.onDestroy(() => {
      this.revision++;
      clearTimeout(this.timer);
    });
  }
  private draft() {
    return validateReportTemplate({ version: 1, ...this.form.getRawValue() });
  }
  hasUnsavedChanges() {
    const baseline = this.values(this.baseline);
    return Object.entries(this.form.getRawValue()).some(
      ([key, value]) => baseline[key as keyof typeof baseline] !== value,
    );
  }
  private values(value: typeof this.baseline) {
    const { version, ...fields } = value;
    void version;
    return fields;
  }
  private schedule() {
    clearTimeout(this.timer);
    const revision = ++this.revision;
    this.loading.set(true);
    this.timer = setTimeout(() => void this.render(revision), 350);
  }
  private async render(revision: number) {
    if (this.form.invalid) {
      if (revision === this.revision) {
        this.preview.set(null);
        this.blob = null;
        this.loading.set(false);
      }
      return;
    }
    try {
      const brand = this.settings.settings().brand;
      const blob = await this.pdf.generate(
        SAMPLE,
        this.draft(),
        {
          machine: 'Asset 01',
          organization: brand.organizationName,
          product: brand.productName,
          generatedAt: end + 3600000,
          preview: true,
        },
        brand.logoUrl,
      );
      if (revision !== this.revision) return;
      this.blob = blob;
      this.preview.set(blob);
    } catch (e) {
      if (revision === this.revision) {
        this.error.set(e instanceof Error ? e.message : 'Could not generate the PDF preview.');
        this.preview.set(null);
        this.blob = null;
      }
    } finally {
      if (revision === this.revision) this.loading.set(false);
    }
  }
  save() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    try {
      this.store.save(this.draft());
      this.baseline = this.store.template();
      this.form.reset(this.values(this.baseline));
      this.notifications.success('PDF report template saved.');
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not save the template.');
      this.notifications.failure(this.error());
    }
  }
  discard() {
    this.form.reset(this.values(this.baseline));
    this.error.set('');
  }
  defaults() {
    this.form.reset(this.values(DEFAULT_REPORT_TEMPLATE));
    this.error.set('');
  }
  download() {
    if (this.blob && !this.loading())
      this.pdf.download(this.blob, 'availability-template-preview.pdf');
  }
}
