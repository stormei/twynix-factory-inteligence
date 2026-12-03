import { measurementOnlyOverview } from '../model/monitoring-profile';
import { FloorAssetImages } from './floor-asset-images';
import { TwynixEditorToolbar } from '../../shared/ui/twynix-editor-toolbar/twynix-editor-toolbar';
import { TwynixSvgRulers } from '../../shared/svg/twynix-svg-rulers';
import { floorMarkerLabel, floorContentView } from '../model/floor-presentation';
import { WorkspaceContext } from '../../core/config/workspace-context';
import {
  Component,
  afterNextRender,
  ElementRef,
  DOCUMENT,
  viewChild,
  DestroyRef,
  HostListener,
  computed,
  effect,
  untracked,
  inject,
  Injector,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { FloorPlans } from '../../core/api/floor-plans';
import { type MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog';
import { NewFactoryDialog } from './new-factory-dialog';
import { FloorMeasurementDialog } from './floor-measurement-dialog';
import { FloorMetric } from './floor-metric';
import { FloorTelemetry } from './floor-telemetry';
import { prepareFloorBitmap } from './floor-bitmap';
import {
  emptyFloorPlan,
  isFloorMetric,
  parseFloorPlan,
  moveFloorItem,
  type FloorPlan,
  type FloorItem,
} from '../model/floor-plan';
@Component({
  selector: 'factory-floor-plan',
  imports: [
    TwynixEditorToolbar,
    TwynixSvgRulers,
    FormsModule,
    RouterLink,
    MatButtonModule,
    FloorMetric,
  ],
  providers: [FloorTelemetry, FloorAssetImages],
  templateUrl: './floor-plan.html',
  styleUrl: './floor-plan.scss',
})
export class FloorPlanCanvas {
  readonly readOnly = input(false);
  readonly machines = input.required<readonly MachineOverviewValue[]>();
  readonly now = input(Date.now());
  readonly visibleIds = input<readonly string[]>([]);
  readonly highlighted = computed(() => new Set(this.visibleIds()));
  readonly layeredItems = computed(() => [
    ...this.plan().items.filter((i) => i.kind === 'image'),
    ...this.plan().items.filter((i) => i.kind !== 'machine' && i.kind !== 'image'),
    ...this.plan().items.filter((i) => i.kind === 'machine'),
  ]);
  private readonly api = inject(FloorPlans);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  readonly metricData = inject(FloorTelemetry);
  readonly assetImages = inject(FloorAssetImages);
  private readonly imageBindings = computed(() =>
    JSON.stringify(
      this.plan()
        .items.filter(
          (i) =>
            i.kind === 'machine' &&
            i.showAssetImage &&
            this.inView(i) &&
            this.machineMap().has(i.machineId || ''),
        )
        .map((i) => i.machineId!)
        .sort(),
    ),
  );
  private readonly document = inject(DOCUMENT);
  private readonly canvas = viewChild<ElementRef<SVGSVGElement>>('canvas');
  private readonly context = inject(WorkspaceContext);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly fullscreen = signal(false);
  readonly rulersVisible = signal(false);
  readonly screenScale = signal(1);
  async toggleFullscreen() {
    try {
      if (this.document.fullscreenElement === this.host.nativeElement)
        await this.document.exitFullscreen();
      else await this.host.nativeElement.requestFullscreen();
    } catch {
      this.notifications.warning('Fullscreen is unavailable in this browser.');
    }
  }
  @HostListener('document:fullscreenchange') fullscreenChanged() {
    this.fullscreen.set(this.document.fullscreenElement === this.host.nativeElement);
  }
  readonly pageVisible = signal(!this.document.hidden);
  readonly canvasVisible = signal(true);
  readonly isMetric = isFloorMetric;
  readonly uploading = signal(false);
  readonly measurementBindings = computed(() =>
    JSON.stringify([
      ...new Map(
        this.plan()
          .items.filter(
            (i) => isFloorMetric(i) && this.inView(i) && this.machineMap().has(i.machineId || ''),
          )
          .map((i) => [
            i.machineId + '/' + i.signalId,
            { machineId: i.machineId!, signalId: i.signalId! },
          ]),
      ).values(),
    ]),
  );
  private readonly dialogs = inject(MatDialog);
  private readonly notifications = inject(OperationNotifications);
  readonly factories = signal<Array<{ id: string; name?: string; label?: string }>>([]);
  readonly factoryId = signal('');
  readonly plan = signal(emptyFloorPlan());
  readonly editing = signal(false);
  private readonly authorizedEdit = signal(false);
  readonly canEdit = computed(() => this.authorizedEdit() && !this.readOnly());
  readonly busy = signal(false);
  readonly error = signal('');
  readonly selected = signal('');
  readonly tool = signal<'select' | 'area' | 'wall' | 'label' | 'pan'>('select');
  readonly paletteOpen = signal(true);
  readonly snap = signal(true);
  readonly view = signal({ x: 0, y: 0, w: 1600, h: 1000 });
  readonly history = signal<FloorPlan[]>([]);
  readonly future = signal<FloorPlan[]>([]);
  readonly preview = signal<FloorItem | null>(null);
  readonly machineMap = computed(() => new Map(this.machines().map((m) => [m.id, m])));
  readonly placed = computed(
    () =>
      new Set(
        this.plan()
          .items.filter((i) => i.kind === 'machine')
          .map((i) => i.machineId),
      ),
  );
  readonly available = computed(() =>
    this.machines().filter(
      (m) =>
        !this.placed().has(m.id) &&
        (m.label || m.name || '').toLowerCase().includes(this.search().toLowerCase()),
    ),
  );
  readonly selection = computed(
    () => this.plan().items.find((i) => i.id === this.selected()) ?? null,
  );
  readonly search = signal('');
  private base = emptyFloorPlan();
  private generation = 0;
  private destroyed = false;
  private drag: null | {
    pointer: number;
    x: number;
    y: number;
    cx: number;
    cy: number;
    item?: FloorItem;
    tool: string;
    before: FloorPlan;
    view: { x: number; y: number; w: number; h: number };
  } = null;
  constructor() {
    effect((onCleanup) => {
      const ids = JSON.parse(this.imageBindings()) as string[];
      const subscription = untracked(() => this.assetImages.connect(ids));
      onCleanup(() => subscription.unsubscribe());
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.generation++;
    });
    effect((onCleanup) => {
      const bindings = JSON.parse(this.measurementBindings()) as Array<{
        machineId: string;
        signalId: string;
      }>;
      const subscription = untracked(() => this.metricData.connect(bindings));
      onCleanup(() => subscription.unsubscribe());
    });
    afterNextRender(() => {
      const resize = new ResizeObserver(() => {
        const matrix = this.canvas()?.nativeElement.getScreenCTM();
        if (matrix) this.screenScale.set(matrix.a);
      });
      effect(
        () => {
          this.view();
          const svg = this.canvas()?.nativeElement;
          if (svg) {
            resize.observe(svg);
            requestAnimationFrame(() => {
              const matrix = svg.getScreenCTM();
              if (matrix) this.screenScale.set(matrix.a);
            });
          }
        },
        { injector: this.injector },
      );
      this.destroyRef.onDestroy(() => resize.disconnect());
      const observer = new IntersectionObserver((entries) =>
        this.canvasVisible.set(entries.some((e) => e.isIntersecting)),
      );
      effect(
        (onCleanup) => {
          const canvas = this.canvas()?.nativeElement;
          if (canvas) observer.observe(canvas);
          onCleanup(() => {
            if (canvas) observer.unobserve(canvas);
          });
        },
        { injector: this.injector },
      );
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
    effect(() => {
      const id = this.factoryId();
      const view = this.view();
      if (id) this.context.write('floor:' + id, view);
    });
    void this.initialize();
  }
  dirty() {
    return JSON.stringify(this.plan()) !== JSON.stringify(this.base);
  }
  async canLeave() {
    if (this.busy() || this.uploading()) return false;
    if (!this.dirty()) return true;
    return (
      (await firstValueFrom(
        this.dialogs.open(UnsavedChangesDialog, { width: '420px' }).afterClosed(),
      )) === true
    );
  }
  @HostListener('window:beforeunload', ['$event']) protectUnload(e: BeforeUnloadEvent) {
    if (this.dirty() || this.busy() || this.uploading()) {
      e.preventDefault();
      e.returnValue = '';
    }
  }
  async initialize() {
    this.busy.set(true);
    this.error.set('');
    try {
      const [factories, admin] = await Promise.all([this.api.list(), this.api.canEdit()]);
      if (this.destroyed) return;
      this.factories.set(factories);
      this.authorizedEdit.set(admin);
      const saved = this.context.read('factory') as string | null;
      const selected = factories.find((f) => f.id === saved) || factories[0];
      if (selected) await this.load(selected.id);
    } catch {
      this.error.set('Could not load factory layouts. Try Refresh.');
    } finally {
      if (!this.destroyed) this.busy.set(false);
    }
  }
  async changeFactory(id: string, select: HTMLSelectElement) {
    if (id === this.factoryId()) return;
    if (await this.canLeave()) await this.load(id);
    select.value = this.factoryId();
  }
  private async load(id: string) {
    const generation = ++this.generation;
    this.busy.set(true);
    this.error.set('');
    try {
      const plan = await this.api.load(id);
      if (generation !== this.generation) return;
      const savedView = this.context.read('floor:' + id) as Record<string, number> | null;
      this.factoryId.set(id);
      this.context.write('factory', id);
      this.base = structuredClone(plan);
      this.plan.set(plan);
      this.editing.set(false);
      this.selected.set('');
      this.history.set([]);
      this.future.set([]);
      this.fit();
      if (
        savedView &&
        ['x', 'y', 'w', 'h'].every((k) => Number.isFinite(savedView[k])) &&
        savedView['w']! >= 200 &&
        savedView['w']! <= 20000 &&
        savedView['h']! > 0 &&
        savedView['h']! <= 20000 &&
        Math.abs(savedView['x']!) <= 20000 &&
        Math.abs(savedView['y']!) <= 20000
      )
        this.view.set({
          x: savedView['x']!,
          y: savedView['y']!,
          w: savedView['w']!,
          h: savedView['h']!,
        });
      return true;
    } catch (e) {
      if (generation === this.generation)
        this.error.set(e instanceof Error ? e.message : 'Could not load layout.');
      return false;
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
  async createFactory() {
    if (!this.canEdit()) return;
    if (!(await this.canLeave())) return;
    const name = await firstValueFrom(
      this.dialogs.open(NewFactoryDialog, { width: '420px' }).afterClosed(),
    );
    if (!name) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const asset = await this.api.create(name);
      this.factories.update((f) => [...f, { id: asset.id.id, name: asset.name }]);
      const loaded = await this.load(asset.id.id);
      if (loaded) {
        this.editing.set(true);
        this.notifications.success('Factory created.');
      } else
        this.notifications.warning(
          'Factory created, but its layout could not be loaded. Select it and retry.',
        );
    } catch (e) {
      this.error.set(
        e instanceof Error ? e.message : 'Could not create factory. Refresh before retrying.',
      );
      this.notifications.failure(this.error());
    } finally {
      this.busy.set(false);
    }
  }
  async reload() {
    if (await this.canLeave()) await this.load(this.factoryId());
  }
  async save() {
    if (this.busy() || this.uploading() || !this.dirty()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const saved = await this.api.save(this.factoryId(), this.plan(), this.base);
      this.base = structuredClone(saved);
      this.plan.set(saved);
      this.editing.set(false);
      this.selected.set('');
      this.history.set([]);
      this.future.set([]);
      this.notifications.success('Floor layout saved.');
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not save layout.');
      this.notifications.failure(this.error());
    } finally {
      this.busy.set(false);
    }
  }
  async cancel() {
    if (await this.canLeave()) {
      this.plan.set(structuredClone(this.base));
      this.editing.set(false);
      this.selected.set('');
      this.history.set([]);
      this.future.set([]);
    }
  }
  private commit(plan: FloorPlan) {
    if (!this.editing() || this.busy()) return;
    const validated = parseFloorPlan(plan);
    this.history.update((h) => [...h.slice(-49), structuredClone(this.plan())]);
    this.future.set([]);
    this.plan.set(validated);
  }
  undo() {
    if (!this.editing() || this.busy()) return;
    const h = this.history();
    if (!h.length) return;
    this.future.update((f) => [...f, this.plan()]);
    this.plan.set(h[h.length - 1]!);
    this.history.set(h.slice(0, -1));
    this.selected.set('');
  }
  redo() {
    if (!this.editing() || this.busy()) return;
    const f = this.future();
    if (!f.length) return;
    this.history.update((h) => [...h, this.plan()]);
    this.plan.set(f[f.length - 1]!);
    this.future.set(f.slice(0, -1));
  }
  fit() {
    this.view.set({ x: 0, y: 0, w: this.plan().width, h: this.plan().height });
  }
  fitContent() {
    this.view.set(floorContentView(this.plan()));
  }
  zoom(factor: number) {
    const v = this.view();
    const w = Math.max(200, Math.min(20000, v.w * factor)),
      h = (w * this.plan().height) / this.plan().width;
    this.view.set({ x: v.x + (v.w - w) / 2, y: v.y + (v.h - h) / 2, w, h });
  }
  point(e: { clientX: number; clientY: number }, svg: SVGSVGElement) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
  }
  start(e: PointerEvent, svg: SVGSVGElement, item?: FloorItem) {
    if (this.busy() || e.button > 1) return;
    if (!this.editing() && item) {
      e.stopPropagation();
      return;
    }
    const p = this.point(e, svg);
    const tool = e.button === 1 ? 'pan' : this.editing() ? this.tool() : 'pan';
    if (item && tool !== 'pan') {
      e.stopPropagation();
      this.selected.set(item.id);
    } else if (tool === 'select') {
      this.selected.set('');
      return;
    }
    svg.setPointerCapture(e.pointerId);
    this.drag = {
      pointer: e.pointerId,
      x: p.x,
      y: p.y,
      cx: e.clientX,
      cy: e.clientY,
      item,
      tool,
      before: structuredClone(this.plan()),
      view: { ...this.view() },
    };
    e.preventDefault();
  }
  resizeStart(e: PointerEvent, svg: SVGSVGElement, item: FloorItem) {
    e.stopPropagation();
    this.start(e, svg, item);
    if (this.drag) this.drag.tool = 'resize';
  }
  move(e: PointerEvent, svg: SVGSVGElement) {
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId) return;
    const p = this.point(e, svg);
    if (d.tool === 'pan') {
      const rect = svg.getBoundingClientRect();
      const scale = Math.min(rect.width / d.view.w, rect.height / d.view.h);
      this.view.set({
        ...d.view,
        x: d.view.x - (e.clientX - d.cx) / scale,
        y: d.view.y - (e.clientY - d.cy) / scale,
      });
      return;
    }
    if (!d.item && ['area', 'wall', 'label'].includes(d.tool)) {
      this.preview.set(this.drawing(d, p));
    }
    if (d.item && d.tool === 'resize') {
      const step = this.snap() ? 10 : 1;
      const width = Math.max(
        isFloorMetric(d.item) ? 160 : d.item.kind === 'machine' ? 100 : 10,
        Math.min(
          this.plan().width - d.item.x,
          Math.round((d.item.width + p.x - d.x) / step) * step,
        ),
      );
      const height = Math.max(
        isFloorMetric(d.item)
          ? d.item.kind === 'value'
            ? 120
            : 180
          : d.item.kind === 'machine'
            ? 60
            : 10,
        Math.min(
          this.plan().height - d.item.y,
          Math.round((d.item.height + p.y - d.y) / step) * step,
        ),
      );
      this.plan.update((plan) => ({
        ...plan,
        items: plan.items.map((i) => (i.id === d.item!.id ? { ...i, width, height } : i)),
      }));
      return;
    }
    if (d.item) {
      const moved = moveFloorItem(
        d.item,
        d.item.x + p.x - d.x,
        d.item.y + p.y - d.y,
        this.plan(),
        this.snap() ? 10 : 1,
      );
      this.plan.update((plan) => ({
        ...plan,
        items: plan.items.map((i) => (i.id === moved.id ? moved : i)),
      }));
    }
  }
  end(e: PointerEvent, svg: SVGSVGElement, cancelled = false) {
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId) return;
    const p = this.point(e, svg);
    this.drag = null;
    if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
    if (cancelled) {
      this.preview.set(null);
      this.plan.set(d.before);
      return;
    }
    if (d.tool === 'pan') return;
    if (d.item) {
      if (JSON.stringify(this.plan()) !== JSON.stringify(d.before)) {
        this.history.update((h) => [...h.slice(-49), d.before]);
        this.future.set([]);
      }
      return;
    }
    this.preview.set(null);
    if (['area', 'wall', 'label'].includes(d.tool)) {
      const item = this.drawing(d, p);
      if (!item) return;
      this.insert(item);
      this.tool.set('select');
    }
  }

  private drawing(
    d: { x: number; y: number; tool: string },
    p: { x: number; y: number },
  ): FloorItem | null {
    const step = this.snap() ? 10 : 1;
    const start = { x: Math.round(d.x / step) * step, y: Math.round(d.y / step) * step };
    const finish = { x: Math.round(p.x / step) * step, y: Math.round(p.y / step) * step };
    const x = Math.max(0, Math.min(this.plan().width - 10, Math.min(start.x, finish.x))),
      y = Math.max(0, Math.min(this.plan().height - 10, Math.min(start.y, finish.y)));
    const width = Math.min(
        this.plan().width - x,
        Math.max(d.tool === 'label' ? 150 : 20, Math.abs(finish.x - start.x)),
      ),
      height = Math.min(
        this.plan().height - y,
        Math.max(d.tool === 'label' ? 40 : 10, Math.abs(finish.y - start.y)),
      );
    return {
      id: crypto.randomUUID(),
      kind: d.tool as FloorItem['kind'],
      x,
      y,
      width,
      height,
      label: d.tool === 'area' ? 'Area' : d.tool === 'label' ? 'Label' : '',
      color: d.tool === 'wall' ? '#64748b' : '#94a3b8',
    };
  }
  resize(key: 'width' | 'height', value: string) {
    if (!this.editing() || this.busy()) return;
    try {
      this.commit({ ...this.plan(), [key]: Number(value) });
      this.fit();
      this.error.set('');
    } catch {
      this.error.set('Canvas size must contain all objects (maximum 10000).');
    }
  }
  updated(item: FloorItem) {
    const ts = this.machine(item)?.machineState?.timestamp;
    return ts ? new Date(ts).toLocaleString() : 'No source timestamp';
  }
  dragMachine(e: DragEvent, id: string) {
    e.dataTransfer?.setData('application/x-factory-machine', id);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
  }
  allowDrop(e: DragEvent) {
    if (this.editing() && !this.busy()) e.preventDefault();
  }
  drop(e: DragEvent, svg: SVGSVGElement) {
    e.preventDefault();
    const p = this.point(e, svg);
    if (e.dataTransfer?.files.length) {
      void this.addBitmap(e.dataTransfer.files[0]!, p.x, p.y);
      return;
    }
    this.addMachine(
      e.dataTransfer?.getData('application/x-factory-machine') || '',
      p.x - 120,
      p.y - 48,
    );
  }
  addMachine(
    id: string,
    x = this.view().x + this.view().w / 2 - 120,
    y = this.view().y + this.view().h / 2 - 48,
  ) {
    if (!this.editing() || this.busy() || !this.machineMap().has(id) || this.placed().has(id))
      return;
    const item = moveFloorItem(
      {
        id: crypto.randomUUID(),
        kind: 'machine',
        machineId: id,
        x: 0,
        y: 0,
        width: 240,
        height: 96,
        label: '',
        color: '#64748b',
      },
      x,
      y,
      this.plan(),
    );
    this.insert(item);
  }
  @HostListener('document:visibilitychange') visibilityChanged() {
    this.pageVisible.set(!this.document.hidden);
  }
  inView(item: FloorItem) {
    if (!this.pageVisible() || !this.canvasVisible()) return false;
    const v = this.view();
    return (
      item.x + item.width >= v.x &&
      item.y + item.height >= v.y &&
      item.x <= v.x + v.w &&
      item.y <= v.y + v.h
    );
  }
  async addMeasurement() {
    if (!this.editing() || this.busy()) return;
    const binding = await firstValueFrom(
      this.dialogs
        .open(FloorMeasurementDialog, { width: '460px', data: this.machines() })
        .afterClosed(),
    );
    if (!binding || !this.editing() || this.busy()) return;
    const item: FloorItem = {
      id: crypto.randomUUID(),
      ...binding,
      x: 0,
      y: 0,
      width: 360,
      height: binding.kind === 'value' ? 250 : 320,
      label: '',
      color: '#3b82f6',
    };
    this.insert(
      moveFloorItem(
        item,
        this.view().x + this.view().w / 2 - item.width / 2,
        this.view().y + this.view().h / 2 - item.height / 2,
        this.plan(),
      ),
    );
  }
  async upload(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) await this.addBitmap(file);
    input.value = '';
  }
  async addBitmap(file: File, x?: number, y?: number) {
    if (!this.editing() || this.busy() || this.uploading()) return;
    this.uploading.set(true);
    try {
      const image = await prepareFloorBitmap(file);
      if (this.destroyed || !this.editing()) return;
      const scale = Math.min(400 / image.width, 400 / image.height);
      const width = Math.max(10, Math.round(image.width * scale)),
        height = Math.max(10, Math.round(image.height * scale));
      this.insert(
        moveFloorItem(
          {
            id: crypto.randomUUID(),
            kind: 'image',
            x: 0,
            y: 0,
            width,
            height,
            label: file.name.slice(0, 120),
            color: '#64748b',
            imageSrc: image.src,
            imageFit: 'contain',
          },
          x ?? this.view().x + this.view().w / 2 - width / 2,
          y ?? this.view().y + this.view().h / 2 - height / 2,
          this.plan(),
        ),
      );
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not load bitmap.');
    } finally {
      this.uploading.set(false);
    }
  }
  private insert(item: FloorItem) {
    try {
      this.commit({ ...this.plan(), items: [...this.plan().items, item] });
      this.selected.set(item.id);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not add floor object.');
    }
  }
  update(key: string, value: string) {
    const item = this.selection();
    if (
      !item ||
      !this.editing() ||
      this.busy() ||
      !['x', 'y', 'width', 'height', 'label', 'color', 'imageFit', 'showAssetImage'].includes(key)
    )
      return;
    const next = {
      ...item,
      [key]: ['x', 'y', 'width', 'height'].includes(key) ? Number(value) : value,
    };
    try {
      this.commit({
        ...this.plan(),
        items: this.plan().items.map((i) => (i.id === item.id ? next : i)),
      });
      this.error.set('');
    } catch {
      this.error.set('Keep objects inside the canvas with a minimum size of 10.');
    }
  }
  remove() {
    if (!this.selection()) return;
    this.commit({
      ...this.plan(),
      items: this.plan().items.filter((i) => i.id !== this.selected()),
    });
    this.selected.set('');
  }
  key(e: KeyboardEvent, item: FloorItem) {
    if (!this.editing() || this.busy()) return;
    if (['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      this.selected.set(item.id);
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const step = e.shiftKey ? 1 : 10;
      const next = moveFloorItem(
        item,
        item.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0),
        item.y + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0),
        this.plan(),
        1,
      );
      this.commit({
        ...this.plan(),
        items: this.plan().items.map((i) => (i.id === item.id ? next : i)),
      });
    }
  }
  machine(item: FloorItem) {
    return this.machineMap().get(item.machineId || '');
  }
  markerImage(item: FloorItem): string | null {
    return item.showAssetImage && item.width >= 160 && item.height >= 160
      ? this.assetImages.images()[item.machineId || ''] || null
      : null;
  }
  toggleAssetImage(enabled: boolean): void {
    const item = this.selection();
    if (!item || item.kind !== 'machine' || !this.editing() || this.busy()) return;
    const width = enabled ? Math.max(220, item.width) : item.width;
    const height = enabled ? Math.max(190, item.height) : item.height;
    this.commit({
      ...this.plan(),
      items: this.plan().items.map((i) =>
        i.id === item.id
          ? {
              ...i,
              showAssetImage: enabled,
              width,
              height,
              x: Math.min(i.x, this.plan().width - width),
              y: Math.min(i.y, this.plan().height - height),
            }
          : i,
      ),
    });
  }
  markerFont(item: FloorItem) {
    return Math.min((item.height - 16) / 3, Math.max(22, 13 / Math.max(0.1, this.screenScale())));
  }
  markerName(item: FloorItem) {
    const limit = Math.max(4, Math.floor((item.width - 40) / (this.markerFont(item) * 0.55)));
    const name = this.name(item);
    return floorMarkerLabel(name, this.machine(item)?.name, limit);
  }
  name(item: FloorItem) {
    const m = this.machine(item);
    return m?.label || m?.name || 'Asset unavailable';
  }
  state(item: FloorItem) {
    const asset = this.machine(item);
    return asset && measurementOnlyOverview(asset)
      ? asset.equipmentType || 'Measurements'
      : asset?.machineState?.value || 'No state data';
  }
  fresh(item: FloorItem) {
    const ts = this.machine(item)?.machineState?.timestamp;
    return !!ts && ts <= this.now() + 60000 && this.now() - ts <= 180000;
  }
  labelColor(item: FloorItem) {
    const state = this.state(item);
    return state === 'IDLE'
      ? 'var(--tx-floor-idle-label)'
      : ['RUNNING', 'STOPPED', 'SETUP', 'FAULT'].includes(state)
        ? 'var(--tx-floor-label)'
        : 'var(--tx-tile-unknown-text)';
  }
  color(item: FloorItem) {
    const state = this.state(item);
    return ['RUNNING', 'IDLE', 'STOPPED', 'SETUP', 'FAULT'].includes(state)
      ? `var(--tx-floor-${state.toLowerCase()}-header)`
      : 'var(--tx-floor-unknown-header)';
  }
}
