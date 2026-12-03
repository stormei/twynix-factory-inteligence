# Engineer workflow refinement

## Scope

Presentation and local navigation only. Native authorization, asset schemas, dashboard storage,
defaults and existing section persistence remain unchanged. No live configuration was saved.

## Changes

- Shared editor header identifies the editing context, owner and editable dashboard name.
- Clean editors use Done; unsaved editors use Cancel with the existing discard guard.
- Asset configuration retains independent section save/discard actions and offers View asset.
- Asset dashboard editing offers View live; existing leave guards protect drafts.
- Dashboard name validation is inline and prevents an empty-name save.
- Setup heading and section navigation share one row; redundant editor breadcrumbs are removed.
- Engineering catalogue separates View and Defaults & more from the editor name link.
- Dashboard editing returns to its originating Setup or dashboard-management list.
- Fixed a collapsed-palette grid bug that placed the dashboard canvas in a zero-width column.

## Verification

Production build and 349 contract tests passed. New return-target coverage checks the exact local
management path and rejects editor loops. Browser checks used the native Engineer account:

- Setup Equipment and Views, asset configuration and existing asset/Site dashboard editors load.
- Temporary asset-detail and dashboard-name drafts trigger one discard dialog on exit.
- Stay retains the draft; Leave without saving returns to the original Setup section.
- Empty dashboard name shows inline validation and disables Save; Undo restores the original.
- Done from an asset dashboard opened through Defaults & more returns to that management list.
- Saved Cameras dashboard name, four widgets and Default indicator remain after discarding drafts.
- Expanded and collapsed widget palettes retain a visible canvas.
- At 390px the shared header and toolbar wrap; editing controls remain available. Viewport reset.
- Clean View live opens the exact existing custom dashboard. Administrator session restored.

No native create/update/delete/default-setting submission was exercised in these live checks.
Persistence/readback and access boundaries continue through the existing tested infrastructure.
