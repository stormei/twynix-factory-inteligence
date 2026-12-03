import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
export type ReportView = 'daily' | 'downtime' | 'shift' | 'comparison';
@Component({
  selector: 'factory-report-type-control',
  imports: [FormsModule],
  templateUrl: './report-type-control.html',
  styleUrl: './report-type-control.scss',
})
export class ReportTypeControl {
  readonly title = input('');
  readonly view = input<ReportView>('daily');
  readonly selected = output<ReportView>();
}
