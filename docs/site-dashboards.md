# Site dashboards

Approved 2026-10-08. This extends monitoring to Site-owned views without a new dashboard asset, presentation database or calculation engine.

Open **Dashboards** in the top navigation. A caller-readable native FACTORY is required. With none, administrators can use Create site through the existing location dialog; other accounts receive a setup/access empty state. Existing asset monitoring is not blocked. Select the Site, then one of its dashboards. An explicit missing Site or dashboard never falls back silently.

The read-only Site overview is generated locally as presentation only. It shows native reported asset state, individually validated current-day availability and server-produced downtime durations. There is no average fleet availability or frontend duration integration. Unknown, stale, incomplete and missing results remain explicit. Native Contains descendants restrict membership; configured external equipmentContext labels do not silently create containment.

## Storage and editing

Only the existing Site's SERVER_SCOPE presentation attribute is written, preserving every other presentation field:

```
presentation.siteDashboards = {
  schemaVersion: 1,
  dashboards: [{ id, name, schemaVersion: 1, widgets: [...] }],
  defaultDashboardId: '__automatic' | custom-dashboard-id
}
```

The automatic view consumes no persisted dashboard definition. Custom views consume no extra ThingsBoard assets. Native Site/Area containers still consume their normal asset quota. MACHINE dashboard definitions and bindings are unchanged.

The editor reuses Angular Gridster2 geometry/options, TwynIX toolbar, existing modal patterns, numeric ECharts widgets, availability component and camera viewer. It provides a collapsible palette, draggable/resizable widgets, keyboard movement, confirmed removal and an overlay properties panel. Read mode never exposes engineering controls to viewers. Editor previews make no source requests or live subscriptions.

Widgets bind assetId + measurementId, or assetId + cameraId, selected from that asset's saved registrations. Unit, precision, range and camera configuration remain inherited. Widgets may optionally override gauge bounds and appearance. Site status, availability and downtime summaries use one grouped native Entity Data subscription. Configured measurement widgets use one grouped telemetry connection across their resolved entities; source/key aliases update together and reject old timestamps. Historical charts reuse bounded/cancellable ThingsBoard queries independently of current readings. All subscriptions/timers are destroyed with the workspace and stopped during preview editing.

## Authorization and limits

Site reads and edits use the caller's native token through existing TwynIX routes. Editing requires native WRITE_ATTRIBUTES on the FACTORY, independently of app-settings access. Each referenced asset must be a native MACHINE descendant and caller-readable; registered raw source, Entity View and camera reads retain independent native authorization. Existing viewer asset assignments also restrict source rendering. Site access and presentation assignment never expand grants. No live roles or assignments are changed by this feature.

Twenty custom dashboards per Site, fifty widgets per dashboard, a 24-column nonoverlapping layout and a 180,000-byte serialized presentation cap. Preflight compares the exact expected presentation, verifies native Site and current membership, reloads bound saved models, validates bindings, writes presentation only and reads it back. Failure retains the draft. Concurrent-editor protection is optimistic, not an atomic native CAS transaction; use one editor in the POC.

## Validation

Production build and model suite pass (268 tests at initial acceptance). New tests cover mandatory Site, nested containment, automatic view, preserved measurement references, inherited defaults, inaccessible/outside assets, unregistered sources, incompatible numeric/state/camera bindings, defaults/names, geometry and storage limits.

Live acceptance uses the existing Shop floor Site. Its current native containment has no assigned machines; the workspace correctly reports this and offers Assign assets to administrators, without moving equipment automatically. Workshop monitoring was created using existing Site presentation, saved with readback and reopened. Multi-asset live bindings require assigning real machines to the Site and verifying authorized/denied raw sources; synthetic model tests are not that deployment acceptance. No additional native dashboard asset or source grant was created.

Additional live acceptance: engineer@brunvoll.no saved a widget title through native Site
permission with successful readback, without App settings access. m10@brunvoll.no has no
native Site access and received the setup/access state with no create/edit controls.
A stale administrator draft was rejected after the engineer's save; its changes remained
in the editor and no native overwrite occurred. Reload/Cancel rereads the persisted Site.
Read-only Site browsing with an account granted Site READ, real cross-asset sources, camera
source denials and Site assignment remain deployment acceptance gates. No grants were expanded.

Default selection was saved and read back, then the original automatic default was
restored. Keyboard positioning marks/reverts layout drafts; property controls restore focus
to their trigger. The inspector leaves canvas width unchanged. Palette width was verified
at the actual browser viewport after applying the shared builder's max-width constraint.
Sticky editor commands remain available for long dashboards. The existing Site stays
configured, and its current lack of native MACHINE placement remains explicit.


## Unified library and scoped dashboards — 2026-11-01

`/dashboards` now opens the unified library, including existing asset dashboards and Site-owned
generic dashboards. Existing `/dashboards/:siteId/:dashboardId` and asset deep links remain.
New dashboard requires a writable configured Site. The creation modal supports Entire site,
Area and Selected assets (including one asset); ownership remains on the Site in every case.
Search, favorites and the shared location selector provide discovery without retargeting widgets.

New definitions use dashboard `schemaVersion: 2` plus `scope`:

```json
{"kind":"site"}
{"kind":"area","areaId":"native-area-uuid"}
{"kind":"assets","assetIds":["native-machine-uuid"]}
```

The collection schema stays at version 1. Existing version-1 dashboards keep entire-Site scope
and are not rewritten merely by listing them. An older reader rejects version-2 definitions;
retain version-2 support on rollback. Membership, source registration and native permissions are
rechecked before saving. Changing scope rejects widgets outside the new scope. Creation handoff
is one-use, in-memory and caller-bound; opening the modal or editor does not persist a dashboard.

The library reads paged presentation metadata through native Entity Data queries, without loading
telemetry or full machine models. Absent query attributes may be empty strings and are treated
as absent presentation. Invalid saved configuration remains an explicit failure. Favorites store
only dashboard references locally per account/connection and never grant access.

## Separate engineering workspace — 2026-11-01

Asset configuration no longer embeds a dashboard manager or layout builder. The dashboard
library offers Manage for existing asset-associated dashboards at `/dashboards/assets/:assetId`;
layout editing uses `/dashboards/assets/:assetId/:dashboardId/edit`. Old editor bookmarks redirect.
No saved definition, default or assignment is migrated or rewritten by navigating these pages.
Existing asset storage remains compatible; new generic dashboards remain Site-owned.

The shared asset Dashboards menu includes existing permitted asset views plus Site dashboards
whose validated native scope includes the asset. All linked dashboards opens an asset-filtered
library. Native reads and existing viewer assignments continue to apply; links grant nothing.

## Custom-only discovery — 2026-11-01

The library and Related dashboards menu now omit automatic projections. Existing Asset/Site
automatic routes and saved defaults remain valid. Scope replaces the separate Belongs to column
with readable data context. The Asset overview monitoring tab explicitly opens `__automatic`
when permitted, rather than accidentally restoring the selected custom view. Explicit custom and
viewer-assigned landing defaults are preserved. There is no data rewrite or permission expansion.
