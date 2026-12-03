import type { GridsterConfig } from 'angular-gridster2';
import { DASHBOARD_COLUMNS } from '../model/dashboard-layout.js';

/** Shared geometry in read and edit mode. Recalculate when the editor panel changes width. */
export function dashboardGridOptions(editing: boolean): GridsterConfig {
  let observer: ResizeObserver | undefined;
  let resizeFrame: number | undefined;
  return {
    gridType: 'verticalFixed',
    fixedRowHeight: 44,
    setGridSize: true,
    minCols: DASHBOARD_COLUMNS,
    maxCols: DASHBOARD_COLUMNS,
    minRows: editing ? 12 : 2,
    maxRows: 2000,
    defaultItemCols: 12,
    defaultItemRows: 4,
    minItemCols: 4,
    minItemRows: editing ? 4 : 2,
    margin: 12,
    outerMargin: false,
    mobileBreakpoint: 560,
    keepFixedHeightInMobile: true,
    compactType: 'none',
    pushItems: editing,
    draggable: {
      enabled: editing,
      ignoreContent: false,
      ignoreContentClass: 'widget-actions',
      dragHandleClass: 'drag-handle',
    },
    resizable: { enabled: editing },
    displayGrid: editing ? 'onDrag&Resize' : 'none',
    initCallback: (grid, api) => {
      let width = -1;
      observer = new ResizeObserver(([entry]) => {
        if (entry && entry.contentRect.width !== width) {
          width = entry.contentRect.width;
          if (resizeFrame !== undefined) cancelAnimationFrame(resizeFrame);
          resizeFrame = requestAnimationFrame(() => {
            resizeFrame = undefined;
            api.resize();
          });
        }
      });
      observer.observe(grid.el);
    },
    destroyCallback: () => {
      observer?.disconnect();
      if (resizeFrame !== undefined) cancelAnimationFrame(resizeFrame);
    },
  };
}
