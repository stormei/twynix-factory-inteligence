import { loadBrandLogoImage } from '../../core/config/brand-logo';
import { Injectable } from '@angular/core';
import { availabilityPdfDefinition, type PdfReportContext } from '../model/availability-pdf';
import type { DailyAvailability } from '../model/daily-availability';
import type { ReportTemplate } from '../model/report-template';
import { assetComparisonPdfDefinition } from '../model/asset-comparison-pdf';
import type { AssetComparisonRow } from '../model/asset-comparison';
@Injectable({ providedIn: 'root' })
export class ReportPdf {
  private engine?: Promise<typeof import('pdfmake/build/pdfmake')>;
  private load() {
    return (this.engine ??= Promise.all([
      import('pdfmake/build/pdfmake'),
      import('pdfmake/build/vfs_fonts'),
    ])
      .then(([pdf, fonts]) => {
        pdf.default.addVirtualFileSystem(fonts.default);
        return pdf.default;
      })
      .catch((error) => {
        this.engine = undefined;
        throw error;
      }));
  }
  private async prepareLogo(template: ReportTemplate, logo?: string): Promise<string | undefined> {
    let png: string | undefined;
    if (template.showLogo && logo) {
      const image = await loadBrandLogoImage(logo);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 600 / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not prepare the logo.');
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      png = canvas.toDataURL('image/png');
    }
    return png;
  }
  async generate(
    rows: DailyAvailability[],
    template: ReportTemplate,
    context: PdfReportContext,
    logo?: string,
  ): Promise<Blob> {
    const png = await this.prepareLogo(template, logo);
    const pdf = await this.load();
    return pdf
      .createPdf(
        availabilityPdfDefinition(rows, template, { ...context, ...(png ? { logoPng: png } : {}) }),
      )
      .getBlob();
  }
  async generateComparison(
    rows: readonly AssetComparisonRow[],
    day: string,
    template: ReportTemplate,
    context: PdfReportContext,
    logo?: string,
  ): Promise<Blob> {
    const png = await this.prepareLogo(template, logo);
    const pdf = await this.load();
    return pdf
      .createPdf(
        assetComparisonPdfDefinition(rows, day, template, {
          ...context,
          ...(png ? { logoPng: png } : {}),
        }),
      )
      .getBlob();
  }
  download(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.hidden = true;
    document.body.append(a);
    try {
      a.click();
    } finally {
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
}
