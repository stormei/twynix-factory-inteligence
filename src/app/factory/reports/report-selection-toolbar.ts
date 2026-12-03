import { Component, input, output, type TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatInputModule } from '@angular/material/input';
import type { ReportView } from './report-type-control';
/** Selection/export commands only; the page validates scope and loads report evidence. */
@Component({
  selector: 'factory-report-selection-toolbar',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatMenuModule,
    MatInputModule,
  ],
  templateUrl: './report-selection-toolbar.html',
  styleUrl: './report-selection-toolbar.scss',
  styles: ':host { display: contents; }',
})
export class ReportSelectionToolbar {
  readonly reportTypeControl = input.required<TemplateRef<unknown>>();
  readonly view = input<ReportView>('daily');
  readonly ready = input(false);
  readonly assetName = input('');
  readonly assetId = input('');
  readonly reportReturnUrl = input('');
  readonly assetCount = input(0);
  readonly period = input(7);
  readonly busy = input(false);
  readonly exporting = input(false);
  readonly reportCount = input(0);
  readonly insights = input(false);
  readonly canConfigure = input(false);
  readonly hasOrganization = input(false);
  readonly filtersOpen = input(false);
  readonly assetRequested = output<void>();
  readonly periodChanged = output<number>();
  readonly refreshRequested = output<void>();
  readonly filtersToggled = output<void>();
  readonly pdfRequested = output<void>();
  readonly csvRequested = output<void>();
}
