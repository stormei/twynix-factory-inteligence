import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
@Component({
  selector: 'factory-replay-transport',
  imports: [FormsModule, MatButtonModule],
  templateUrl: './replay-transport.html',
  styleUrl: './replay-view.scss',
})
export class ReplayTransport {
  readonly loading = input.required<boolean>();
  readonly playing = input.required<boolean>();
  readonly hasData = input.required<boolean>();
  readonly start = input.required<number>();
  readonly end = input.required<number>();
  readonly at = input.required<number>();
  readonly speed = input.required<number>();
  readonly hasPrevious = input.required<boolean>();
  readonly hasNext = input.required<boolean>();
  readonly positionLabel = input.required<string>();
  readonly sought = output<number>();
  readonly stepped = output<-1 | 1>();
  readonly toggled = output<void>();
  readonly speedChanged = output<number>();
}
