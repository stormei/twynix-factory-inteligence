# SVG factory floor layouts

Overview offers Tiles and Floor layout views. Floor layout is a native SVG canvas, with an explicit tenant-admin edit mode. Drag authorized machines from the palette (or click to place), draw rectangular areas and walls, add text labels, resize objects, edit their properties, and use zoom, pan, grid snapping and undo/redo. Read-mode machine markers open the machine's default dashboard. Overview filters dim markers without moving them.

## Storage and authority

A versioned `floorPlan` JSON attribute is saved in `SERVER_SCOPE` on a native ThingsBoard `FACTORY` asset through the existing TwynIX API routes. A factory can be created from the editor when none exists. Layout membership is presentation metadata: it does not create or change equipment hierarchy, ownership, Contains relations, machine models, state calculations or telemetry. One layout per FACTORY is supported initially.

Machine references use asset UUIDs; each machine can appear once per layout. Names and canonical operational states come from the same authorized grouped realtime feed as tile Overview. Saved marker colors do not replace reported machine state. A clock and source timestamp distinguish last-known data from fresh data. Missing or inaccessible references display an unavailable placeholder. No additional per-machine sockets, state engine or telemetry cache is introduced.

## Validation and recovery

The schema permits only machine, area, wall and label objects: at most 500 objects and 180000 UTF-8 bytes, dimensions from 400 × 300 to 10000 × 10000, finite coordinates inside the canvas, unique UUIDs and plain-text labels up to 120 characters. Colors are hexadecimal literals. Arbitrary SVG/HTML imports and executable markup are not supported.

Drafts remain in memory until Save layout. Cancel, view changes and route changes protect unsaved changes. Failed saves retain the draft. Writes compare the loaded revision/content first, then verify the native attribute by readback. This detects changes already present at save time and mismatched readback, but is not atomic compare-and-swap: simultaneous administrators can still race. Use one editor at a time for the POC; a proxy-guarded revision endpoint is required before claiming concurrent editing support.

## Verification

Production Angular build and all 156 contract tests pass. The floor-layout tests validate schema roundtrip, bounds, duplicate machine placement, snapping/clamping and plain-text labels. Browser verification covers palette drag/drop, marker repositioning, drawing snapped areas and protected draft cancellation. Live native attribute save/readback and refresh/reopen were verified, as was navigation from a floor marker to the machine default dashboard. Temporary verification placements were removed and the blank layout saved afterward. A `Shop floor` FACTORY asset was created for setup. See the implementation-plan checkpoint.

## Measurement widgets and graphics (2026-10-04)

The Widget action adds values, dial/ring/linear gauges or trends. Select an authorized machine and one of its configured measurements; gauges/trends require numeric definitions. Widgets store only MACHINE/measurement IDs and presentation geometry/title/color. Units, precision and ranges are resolved from the saved machine model. The ECharts renderer is shared with machine dashboards. Current values are grouped on one view-scoped telemetry socket across source entities, with unique machine/signal aliases and timestamp ordering. Visible bounds and document/canvas visibility govern subscriptions and chart mounting. Trend history remains bounded and independent of current machine state.

Bitmap uploads accept PNG, JPEG or WebP up to 10 MB and 25 megapixels. The browser downsizes to at most 1400 pixels on the longest edge, encodes WebP under 100000 data-URL characters, and stores the resulting raster in the existing 180000-byte layout budget. Some detailed images need further resizing. No SVG imports, remote URLs or camera credentials are accepted. Images render beneath other floor objects, with contain/cover fit. Stored graphics are shared with authorized readers of the FACTORY asset; there is no separate image service.

Build and all 158 tests pass. Browser verification confirmed live ring-gauge/value agreement, inherited unit/precision, native gauge body drag/resize, bitmap upload and fit controls. Test widgets/graphics were discarded; the user's Hall C layout was preserved. New object serialization is covered by schema tests; the existing native save/readback transport is reused.
