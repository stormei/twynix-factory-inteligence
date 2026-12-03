import { Component } from '@angular/core';
import { TelemetrySourcePicker } from './telemetry-source-picker.js';

@Component({
  selector: 'factory-telemetry-browser',
  imports: [TelemetrySourcePicker],
  templateUrl: './telemetry-browser.html',
  styleUrl: './telemetry-browser.scss',
})
export class TelemetryBrowserPage {}
