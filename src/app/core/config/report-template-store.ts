import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import {
  DEFAULT_REPORT_TEMPLATE,
  validateReportTemplate,
  type ReportTemplate,
} from '../../factory/model/report-template';
const KEY = 'factory.pdf-report-template.v1';
@Injectable({ providedIn: 'root' })
export class ReportTemplateStore {
  private readonly document = inject(DOCUMENT);
  private readonly state = signal(this.read());
  readonly template = this.state.asReadonly();
  private read(): ReportTemplate {
    try {
      const value = this.document.defaultView?.localStorage.getItem(KEY);
      return value ? validateReportTemplate(JSON.parse(value)) : { ...DEFAULT_REPORT_TEMPLATE };
    } catch {
      return { ...DEFAULT_REPORT_TEMPLATE };
    }
  }
  save(value: ReportTemplate) {
    const normalized = validateReportTemplate(value);
    if (JSON.stringify(this.read()) !== JSON.stringify(this.state()))
      throw new Error('Report template changed in another tab. Reload before saving.');
    try {
      const storage = this.document.defaultView!.localStorage;
      storage.setItem(KEY, JSON.stringify(normalized));
      if (storage.getItem(KEY) !== JSON.stringify(normalized)) throw new Error();
    } catch {
      throw new Error('Report template could not be saved in this browser.');
    }
    this.state.set(normalized);
  }
}
