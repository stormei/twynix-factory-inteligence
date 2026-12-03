import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { catchError, exhaustMap, of, Subject, merge, timer } from 'rxjs';
import { CameraApi } from '../../core/api/camera-api.js';

/** Adapted from TwynIX CameraWidget's snapshot, fit and enlarged-view workflow. */
@Component({
  selector: 'factory-camera-viewer',
  imports: [DatePipe],
  templateUrl: './camera-viewer.html',
  styleUrl: './camera-viewer.scss',
})
export class CameraViewer {
  readonly cameraId = input('');
  readonly title = input('Camera');
  readonly refreshIntervalMs = input(5000);
  readonly fit = input<'cover' | 'contain'>('contain');
  readonly preview = input(false);
  readonly url = signal('');
  readonly receivedAt = signal<number | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);
  readonly crop = signal(false);
  readonly expanded = signal(false);
  private readonly visible = signal(false);
  private readonly foreground = signal(!document.hidden);
  private readonly now = signal(Date.now());
  private readonly refreshRequests = new Subject<void>();
  private readonly api = inject(CameraApi);
  private readonly dialog = inject(MatDialog);
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private largeView: MatDialogRef<CameraLargeView> | null = null;
  readonly imageFit = computed(() =>
    this.crop() ? (this.fit() === 'contain' ? 'cover' : 'contain') : this.fit(),
  );
  readonly stale = computed(
    () =>
      this.receivedAt() !== null &&
      this.now() - this.receivedAt()! > Math.max(15000, this.refreshIntervalMs() * 3),
  );
  readonly status = computed(() =>
    this.error()
      ? 'Refresh failed'
      : this.stale()
        ? 'Last snapshot'
        : this.receivedAt()
          ? 'Snapshot'
          : this.loading()
            ? 'Loading…'
            : 'No snapshot',
  );

  constructor() {
    afterNextRender(() => {
      const observer = new IntersectionObserver((entries) =>
        this.visible.set(entries.some((entry) => entry.isIntersecting)),
      );
      observer.observe(this.element.nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
    const visibility = () => this.foreground.set(!document.hidden);
    document.addEventListener('visibilitychange', visibility);
    const clock = setInterval(() => this.now.set(Date.now()), 1000);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', visibility);
      clearInterval(clock);
      this.largeView?.close();
      this.refreshRequests.complete();
    });
    effect((onCleanup) => {
      const id = this.cameraId();
      const preview = this.preview();
      // Reset the previous camera's image immediately, including on source changes.
      this.url.set('');
      this.receivedAt.set(null);
      this.error.set('');
      this.loading.set(false);
      if (!id || preview) return;
      onCleanup(() => {
        const url = this.url();
        if (url) URL.revokeObjectURL(url);
      });
    });
    effect((onCleanup) => {
      const id = this.cameraId();
      const interval = this.refreshIntervalMs();
      if (!id || this.preview() || !this.foreground() || !(this.visible() || this.expanded()))
        return;
      let active = true;
      const cadence = interval > 0 ? timer(0, Math.max(1000, interval)) : timer(0);
      const subscription = merge(cadence, this.refreshRequests)
        .pipe(
          exhaustMap(() => {
            this.loading.set(true);
            return this.api.snapshot(id).pipe(catchError(() => of(null)));
          }),
        )
        .subscribe((blob) => {
          if (!active) return;
          this.loading.set(false);
          if (!blob) {
            this.error.set('Snapshot unavailable. Retry or check the camera in Twynix.');
            return;
          }
          const previous = this.url();
          this.url.set(URL.createObjectURL(blob));
          if (previous) URL.revokeObjectURL(previous);
          this.receivedAt.set(Date.now());
          this.now.set(Date.now());
          this.error.set('');
        });
      onCleanup(() => {
        active = false;
        subscription.unsubscribe();
        this.loading.set(false);
      });
    });
  }
  imageFailed(): void {
    this.error.set('The camera image could not be displayed. Retry.');
  }
  refresh(): void {
    this.refreshRequests.next();
  }
  expand(): void {
    if (this.largeView) return;
    this.expanded.set(true);
    this.largeView = this.dialog.open(CameraLargeView, {
      data: this,
      width: '100vw',
      height: '100dvh',
      maxWidth: '100vw',
      maxHeight: '100dvh',
      panelClass: 'camera-fullscreen-dialog',
      autoFocus: 'first-tabbable',
      ariaLabel: this.title(),
    });
    this.largeView.afterClosed().subscribe(() => {
      this.largeView = null;
      this.expanded.set(false);
    });
  }
}

@Component({
  selector: 'factory-camera-large-view',
  imports: [DatePipe],
  templateUrl: './camera-large-view.html',
  styleUrl: './camera-large-view.scss',
})
export class CameraLargeView {
  readonly viewer = inject<CameraViewer>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<CameraLargeView>);
}
