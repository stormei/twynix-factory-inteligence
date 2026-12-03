import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { DOWNTIME_STORAGE_REFERENCE, downtimeStorageUsage } from '../model/downtime-storage';

@Component({
  selector: 'factory-downtime-review-storage',
  imports: [MatButtonModule],
  templateUrl: './downtime-review-storage.html',
  styleUrl: './downtime-review-storage.scss',
})
export class DowntimeReviewStorage {
  readonly usage = input.required<ReturnType<typeof downtimeStorageUsage> | null>();
  readonly busy = input.required<boolean>();
  readonly downloadRequested = output<void>();
  readonly storageReference = DOWNTIME_STORAGE_REFERENCE;
}
