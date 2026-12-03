import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'factory-section-page',
  template: `
    <header class="page-heading">
      <h1>{{ title }}</h1>
    </header>
    <section class="fi-empty" aria-live="polite">
      <i [class]="'fa-solid ' + glyph" aria-hidden="true"></i>
      <h2>{{ emptyTitle }}</h2>
      @if (emptyMessage) {
        <p>{{ emptyMessage }}</p>
      }
    </section>
  `,
  styleUrl: './section-page.scss',
})
export class SectionPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly title = this.route.snapshot.data['title'] as string;
  protected readonly emptyTitle = this.route.snapshot.data['emptyTitle'] as string;
  protected readonly emptyMessage = this.route.snapshot.data['emptyMessage'] as string | undefined;
  protected readonly glyph = this.route.snapshot.data['glyph'] as string;
}
