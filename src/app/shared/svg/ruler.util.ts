/* Reused from TwynIX Studio screen/utils/ruler.util.ts. */
export type RulerOrientation = 'top' | 'left';

export interface RulerOptions {
  width: number;
  height?: number; // thickness of rulers in px (top) / width for left
  bg?: string; // background fill
  stroke?: string; // tick color
  text?: string; // label color
  fontSize?: number; // px
  majorPx?: number; // desired px spacing for major ticks (we'll pick a nice step near this)
  minorDiv?: number; // how many minors in one major
}

const DEFAULTS: Required<RulerOptions> = {
  height: 20,
  bg: '#f8fafc',
  stroke: '#c7d0d9',
  text: '#64748b',
  fontSize: 9,
  majorPx: 80,
  minorDiv: 10,
  width: 20,
};

function svg<K extends keyof SVGElementTagNameMap>(tag: K) {
  return document.createElementNS('http://www.w3.org/2000/svg', tag);
}

/** Compute a "nice" step (1,2,5 × 10^n) so that ~majorPx apart in screen space */
function chooseNiceStep(zoom: number, majorPx: number): number {
  // we want: step_docUnits * zoom ~ majorPx
  const targetDoc = majorPx / Math.max(zoom, 1e-9);
  const pow10 = Math.pow(10, Math.floor(Math.log10(targetDoc)));
  const cands = [1, 2, 5].map((c) => c * pow10);
  // pick the one whose projected px is closest to majorPx
  let best = cands[0],
    bestErr = Math.abs(best * zoom - majorPx);
  for (const s of cands) {
    const err = Math.abs(s * zoom - majorPx);
    if (err < bestErr) {
      best = s;
      bestErr = err;
    }
  }
  return best;
}

/** Make (or reuse) a ruler group under the root <svg> (not under #viewport) */
export function ensureRulerLayer(root: SVGSVGElement, id: string): SVGGElement {
  let g = root.querySelector<SVGGElement>(`#${id}`);
  if (!g) {
    g = svg('g');
    g.setAttribute('id', id);
    g.setAttribute('pointer-events', 'none');
    root.appendChild(g);
  }
  return g;
}

/** Clear a group */
function clear(g: SVGGElement) {
  while (g.firstChild) g.removeChild(g.firstChild);
}

/**
 * Draw one ruler.
 * pageW/pageH: document size (your screen/page size in SVG units)
 * zoom/panX/panY: your current viewport transform
 * rootW/rootH: current visible viewport size in CSS px (svg client box)
 * orientation: 'top' or 'left'
 */
