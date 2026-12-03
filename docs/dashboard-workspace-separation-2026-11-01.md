# Dashboard engineering separated from asset configuration

Approved 2026-11-01. Asset configuration retains properties, identification/nameplate,
measurements, cameras, state mapping and production calendar. Dashboard definitions and
engineering controls no longer appear in its property tree or embedded workspace. Setup checks
cover asset configuration rather than requiring dashboard engineering to commission an asset.

Existing asset-associated dashboards are managed at `/dashboards/assets/:assetId` and edited
at `/dashboards/assets/:assetId/:dashboardId/edit`. Creation, copying, default selection and
confirmed removal reuse existing dialogs and layouts. The existing Gridster builder is reused.
No native asset, definition, ID, binding, viewer assignment or default is migrated on navigation.
Existing MACHINE presentation storage is retained for compatibility. New generic dashboards
continue to use existing Site presentation storage, consuming no additional dashboard assets.

The shared monitoring Dashboards menu lists permitted asset views and relevant Site views
resolved from validated native containment and explicit dashboard scopes. Viewer assignments and
source authorization remain enforced. All linked dashboards filters the first-class library;
Manage dashboards is restricted to authorized engineers. Old editor routes and dashboard-tab
bookmarks redirect to the separate workspace, preserving create intent.

Dashboard changes now write presentation only. The API reloads the current asset, rejects a
changed expected presentation, validates the proposed presentation against current registered
sources, writes only that attribute and verifies readback. It does not rewrite identity,
measurements, capabilities, calendar or native fields. Single-editor optimistic checks remain;
there is no atomic native CAS or multi-writer guarantee.

## Verification

- Production build passes, with pre-existing bundle/style/CommonJS and template warnings.
- 336 contract/model tests pass, including new preservation/default fallback and linked scope tests.
- Live administrator: M10 property tree contains no dashboard node, while its properties and
  capabilities remain available. Its monitoring menu includes Asset overview and Site overview/BMo.
- Manage dashboards opens under the Dashboards destination; old `edit?tab=dashboards` redirects.
- M12's existing Cameras dashboard remains its default with four saved widgets. Its standalone
  editor loads those widgets, and cancelling a changed draft confirms discard and returns to
  management with the original name/default intact.
- No live dashboard creation, update, deletion, default change or role/grant modification was
  performed. Presentation-only write integration and restricted-account live checks remain
  deployment acceptance, rather than being inferred from build/model tests.
