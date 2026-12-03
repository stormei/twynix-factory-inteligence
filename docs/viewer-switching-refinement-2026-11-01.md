# Viewer switching refinement — 2026-11-01

The review found three repeated decisions: opening a selector for two dashboard choices,
opening a full asset dialog for three assigned assets, and showing location/search controls
beside a small flat viewer list. Keep Operations / Reports / Setup and the existing storage,
permissions, defaults and read URLs; refine the shared presentation instead.

## Changes

- Viewer view sets with two to four choices use one-click, flat navigation buttons. One view
  is a quiet current-view label. Larger sets retain the selector. All views uses the existing
  authorized catalogue. Engineering retains the existing compact View selector.
- The viewer asset heading opens a Material menu of the existing caller-authorized equipment
  metadata, additionally filtered by the current assignments. Mark the current asset. Bound
  the menu to twelve entries and retain the existing search dialog for large or unavailable
  inventories. The current asset remains in the bounded menu even beyond the first twelve.
- Recheck membership on selection. Switching assets opens the existing saved default; no
  dashboard identifier, layout, scope or default is rewritten. Existing route/draft guards remain.
- Remove the separate two-row asset-count request. Menu/count presentation reuses the existing
  metadata directory, with no telemetry cache or additional realtime subscription.
- Small flat viewer trees omit location reset and search; search remains available above six
  assets. Actual Site/Area hierarchy navigation remains unchanged. Asset errors offer My equipment.
- Tighten viewer header/view-row spacing, preserve light/dark tokens, keep mobile browse control
  accessible by name, and explicitly restore asset-trigger focus after menu dismissal.
- Fixed a metadata race found during testing: a concurrent assignment refresh's loading flag
  could empty an otherwise authorized tree. Apply the successful assignment read captured for
  that hierarchy request; the existing generation/caller checks still reject account changes.
  No failed assignment read falls back to a broader profile in this operation.

## Verification

Production build passes with existing warnings and all 348 contract/model checks pass. No native
asset, dashboard, default, connection, assignment or grant was written during live verification.

- Management: M12 Cameras → Overview in one click; compact asset menu contains exactly M10/M11/M12;
  M11 selection opens its overview; returning to M12 opens the saved Cameras default.
- Escape closes the menu and returns DOM focus to the asset-heading trigger.
- Narrow 390px viewport: dashboard buttons work directly; navigation starts collapsed after sign-in;
  controls fit without a full asset modal. Reset the viewport after checking.
- M10: native tree and catalogue contain only M10; static asset title, single Overview label and
  All views. Catalogue → asset and repeated profile reads no longer empty the assigned tree.
- M10 direct M11 bookmark remains Asset not found. My equipment recovers to M10's existing default.
- Existing source-denied widgets remain explicit. No source grant was broadened to improve appearance.

Evidence: `output/viewer-switching/assigned-menu.png`, `mobile.png` and `single-asset.png`.
Large-list/menu bounding and explicit-profile exclusions retain the existing native/profile model;
a live twelve-plus-assigned-asset deployment and full assistive-technology audit remain unverified.

Final recheck after the hierarchy-race fix: M10's catalogue and tree both contained only M10;
opening its overview retained the one-row tree. The foreign M11 bookmark stayed denied, and
My equipment returned to M10. Administrator sign-in was restored after verification.
