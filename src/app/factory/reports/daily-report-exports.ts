import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ReportPdf } from './report-pdf';
import { ReportExportDialog } from './report-export-dialog';
import { ReportTemplateStore } from '../../core/config/report-template-store';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { reportCsv, type DailyAvailability } from '../model/daily-availability';
/** Page-local export preparation, not a report store or calculator. */
@Injectable()
export class DailyReportExports {
  readonly exporting = signal(false);
  private readonly pdf = inject(ReportPdf);
  private readonly dialogs = inject(MatDialog);
  private readonly templates = inject(ReportTemplateStore);
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly notifications = inject(OperationNotifications);
  private readonly destroy = inject(DestroyRef);
  async exportPdf(rows: DailyAvailability[], machine: string) {
    if (this.exporting() || !rows.length) return;
    this.exporting.set(true);
    try {
      const brand = this.settings.settings().brand;
      const context = {
        machine: machine,
        organization: brand.organizationName,
        product: brand.productName,
        generatedAt: Date.now(),
      };
      const blob = await this.pdf.generate(
        structuredClone(rows),
        this.templates.template(),
        context,
        brand.logoUrl,
      );
      if (this.destroy.destroyed) return;
      this.dialogs.open(ReportExportDialog, {
        data: {
          blob,
          filename: 'daily-availability.pdf',
          title: `${context.machine} · Daily availability`,
        },
        width: '1000px',
        maxWidth: '96vw',
        maxHeight: '96vh',
      });
    } catch (e) {
      this.notifications.failure(
        e instanceof Error ? e.message : 'Could not export the PDF report.',
      );
    } finally {
      this.exporting.set(false);
    }
  }
  csv(rows: DailyAvailability[], machine: string) {
    const blob = new Blob(['\ufeff' + reportCsv(rows, machine)], {
      type: 'text/csv;charset=utf-8',
    });
    this.pdf.download(blob, 'daily-availability.csv');
  }
}