export function drawRuler(
  root: SVGSVGElement,
  g: SVGGElement,
  opts: Partial<RulerOptions>,
  dims: {
    pageW: number;
    pageH: number;
    zoom: number;
    panX: number;
    panY: number;
    rootW: number;
    rootH: number;
  },
  orientation: RulerOrientation,
) {
  const o: Required<RulerOptions> = { ...DEFAULTS, ...opts };
  const leftRailW = o.width ?? o.height;

  const { zoom, panX, panY, rootW, rootH } = dims;

  clear(g);
  if (
    ![zoom, panX, panY, rootW, rootH].every(Number.isFinite) ||
    zoom <= 0 ||
    rootW <= 0 ||
    rootH <= 0
  )
    return;

  // Background bar (fixed in screen coords)
  const bg = svg('rect');
  if (orientation === 'top') {
    bg.setAttribute('x', '0');
    bg.setAttribute('y', '0');
    bg.setAttribute('width', String(rootW));
    bg.setAttribute('height', String(o.height));
  } else {
    bg.setAttribute('x', '0');
    bg.setAttribute('y', '0');
    bg.setAttribute('width', String(leftRailW));
    bg.setAttribute('height', String(rootH));
  }
  bg.setAttribute('fill', o.bg);
  g.appendChild(bg);

  // Corner square where rulers meet (only from top ruler)
  if (orientation === 'top') {
    const corner = svg('rect');
    corner.setAttribute('x', String(-leftRailW));
    corner.setAttribute('y', '0');
    corner.setAttribute('width', String(leftRailW));
    corner.setAttribute('height', String(o.height));
    corner.setAttribute('fill', o.bg);
    corner.setAttribute('stroke', o.stroke);
    corner.setAttribute('stroke-width', '1');
    g.appendChild(corner);
  }

  // Steps in document units so that major ticks are ~majorPx apart on screen
  const majorStepDoc = chooseNiceStep(zoom, o.majorPx);
  const minorStepDoc = majorStepDoc / Math.max(1, o.minorDiv);

  if (orientation === 'top') {
    // Visible doc X at left/right edges
    const docX0 = -panX / zoom;
    const docX1 = (rootW - panX) / zoom;

    // Major ticks + labels
    const startMajor = Math.floor(docX0 / majorStepDoc) * majorStepDoc;
    const endMajor = Math.ceil(docX1 / majorStepDoc) * majorStepDoc;

    for (let v = startMajor; v <= endMajor; v += majorStepDoc) {
      const px = panX + v * zoom;
      if (px < 0) continue;

      const line = svg('line');
      line.setAttribute('x1', String(px));
      line.setAttribute('y1', '0');
      line.setAttribute('x2', String(px));
      line.setAttribute('y2', String(o.height));
      line.setAttribute('stroke', o.stroke);
      line.setAttribute('stroke-width', '1');
      g.appendChild(line);

      const label = svg('text');
      label.setAttribute('x', String(px + 2));
      label.setAttribute('y', String(o.fontSize + 2));
      label.setAttribute('fill', o.text);
      label.setAttribute('font-size', String(o.fontSize));
      label.textContent = Math.round(v).toString();
      g.appendChild(label);
    }

    // Minor ticks
    const startMinor = Math.floor(docX0 / minorStepDoc) * minorStepDoc;
    const endMinor = Math.ceil(docX1 / minorStepDoc) * minorStepDoc;
    for (let v = startMinor; v <= endMinor; v += minorStepDoc) {
      if (Math.abs(v / majorStepDoc - Math.round(v / majorStepDoc)) < 1e-6) continue;
      const px = panX + v * zoom;
      if (px < 0) continue;

      const line = svg('line');
      line.setAttribute('x1', String(px));
      line.setAttribute('y1', String(o.height * 0.5));
      line.setAttribute('x2', String(px));
      line.setAttribute('y2', String(o.height));
      line.setAttribute('stroke', o.stroke);
      line.setAttribute('stroke-width', '1');
      g.appendChild(line);
    }
  } else {
    // LEFT (vertical) ruler
    const docY0 = -panY / zoom;
    const docY1 = (rootH - panY) / zoom;

    const startMajor = Math.floor(docY0 / majorStepDoc) * majorStepDoc;
    const endMajor = Math.ceil(docY1 / majorStepDoc) * majorStepDoc;

    // how much we inset the numbers from the right edge of the left rail
    const labelPad = Math.max(8, Math.round(o.fontSize * 1.3)); // ⬅️ more padding for visibility
    for (let v = startMajor; v <= endMajor; v += majorStepDoc) {
      const py = panY + v * zoom;
      if (py < o.height) continue; // keep top-left corner area clean

      // major tick
      const line = svg('line');
      line.setAttribute('x1', '0');
      line.setAttribute('y1', String(py));
      line.setAttribute('x2', String(leftRailW - 0.5));
      line.setAttribute('y2', String(py));
      line.setAttribute('stroke', o.stroke);
      line.setAttribute('stroke-width', '1');
      g.appendChild(line);

      // rotated label; moved further right inside the rail & outlined for contrast
      const lx = leftRailW - labelPad; // ⬅️ pull text away from the inner edge
      const ly = py;

      const label = svg('text');
      label.setAttribute('x', String(lx));
      label.setAttribute('y', String(ly));
      label.setAttribute('fill', o.text);
      label.setAttribute('font-size', String(o.fontSize));
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('dominant-baseline', 'middle');
      label.setAttribute('transform', `rotate(-90 ${lx} ${ly})`);

      label.textContent = Math.round(v).toString();
      g.appendChild(label);
    }

    // minor ticks (kept)
    const startMinor = Math.floor(docY0 / minorStepDoc) * minorStepDoc;
    const endMinor = Math.ceil(docY1 / minorStepDoc) * minorStepDoc;
    for (let v = startMinor; v <= endMinor; v += minorStepDoc) {
      if (Math.abs(v / majorStepDoc - Math.round(v / majorStepDoc)) < 1e-6) continue;
      const py = panY + v * zoom;
      if (py < o.height) continue;

      const line = svg('line');
      // start a bit further in so they don’t visually collide with labels
      line.setAttribute('x1', String(leftRailW * 0.6));
      line.setAttribute('y1', String(py));
      line.setAttribute('x2', String(leftRailW - 1));
      line.setAttribute('y2', String(py));
      line.setAttribute('stroke', o.stroke);
      line.setAttribute('stroke-width', '1');
      g.appendChild(line);
    }
  }
}

// ruler.util.ts
export function setRulersVisible(
  top: SVGGElement | null,
  left: SVGGElement | null,
  visible: boolean,
) {
  [top, left].forEach((g) => {
    if (!g) return;
    g.setAttribute('display', visible ? 'inline' : 'none'); // << key change
    g.style.pointerEvents = 'none';
    g.removeAttribute('visibility'); // avoid conflicts
  });
}
