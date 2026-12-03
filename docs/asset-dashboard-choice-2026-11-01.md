# Explicit asset dashboard choice

The asset editor now contains a Dashboard section for selecting a saved asset-owned or Site dashboard, or None. The selection has independent Save/Discard actions and participates in the editor’s unsaved-change guard. Dashboard layouts remain in the main dashboard editor.

`presentation.launchDashboard` is an optional versioned navigation reference (`schemaVersion: 1`, `ownerType`, native `ownerId`, `dashboardId`). Explicit null means None. An absent field preserves an existing saved custom destination for compatibility; automatic overviews are no longer implicit asset-click destinations. New assets start with None. Existing dashboard definitions, native ownership, default metadata and explicit legacy automatic routes are retained. Portable machine templates do not inherit the new instance reference.

The save uses the existing presentation-only API with optimistic concurrency and readback verification. Asset details, measurements and capabilities are not replaced by the picker. A reference never rebinds dashboard data or grants access. The destination passes its normal native and viewer-assignment checks. Missing selected dashboards fail visibly instead of falling back to another view.

The dashboard catalogue now lists saved dashboards only, independent of Location and legacy related-asset query filters. Caller visibility rules still apply. Each editable row links directly to the main editor. Asset dashboard management no longer offers competing default controls.

Validation: production Angular build passed (existing budget/CommonJS warnings); 354 contract tests passed, including new link validation, serialization, compatibility, explicit None and strict Factory parser coverage. Browser verified the saved-dashboard catalogue, direct Edit navigation, Dashboard section URL, both source-owner choices, dirty/discard behavior and no-selection empty state. Browser checks did not save a new launch choice to live assets; live persistence of a newly selected link remains to be confirmed after the owner chooses one.
