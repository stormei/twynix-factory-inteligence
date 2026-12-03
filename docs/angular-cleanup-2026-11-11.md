# Asset editor cleanup — 2026-11-11

The user requested regression tests before splitting the asset editor, with design, native
permissions and saved data preserved. The existing master architecture and UX contracts apply.

## Test commands

- `npm test`: the existing contract suite followed by Angular interaction/HTTP tests.
- `npm run test:contracts`: the original TypeScript/model suite.
- `npm run test:ui`: Angular CLI unit-test builder with Vitest and jsdom, once without watch.

Uses Angular's supported test builder; no live credentials, browser storage or native writes are
needed by these tests. TestBed HTTP tests intercept all tested API requests. Router tests use
fixtures and the actual edit/configuration/leave guards. The orchestration harness renders the real
Details and Image sections while excluding unrelated native provisioning/chart/camera children.
These tests are not a claim of end-to-end deployed ThingsBoard authorization or visual compliance.

## Regression coverage

The initial ten tests passed before extraction. Fifteen Angular tests now cover:

- Native update metadata preservation and complete attribute payloads.
- No confirmed success before save readback; attribute failures remain failures.
- Retaining a created asset after ambiguous verification, rather than deleting written data.
- Presentation-only image writes and rejection of stale presentation before writing.
- Identity save and return to the original report destination.
- Failed-save draft retention, Stay/Leave behavior and blocking navigation during saving.
- Actual native-grant edit/configuration route guards.
- Projected image draft visibility to the parent guard, and independent image/identity saves.
- The extracted typed identity form, required-field feedback, location permission and monitoring lock.
- Typed attribute rendering/events, selected rows and busy controls.
- Camera usage protection, save/discard eligibility and inactive-preview behavior.

## Structural changes

- `AssetDetailsSection` renders identification, starter choices, equipment details and external IDs.
  The projected image editor remains declared by the parent, so existing child draft queries still
  work. Both components use the original FormGroup instance.
- `createAssetDetailsForm` extracts the existing field definitions/defaults/validators verbatim.
- `AssetCamerasSection` renders registration/preview/actions through typed inputs and outputs;
  original parent mutation, confirmation and persistence methods remain authoritative.
- `AssetAttributesSection` renders existing typed values and emits edits to the unchanged parent
  validation and mutation handlers.
- Section styles retain the original declarations and responsive rules. Removed relocated selectors
  from the parent; no global encapsulation bypass or redesign was introduced.

Parent template reduced from 817 to 523 lines. Parent TypeScript reduced from 1,391 to 1,343 lines;
it still intentionally owns save orchestration and shared drafts. Measurement/state/calendar
controllers remain future focused extraction candidates. Compiled parent stylesheet reduced from
7.09 KB to 5.57 KB; existing bundle/other style/CommonJS warnings remain.

## Verification

373 contract tests and 15 Angular tests pass. Production build passes after final style cleanup.
Live administrator verification on Maskinsenter M12 covered rendered details, empty Cameras and
Attributes sections, retaining an unsaved identity draft across section navigation, Stay, restoring
the original field and returning to the exact original saved dashboard. No native save, grant,
relation, telemetry or dashboard-definition change was performed. Existing in-memory authentication
required sign-in after development reload. Screenshot: `output/asset-editor-cleanup-2026-11-11.jpg`.

Live creation/failure writes and all-account revalidation were not repeated: HTTP/router fixtures
cover the relevant request and permission behavior without modifying deployed data. No schema or
persistence/API migration is part of this cleanup.

## Measurements follow-up — 2026-11-11

Added five regression tests against the original measurement controller before extraction. They
passed before production changes: saving only the selected measurement while retaining identity
and other measurement drafts; failed-save draft/leave protection; unresolved-unit/name/range
validation; duplicate source rejection and asset-local entity omission; administrator-only alarm
configuration and its dirty-draft restriction.

Extracted `AssetMeasurementsSection` with typed signal inputs and outputs. It renders the original
measurement form, QUDT field, source preview and conditional actions. The parent retains all draft
state, save/discard/removal confirmation, validation, source uniqueness, native persistence and
permission decisions. The child exposes `resetQuantityDraft()` so the parent's Discard still clears
unresolved QUDT text after encapsulation. The preview remains mounted only for an active measurement
section; its existing subscription lifecycle is unchanged. Section saves/footer stay in the parent.

Added eight post-extraction interaction/regression tests covering field forwarding without input
mutation, numeric/admin-only controls, preview activation/bindings, disabled and invalid controls,
Trends/removal menu events, empty state, local removal of an unsaved measurement, and the real
parent/child unit-draft reset, save and route-guard integration. Only the network-backed preview
is replaced in presentation tests; the actual QUDT field is exercised using a fixture catalogue.
The jsdom-only scroll stub keeps the existing selection/focus path active without changing browser
code. No deployed writes or permission changes are performed by the test suite.

The original measurement markup matches after input/event renaming and whitespace normalization.
Its existing style declarations and breakpoints were moved into the child, using the shared section
foundation and `display: contents`; outer tab geometry remains in the parent. Parent template reduced
from 523 to 325 lines; compiled parent stylesheet from 5.57 KB to 4.11 KB. Parent TypeScript changes
are limited to component imports and delegating the existing QUDT reset query.

Verification: 373 contract tests plus 28 Angular tests pass (401 total); production build passes
with existing bundle/style/CommonJS warnings. Live visual verification could not proceed: the
running application was signed out after development reload and rejected the available credentials.
No live asset, dashboard, telemetry, relationship or grant was saved. Browser layout and deployed
source-preview acceptance remain unverified in this follow-up; automated tests do not establish
live-service authorization.

## Live measurements verification and recovery fix — 2026-11-11

With the user signed in as tenant administrator, verified M12's spindleSpeed and powerKw editor:
name/description drafts survive switching between measurements; Stay blocks Reports navigation;
Discard restores the original name, description and QUDT unit; unresolved units disable Save.
A temporary description was saved, confirmed by native success feedback, reopened after Done and
read back from the service. The original description `test` was then restored and saved, with the
original name, unit, precision, range and source binding retained. Done returns to the exact
original dashboard/timeline URL. Cancel → Leave without saving abandons a later name-only draft.
No source telemetry, calculation, permission, dashboard or relation was edited.

Live validation revealed that rejected decimal text (11) left the footer saying No changes with
no Discard action. The display error protected saving/navigation, but the rejected text never
entered the model, so normal unchanged value bindings could not reset it. Added a failing rendered
regression before the fix. The existing footer now offers Discard for display errors as well as
changed metadata/unresolved units. The child resets those native display input values from the
saved definition through Angular's renderer, alongside the existing QUDT reset; no second model or
persistence path is introduced. Layout, labels, permission checks and styling are unchanged.
Added a parent/child regression for rejected-decimal save prevention, guard protection and clean
navigation after Discard. All 373 contract + 30 Angular tests pass (403 total), and the production
build passes with existing warnings.

After the user signed in again, verified the fix live: decimal 11 shows Unsaved changes and
Discard, keeps Save disabled, and Discard restores 0, clears the error and returns to No changes.
Also checked invalid minimum/maximum and incomplete operating-band recovery, a temporary valid
QUDT selection followed by Discard restoring rev/min and Rotational Frequency, and View trends →
Return to measurement preserving the selected measurement and original dashboard return URL.
The reopened measurement retained the original saved description, binding, range and precision.
The final editor has no pending draft and its captured console has no errors. Screenshot:
`output/measurements-editor-verified-2026-11-11.jpg`. Live checks used the tenant administrator;
restricted-account behavior remains covered by the existing guard tests, without changing grants.

## State monitoring follow-up — 2026-11-11

State monitoring already had a dedicated `MachineStateMappingEditor` controller. Rather than adding
an extra wrapper, extracted its mapping-table presentation into `MachineStateMappingTable`, using
typed signal inputs/outputs. Kept the original outer values-card section in the parent so sibling
spacing and section layout remain identical. The child uses `display: contents`. Moved table styles
and its narrow-screen rule verbatim; shared the original heading declarations in one scoped SCSS
partial. Source selection, saved mapping import, native validation/testing, current-draft snapshots,
error handling and all mutations remain in the original controller. Asset save orchestration,
confirmation/guard logic, calculation generation and API paths were not modified.

Added and passed ten regression tests before extraction:

- Reopening all saved rows, source context, clean status and the existing RUNNING-only uptime display.
- Native output validation and invalidation after editing a tested draft.
- Rejecting duplicate raw values before a native test request.
- Add/remove/clear behavior and saved-fixture preservation.
- Ignoring stale test results and preserving drafts on native denial.
- Saved-mapping read error and retry.
- Untested/changed mapping save prevention and draft route protection.
- Stable derived telemetry IDs and preservation of saved settings plus unrelated editor drafts.
- Explicit partial asset/calculated-field failure with retry and no premature saved status.
- Waiting for calculated-field completion before success and clean navigation.

Added one post-extraction source-selection wiring regression: native ASSET/DEVICE source rules,
missing-sample guidance, integer sample typing and matching native test output. The rendered mapping
regressions exercise the actual extracted table through its original controller; only the external
source browser is replaced. Parent orchestration tests retain the actual mapping controller, native
route guards and mocked API outcomes while excluding unrelated rendering. Native model/script
contract tests remain unchanged. This is fixture-based verification, not deployed authorization.

All 373 contract + 41 Angular tests pass (414 total); production build and formatting checks pass.
Existing bundle/style/CommonJS warnings remain. Original table markup matches after event renaming
and whitespace normalization. State editor template reduced from 165 to 68 lines, with its stylesheet
from 301 to 126 lines plus shared heading/table styles. No TBEL, calculated-field API, model schema,
permission, route, calendar, dashboard or persisted configuration changed.

After sign-in, live M12 acceptance verified all five saved rows, source binding, RUNNING-only uptime
labels, original layout and native Test all mappings success. A temporary raw-value edit triggered
the real leave guard; Stay retained the draft. Restored its original value, added/removed one empty
row, then retested successfully. The final editor reports Saved mapping · test passed, Done and a
disabled Save button, with no pending draft and no captured console errors. No asset/calculated-field
save or telemetry/permission write was performed. Screenshot:
`output/state-monitoring-cleanup-2026-11-11.jpg`. Failure/partial-save/retry paths were exercised with
fixtures, not by changing the deployed calculation. Live checks used the administrator account;
existing native edit/configuration guard regressions remain unchanged.

## Calendar follow-up — 2026-11-11

The user explicitly requires human-maintainable code. Kept one edit/save controller rather than
introducing a new service/state layer. The existing `MachineCalendar` owns revisions/drafts, date
protection, dialogs, holidays, confirmation, optimistic expected-calendar save, failure feedback and
saved/busy outputs to the asset editor. `MachineCalendarGrid` owns only FullCalendar options,
view-local visible range, configuration-to-event rendering and explicit interaction outputs.
`MachineCalendarEntries` renders weekly patterns/date overrides and emits add/edit/remove intent.
Both child hosts use display: contents, retaining original DOM layout geometry. Their styles and
responsive rules were moved from the parent. No business rule or availability integration moved
into a rendering component. Existing entry/holiday/removal/replacement dialogs are reused.

Eight regression tests passed before extraction: saved weekly/exception rendering; completed-day
protection and future-day editor; cancelled new period; expected-calendar save/busy/readback result;
failed-save draft retention and Discard; replacement cancellation; holiday draft/no-production
semantics; and actual parent leave guard plus independent calendar save preserving identity drafts.
The latter retains the existing real calendar controller with only rendering omitted. No native
writes are used in these fixture tests.

Two further callback regressions cover FullCalendar unselect/delegation and rejected cross-date
moves, bounded event projection across every selected weekday, completed-date event editability
and busy interaction flags. The nine calendar rendering/controller tests retain real template,
forms and event options, replacing only FullCalendar's browser layout engine with a typed stub.
The stub supplies the existing component token so the actual view-query/imperative API delegation
is exercised. Existing calendar model, holiday, DST/revision and availability contract tests remain
unchanged. UI tests use Europe/Oslo and dates relative to today, without altering the system clock.

Controller reduced from 603 to 529 lines; parent template from 222 to 145; parent stylesheet from
185 to 132. Grid controller is 114 lines and list component 31 lines, with descriptive typed inputs
and outputs. No new dependency, generic component framework, persistence service or extra runtime
model was added. Availability/Generator/TBEL, model schema, native API code, routes, access checks
and saved schedules remain untouched.

Verification: 373 contract + 51 Angular tests pass (424 total). Production build passes with the
existing bundle/style/CommonJS warnings.

After sign-in, live M12 acceptance covered the seven-day saved grid, weekly pattern metadata,
empty date-override list, view switching and completed-day protection. Opened a future day's
existing editor, applied a temporary 07:00–15:30 override as a draft, reopened it through the new
list component and cancelled the dialog. Reports navigation triggered the existing unsaved-change
warning; Stay retained the draft. Discard removed it and restored the original seven 07:00–16:00
periods and original effective revision. Done is enabled with no pending draft. No calendar,
availability calculation, permission or other native configuration was saved.

The live console recorded two FullCalendar ResizeObserver loop/undelivered-notification warnings
on calendar mounting. The installed library's sizing code uses ResizeObserver and explicitly
acknowledges this warning class. Its pre-extraction incidence was not measured, so this review does
not classify it as an established baseline or claim an error-free console. Grid rendering, direct
editing, list navigation and discard worked. No global error suppression, dependency patch or
layout change was introduced to hide it; library sizing remains a follow-up observation.
Screenshot: `output/calendar-cleanup-2026-11-11.jpg`. Live save/failure branches were tested with
HTTP/service fixtures rather than rewriting real production schedules.

## FullCalendar resize warning resolution — 2026-11-11

Reproduced the previously recorded warning by switching Weekly patterns → Week. Also observed that
FullCalendar is mounted while the asset calendar section is hidden, but visible fresh mounts reproduce
the warning independently. Inspected the installed FullCalendar 7.1.0 ESM sizing implementation and
upstream Angular issue https://github.com/fullcalendar/fullcalendar/issues/8082. Its ResizeObserver
callback synchronously flushes size-dependent DOM changes, causing another observation during the
same browser delivery. The current upstream changelog does not establish a released fix for this
callback. The upstream maintainer notes that universal frame deferral may affect interaction latency;
this application therefore verifies its actual view changes, resize and drag behavior after patching.

`tools/fullcalendar/patch-resize-observer.mjs` applies one explicit, guarded compatibility change to
the installed ESM observer: queue its existing size-dependent flush in requestAnimationFrame and
coalesce multiple deliveries to one frame. Native ResizeObserver, size deduplication and measurement
callbacks remain active. The existing synchronous print-only sizing path is untouched. Errors are
not intercepted; finally releases observer handling state while errors propagate normally. No global
observer replacement, console filtering, ErrorHandler suppression or stopPropagation/preventDefault
was added. Calendar templates, styles, option configuration, availability, API code and grants are
unchanged. No additional dependency was introduced.

The patch runs on postinstall and before start/build/Angular tests. It checks FullCalendar version
7.1.0 and exactly one expected ESM implementation. Reapplying is idempotent; changed versions or
source shapes fail with an explicit review message. When upgrading FullCalendar, review issue #8082
and its sizing implementation, verify the original reproduction, then remove this patch and its
hooks if an upstream fix eliminates the issue. Do not automatically apply it to a new version or
vendor a whole copy of the calendar. ESM is the only distribution used by this Angular application;
unused global/IIFE bundles are intentionally outside the patch.

Six Node regression tests exercise the installed patched observer in an isolated browser-callback
harness: no synchronous layout commit during delivery, frame coalescing, later observations and size
deduplication, errors propagating and scheduling recovering, pristine-install/idempotent application,
unknown implementation rejection and explicit version upgrade review. No real observer is replaced
in the app by this test harness. 379 contract + 51 Angular tests pass (430 total). Production build
passes with the existing unrelated warnings. Package lock reflects the new root install hook only;
calendar and Angular versions remain pinned as before.

After clearing the development bundle cache and restarting the same localhost:4200 server, the user
signed in again. Repeated the original remount, Week → Month → Day → Week, viewport widths 1280 and
640 (then reset to the user's original viewport), and Nameplate → Calendar hide/show. All seven shifts
remained rendered; height stayed 600px at both widths. A real future-day drag opened the expected
shift editor with shifted hours; Cancel restored Done with no pending draft. No post-fix console
errors were recorded over these checks. Only pre-restart baseline errors remained in the tool log;
verification JSON explicitly scopes its results to the recorded post-fix interval. No native
schedule, calculation, permission, relation or dashboard was saved. This resolves the warning
observed in the preceding cleanup within the tested scenarios, not a guarantee for every possible
FullCalendar view or deployment. Evidence: `output/fullcalendar-resize-verification-2026-11-11.json`
and `output/fullcalendar-resize-fixed-2026-11-11.jpg`.

## Nameplate and QR follow-up — 2026-11-11

Added and passed eight regressions before extraction. Six rendered editor tests cover saved-field
restoration, preserving a draft across unrelated identity updates, validation and trimming, waiting
for saved identity/readback before clean status, busy controls and identification intent, QR origin
validation and local-only settings, current-draft Product URI QR behavior, Discard, and PNG/SVG/AAS
exports (filenames, escaped text and native identity). Two parent orchestration tests cover pending
save/leave protection, preserving an unrelated identity draft, unchanged model sections, failed-save
draft retention and Discard without a second write. The native asset edit/configuration guards and
HTTP save/readback tests remain in the same suite. Actual QR bitmap generation is replaced by a
small image stub in rendered unit tests; its payload and ready/download boundaries remain active.

Human-manageable split:

- `AssetNameplateEditor` retains the sole FormGroup, draft snapshot/revision, validation, Discard,
  save output and existing AAS export. No new save coordinator/service is added.
- `AssetNameplateForm` renders that exact shared form and saved native identity; it emits navigation
  and export intent, never copies the draft or writes the asset.
- `AssetNameplateQr` owns only local scan destination/origin, QR rendering and label/PNG downloads.
  Product URI/year come from the current form draft; native manufacturer/model/serial stay shared.
- An 18-line `nameplate-download` helper retains the original browser file/Blob mechanics for both
  export surfaces, avoiding duplicate anchor creation and cleanup logic. Export tests wait for both
  Blob URLs to be revoked before restoring their browser test adapters.

Moved existing styles and responsive rules to their owners, sharing only field styling. Child hosts
use display: contents; the original outer two-column layout, aside boundary and sticky footer remain
in the parent. Label generation is formatted as readable joined SVG fragments; the escaped-label
fixture matches the original output byte for byte. Parent reduced from 156 to 88 TypeScript lines
and 177 to 55 template lines. Form component is 38 TypeScript lines; QR component remains focused on preview
and file export. No field/schema, API, permission, route, QR destination rule, saved dashboard or
availability-calculation code changed.

Verification: 379 contract + 59 Angular tests pass (438 total); production build and formatting checks
pass with existing unrelated warnings. Live M12 checks verified the unchanged form/QR layout, draft retention across section navigation,
route-leave protection, Stay and Discard restoring the original unconfigured values. Product URI
QR used the current draft; a changed application origin updated the QR without dirtying the asset.
Restored the original dashboard QR/origin, with Save and Discard disabled and no browser errors.
No live nameplate or identity writes were made. Evidence: `output/nameplate-cleanup-2026-11-11.jpg`.

## Asset dashboard editor follow-up — 2026-11-11

Added thirteen regression cases before changing the production editor; all passed against its
original 792-line controller and 489-line template. Tests exercise real controls and parent/child
bindings, draft history, dialogs, route guards and save orchestration. Only Gridster's browser layout
and camera/chart renderers are replaced by small boundary stubs; the real engines remain in the app.

Coverage includes saved geometry and measurement metadata, filtered add/undo/redo, inspector focus
restoration, registered-source changes clearing old range overrides, confirmation/dismissal and undo
of draft removal, duplication, title/name/range validation, pending and failed saves, retry/readback
baseline reset, presentation-only expected-value writes preserving other dashboards/defaults, route
Stay/Leave and safe return delegation, embedded outputs, native edit/configuration guard denial,
failed/missing reads, capability-filtered tools, camera and normalized-state bindings, target bounds,
Gridster drop/coalesced geometry history, keyboard movement and reload protection.

Responsibilities after extraction:

- `DashboardBuilderPage` owns the loaded asset, one dashboard draft/history, validation, confirmations,
  save/readback, return routing and embedded outputs. Its template is now 75 lines; the coordinator
  is 520 lines rather than 792. Keeping one coordinator avoids a second store or save service.
- `DashboardEditorToolbar` (24 TypeScript lines) renders commands and draft/save state only.
- `DashboardWidgetLibrary` (48 lines) renders the existing grouped palette and drag source. Query and
  collapse state remain controlled by the parent, retaining context-load reset behavior.
- `DashboardEditorCanvas` (85 lines) owns Gridster/sample renderers and emits commands and coalesced
  geometry changes; the parent retains history. Destroy cancels observer/frame work through the
  unchanged shared grid options and ignores pending callbacks after destruction.
- `DashboardWidgetProperties` (55 lines) renders the selected draft and registered metadata, emitting
  typed edits. It never persists or copies a separate draft. The original non-modal overlay, close,
  focus restoration and exact-size controls remain.
- `dashboard-widget-options` and `dashboard-widget-draft` hold the original pure presentation-tool
  catalogue/default construction, separate from rendering and persistence. These are not asset models
  or runtime calculation rules. No new dependencies, backend endpoints or storage are introduced.

Styles move with their owners, using display: contents component hosts to preserve layout geometry.
A small shared panel stylesheet retains library/inspector heading and icon-button presentation.
Existing container breakpoints, grid dimensions, drag policy, properties overlay and theme tokens
remain. Redundant optional-chain warnings in the extracted, narrowed template were corrected without
changing displayed values. The Site dashboard editor is separate and unchanged by this focused asset
editor cleanup; no catalogue, dashboard storage or permission migration is included.

Automated verification: 379 contract + 72 Angular tests (451 total), production build and formatting
pass. Existing unrelated production budget/CommonJS warnings remain. Live M12 verification completed after
manual sign-in: saved four-widget layout and metadata, inspector open/close with unchanged canvas
geometry, Escape focus restoration, title/appearance drafts, undo to Saved, keyboard placement,
widget-body drag, palette search/add, cancelled removal, route Stay and guarded Cancel returning to
the catalogue. Reopened the saved dashboard after discarding all test edits: four original widgets,
identical DOM geometry, Saved status and disabled Save. No native dashboard writes or browser errors.
Evidence: `output/dashboard-cleanup-before-2026-11-11.jpg` and
`output/dashboard-cleanup-2026-11-11.jpg`. Live saves were not exercised; pending/failure/readback
behavior and native guard denial were verified by the automated fixtures.
A focused source comparison also confirms that save/readback, canLeave, layout validation and removal
confirmation methods match the pre-extraction source exactly. This complements the behavioral tests;
it is not a claim of live native-write acceptance.

## Site dashboard editor follow-up — 2026-11-11

Added seventeen regression cases before production extraction: thirteen rendered/coordinator cases
and four native HTTP persistence cases. They passed against the original 874-line controller and
396-line template. Added one further async generation regression after extraction. Browser layout,
summary/widget renderers are stubbed in the routed component harness; real controls, selection,
scope validation, native permission decisions, dialogs and save orchestration remain active.

Coverage: saved scoped geometry, registered numeric/state/activity/camera choices, clearing old
widget bindings/bounds, invalid/unavailable source protection, removal dismissal and draft deletion,
presentation-only expected-value writes, unrelated presentation/default/dashboard preservation,
pending/failed save and retry, validation failure retention, rejecting a scope that excludes a
current binding, navigation/reload and Cancel return, read-only viewer filtering/native edit
rechecks, timestamp-order acceptance, teardown, keyboard/grid drop and unavailable-dashboard
failure without substitution. Native HTTP cases verify merging only siteDashboards, waiting for
readback, stale expected-value rejection, native permission denial and unconfirmed-write failure.
The additional generation case rejects a delayed source response after switching dashboard scope.

Human-manageable ownership:

- `SiteDashboardsPage` retains authorized Site/dashboard selection, viewer projection, creation and
  scope dialogs, native edit checks, saved baseline/defaults, persistence, route returns and focus.
  Controller is 596 rather than 874 lines; the composing template is 199 rather than 396 lines.
- `SiteDashboardEditorToolbar` (23 TypeScript lines) preserves the Site-specific Default and Scope
  controls and emits commands. It deliberately keeps the existing Site design/behavior.
- `SiteDashboardWidgetLibrary` (21 lines) owns palette rendering and the existing drag MIME type.
- `SiteDashboardCanvas` (78 lines) owns the same read/edit Gridster options, widget renderers and
  presentation lookup. It emits commands and geometry commits, without creating sources or saving.
- `SiteDashboardWidgetProperties` (32 lines) renders one selected draft and explicitly supplied
  authorized assets/registered sources; it emits typed edit intent, never separate draft copies.
- `SiteDashboardDraft` (109 lines) owns the one existing in-memory draft/default/selection and widget
  operations. It is constructed once per page; the page's draft aliases reference those same Signals.
  It never owns saved configuration, native permissions, API writes or another runtime model.
- `SiteDashboardReadings` (185 lines) is provided only by this page and owns its existing visible-view
  reads/subscriptions/clock. It reuses the existing native query, factory API and grouped realtime
  transports, four-read concurrency and 15-second timeouts. Current scope/profile and route generation
  remain explicit page callbacks. Editing pauses subscriptions; route reset and teardown clear the
  same local data. This relocates existing view state, not a global cache or second state platform.
- A small label helper and shared text stylesheet avoid duplicated presentation labels/styles.

Existing styles/container behavior move with their DOM owners. Child hosts use display: contents;
canvas geometry, inspector overlay, sticky command bar, native confirmation and both theme tokens
remain. No dependency, backend/proxy, schema, dashboard migration, permission, default, binding,
calculation or native API implementation changes. Source comparison confirms unchanged save/default,
scope validation, edit-permission and leave-guard code after read-helper delegation.

Verification: 379 contract + 90 Angular tests (469 total), production build and formatting pass.
Existing unrelated budget/CommonJS warnings remain. Baseline live editor screenshot:
`output/site-dashboard-cleanup-before-2026-11-11.jpg`. Live verification completed after manual sign-in: original three-widget summary layout, inspector
overlay with unchanged grid geometry, title/appearance drafts, Escape close/focus restoration, palette
expand/add/collapse, keyboard movement of a new Ring gauge, removal cancellation, route Stay,
default-checkbox draft and scope-modal cancellation. Guarded Cancel returned to the catalogue;
reopening restored the original three widget titles and exact DOM geometry, Site scope, unchecked
Default, No changes and disabled Save. No browser errors or live native writes.
This Site has zero assigned assets, so its source picker correctly offered no out-of-scope sources;
live measurement/camera binding was not possible here and remains covered by automated fixtures.
Final evidence: `output/site-dashboard-cleanup-2026-11-11.jpg`.

## Reports page follow-up — 2026-11-11

Added twelve routed regressions before touching production code; they passed against the original
531-line page and 373-line template. They cover real daily parsing/status/table/detail markup,
completed-day filtering, true zero/incomplete/not-scheduled values, invalid exclusion, detail URL
and focus restoration, guarded asset-picker results, viewer isolation and unavailable explicit IDs,
location scope, period/type changes, directory initialization ordering, superseded reads, setup
inspection failure independent of history, frozen PDF evidence/context, exact CSV seconds/status,
read/export retry, comparison selections/return context and explicit empty selections. Charts and
the already separated comparison/downtime tools are fixture boundaries; native calculations and
report persistence are never mocked into new frontend calculations. Two further tests after
extraction cover rendered CSV/PDF command wiring and template privileges, and late PDF completion
after page destruction.

Ownership:

- `ReportsPage` (458 TypeScript / 166 template lines) retains directory/profile/location projection,
  selected asset and report type, request cancellation, native report reads/parsing, completed-day
  selection, URL/return context, setup permission checks, provisioning and detail focus handling.
  Source comparison confirms directory initialization, asset selection, daily loading/parsing,
  query synchronization and provisioning code are unchanged.
- `ReportTypeControl` (14 TypeScript lines) renders the same four report choices for both single
  asset and comparison. It emits selection only. Shared report-field styles are factored from the
  existing report-controls mixin so projected controls retain the original geometry.
- `ReportSelectionToolbar` (45 lines) renders asset/period, actions and exports with supplied native
  administration visibility; it emits intent and never selects an unauthorized asset or loads data.
- `DailyReportResults` (37 lines) renders the original loading/recovery states, trend and exact
  validated daily results. Coverage/timezone column predicates remain presentation only.
- `DailyReportDetails` (20 lines) renders the original finalized report evidence, state durations,
  close and review intent. Landmark/trigger names remain unchanged for parent focus restoration.
- `DailyReportExports` (61 lines) is provided by Reports only. It retains frozen PDF rows/context,
  existing local report engine, preview/download flow, CSV BOM/names and failure notices. No report
  data store, scheduler, remote exporter or calculation is added.
- A 12-line display-format helper retains the original duration/local-time formatting only.

Existing responsive/theme styles move with their DOM owners; child hosts add no layout boxes.
Comparison, shifts, downtime review, chart implementations, native sources, permissions and saved
configuration are unchanged. No dependency, backend, schema, calculation or report-data write.
Baseline live screenshot: `output/reports-cleanup-before-2026-11-11.jpg`.
Live verification completed after sign-in: M10 7/31-day periods (7/31 completed rows), M11 asset
selection retaining the chosen period, return to M10, report details with native period/calendar/
revision evidence, close with focus restoration, Shifts (confirmed no completed shift results),
three-asset comparison results with separate asset calendar evidence, restored Chart preference,
and downtime review navigation. No preparation, provisioning or annotation actions were invoked.
CSV download verified as UTF-8 BOM, seven rows, M10 scope/Europe-Oslo context, exact scalar seconds,
valid statuses and the displayed local-date range. PDF preparation opened the native frozen preview;
zoom and Fit width worked, Download produced a one-page landscape A4 document, and independent
Poppler rendering showed legible complete daily/state-duration tables without clipping. Returned
to M10 Availability/Last 7 days. No browser errors or live configuration/report writes; no fixes
were necessary. Final UI evidence: `output/reports-cleanup-2026-11-11.jpg`; preview evidence:
`output/reports-pdf-preview-2026-11-11.jpg`. Test exports remain in the user's Downloads folder.

Automated verification: 379 contract tests plus 104 Angular tests (483 total) pass; the production
build and formatting pass with existing unrelated budget/CommonJS warnings. The additional late-PDF
lifecycle test passed after the production build; no production source changed afterward.

## Downtime review follow-up — 2026-11-11

Eight coordinator regressions passed before production edits. They protect exact frozen intervals,
report/calendar matching, native grants and read-only reasons, filter/URL/investigation context,
confirmed annotation results/cancellation, generation failure/retry, pause after a confirmed batch,
stale load rejection after destruction and administrator-only complete-journal snapshots. Two
additional rendered-control/export checks cover reason intent, pagination, filter clearing, exact
UTC CSV evidence and formula-injection escaping. Three tests exercise the unchanged reason dialog:
failed drafts and stable retry request identity, explicit discard after Escape/backdrop, and
read-only save prevention. No test sends a live request.

Ownership:

- `DowntimeReview` remains the sole coordinator for native load/prepare/save, journal/grants,
  report matching, filters, sorting/pagination and navigation context. Its load, prepare and edit
  implementations compare unchanged against the original source. Controller/template reduced
  from 393/387 to 350/213 lines.
- `DowntimeIntervals` (48 TypeScript lines) owns the original table, annotation presentation,
  investigation menus and pagination. Required inputs describe visible rows and grants; outputs
  express reason, page and filter intent. It has no API, journal mutations or local review store.
- `DowntimeReasonBreakdown` (22 lines) owns the original reason bars and insights Pareto view.
  It receives the existing native-record grouping and emits drill-down intent only.
- `DowntimeReviewStorage` (16 lines) owns the original expandable usage panel. Administrator
  visibility and guarded snapshot download stay in the coordinator. Export never prunes data.
- Display-format and CSV download helpers retain the original rounding/timezone, evidence fields,
  BOM, escaping, filename and object-URL cleanup. No KPI or downtime derivation is introduced.

Original styles move to the DOM owners; display-contents hosts retain the existing grid/flow.
The reason dialog, native transport/grant checks, generation runner, journal codecs, calculation,
report matching, audit revisions and persistent data structures are unchanged. No dependency,
backend, permission, schema, saved-data or design change.

Automated verification: 379 contract tests and 117 Angular tests (496 total), production build
and formatting. Existing unrelated production budget/CommonJS warnings remain visible.
Live read-only verification completed after sign-in: M10/M11 switching with the selected period
retained, 7/31-day periods, individual completed-day selection and URL context, storage expansion,
M11 partial-detail/progress display, Summary drill-through and return to Events & reasons, and
refresh. Restored M10/Last 7 days/All completed days. No browser errors or live native writes;
no fixes were necessary. M10 has no matching ready detail in these ranges and M11 has retained
partial detail only, so populated interval/reason editing, pagination and CSV behavior remain
verified by regression fixtures rather than live writes. Generation, annotation saves, delegation
and journal pruning were not invoked. Evidence: `output/downtime-cleanup-2026-11-11.jpg`.

### Downtime verification follow-up

Repeated live checks after the user's sign-in and inspected M12's 31-day range as well: no ready
intervals are available there. Day selection and asset-picker Cancel work; restored M10/seven
days/all completed days. No browser errors, live journal writes or generation. Evidence:
`output/downtime-verification-2026-11-11.jpg`.

Added three further rendered regressions rather than changing live review data: day/sort/unassigned
controls and empty-filter recovery; both investigation menu links with exact asset/time bounds and
return-filter parameters; and a real reason-form draft cancelled through its rendered Cancel button.
The CSV regression now clicks the rendered Export filtered CSV command and verifies its downloaded
contents/filename rather than calling the coordinator directly. Native data remains unchanged;
full populated live verification is still limited by the absence of ready review detail.

Verification: all 120 Angular tests pass, including 16 downtime tests; formatting passes.
The unchanged 379-contract baseline and production build passed in the preceding cleanup run.
Only regression tests and verification documentation changed in this follow-up.

## Alarms follow-up — 2026-11-11

Fifteen regressions passed against the original alarm list/detail and native API before production
edits: twelve rendered/coordinator cases and three native HTTP cases. Coverage includes standalone
route status/search/sort/page restoration; staged search, submit/clear and page reset; native status
and acknowledgement eligibility; asset switching; viewer assignment readiness and fail-closed explicit
IDs; read-only action prevention; immutable dialog snapshots and investigation return context;
serialized acknowledgement, native confirmation/failure and refresh; stale-read cancellation and
teardown; load recovery; embedded range/prefixed URL context; escaped structured/plain details;
exact native pagination/filter/range query parameters; acknowledgement readback; cancelled reads
and malformed response rejection. Two additional post-extraction regressions cover the rendered
acknowledgement command and same-component route navigation/unavailable scope.

Ownership:

- `MachineAlarms` remains the single 307-line coordinator for the directory, viewer projection,
  selected asset/filters, native reads and cancellation, navigation state, details snapshot and
  administrator-guarded acknowledgement. Source comparison confirms loadDirectory/load,
  showDetails/syncScope/acknowledge are unchanged. Its template is reduced from 156 to 48 lines.
- `AlarmFilters` (29 TypeScript / 59 template lines) owns the original form and applied-search row.
  Angular model bindings carry existing status/search/sort drafts to the coordinator. It emits apply,
  clear and asset intent only; it does not load, authorize or write alarms.
- `AlarmResults` (32 / 84 lines) owns native result rows, investigation links, acknowledgement and
  pagination intents. The parent supplies existing permissions and working state and still guards
  every acknowledgement. Both view hosts use display:contents and reuse the unchanged shared
  operations stylesheet, keeping the existing responsive/theme design and note styling intact.
- `AlarmDetailDialog` is reduced from 227 to 71 lines and retains close controls, native snapshot,
  navigation/range context and dialog behavior. `AlarmDetailContent` (20 / 63 lines) renders the
  original timestamps, safe detail fields, bounded technical disclosure and reference, with its
  original scoped styles. A seven-line helper shares the exact existing status wording.

No alarm evaluation, acknowledgement semantics, native grants, route/schema, saved configuration,
measurement alarm rules, proxy/backend or persistent data changed. No live acknowledgement or
alarm rule writes are used for verification. Production build passes with existing unrelated
budget/CommonJS warnings. Live read-only verification completed after sign-in: account-menu Asset alarms entry, M10/M11/M12
selection, All/Active/Unacknowledged/Cleared statuses, staged and trimmed search, submitted search
empty state and Clear search, newest/oldest/severity sorting, refresh, disabled empty pagination,
browser Back/Forward with restored asset/status/sort context, and M10's embedded Alarms section.
Embedded navigation correctly omits asset selection and retains prefixed query context. Restored
M10/Active/Newest first with empty search. No browser errors or live writes; no fixes needed.
All three assets have no recorded alarms, including status All, so populated details, investigation
links and acknowledgement confirmation remain regression-verified rather than exercised against
live alarms. No alarms were created to bypass that limitation. Evidence:
`output/alarms-cleanup-2026-11-11.jpg`.

Automated acceptance: all 379 contract and 137 Angular tests pass (516 total), including 17 alarm
regressions; production build and formatting pass. Only the two extra regression cases changed
after the successful production build; production source stayed unchanged.

## Asset notes follow-up — 2026-11-11

Fourteen regressions passed before production edits: eleven rendered/coordinator cases and three
native HTTP cases. They protect chronological immutable note/resolution evidence and escaped text;
empty writable/read-only states; hiding/reopening drafts and the existing hasUnsavedChanges guard
contract; composer focus and accessibility IDs; exact trimmed text/type/revision and confirmation
before clearing; failed drafts with stable retry identity and a new identity for changed content;
handover resolution without clearing an unrelated note draft; previous-evidence retention on failed
refresh; scope/search/empty-filter clearing; asset-change/destroy stale-response rejection; serialized
writes and proxy notices; native edit plus proxy grants; read-only legacy fallback only on 404/405;
exact guarded POST payloads, response parsing and native failure messages. The confirmed-save test
also verifies focus returns to the original compose toggle after extraction.

Ownership:

- `MachineNotes` is now a 153-line coordinator with a 56-line template (original combined source:
  275 lines). It retains native load/save/resolve, one journal/grant/busy state, the same parent draft
  fields, idempotent request identity, generation checks, notifications, navigation guard contract
  and afterNextRender focus handling. Source comparisons confirm toggleComposer, hasUnsavedChanges,
  load, save, resolve and write implementations are unchanged.
- `NoteComposer` (19 TypeScript / 27 template lines) renders the existing type/message form and
  save intent. Angular model bindings update the coordinator's original text/kind draft; it has no
  API or second draft/store. Existing composer ID, hidden behavior, count and focus selectors remain.
- `NoteHistory` (31 / 53 lines) owns the original filter toolbar and note/handover articles. It uses
  the unchanged filterMachineNotes projection, models the existing parent scope/query fields and
  emits resolve intent. Trusted actor/time/resolution evidence is displayed without local inference.
- Both views reuse the original operations and note styles with display:contents hosts; styles,
  native note API, guarded proxy behavior, schema, capacity, saved records and permissions remain.

Live verification completed without another sign-in: M10 Notes & handover entry, empty native
journal, Note/Shift handover selection, typed test draft/count, hide/reopen with preserved text and
textarea focus, section navigation Stay retaining the draft, global Assets navigation with explicit
Leave without saving, and reopening the original empty notes view. Blank Note and disabled Add note
confirmed draft discard; Refresh succeeded and no browser errors were reported. No Add note,
Add handover or Mark resolved request was submitted. M10 has no saved notes, so populated history,
filters and resolution are fixture-verified. Evidence: `output/notes-cleanup-2026-11-11.jpg`.

All 379 contract and 151 Angular tests pass (530 total), including the fourteen new notes regressions.
Production build and formatting pass; existing unrelated budget/CommonJS warnings remain visible.
No design, behavior, permissions, schema or saved-data change; no backend/dependency work or commit.

## Trends and Machine Replay follow-up — 2026-11-11

Fifteen regressions passed against the original implementations before production edits: nine
Trends/shared Timeline workflow cases and six Replay controls/lifecycle cases. ECharts alone is
replaced by a renderer boundary; real controls, source selection, reads, grouped live transport,
state/measurement model helpers and the actual Replay run together. They cover registered numeric
selection/deduplication/three-signal limit, picker cancellation, bounded independent history reads,
zoom dispatch, exact frozen-viewport CSV/BOM/native download and URL disposal, denied source and
partial history, invalid custom bounds, grouped live updates without per-sample history reload,
pause/unsubscribe/destruction, stale reads/reconnection, Replay cursor/chart seek/zoom pause/close
focus, non-diagnostic interval filtering, source timestamps/zero/precision/units, no future samples,
state/alarm event stepping, keyboard scrub bounds, monotonic elapsed playback/speed/end restart,
loading/visibility/destruction pause, and long-suspension pause. One further post-extraction regression
covers populated recorded alarm details/focus and read-only investigation in both workspace modes.
No test makes a live write.

Ownership:

- `MachineTimeline` is reduced from 777 TypeScript / 453 template lines to 579 / 290. It retains
  inputs, registered selection, current range/zoom/replay coordination, interval filtering/focus,
  native source projection and the same WorkspaceContext preference keys/values. Its chart remains
  the existing `SynchronizedTimelineChart`; no rendering engine or dependency changed.
- `TimelineHistoryReader` (161 lines) owns the original bounded state/measurement/alarm reads,
  per-lane failures/limits, cancellation and generation checks. The page aliases its original
  signals directly; live updates mutate those same view-local signal instances. There is no
  second telemetry store, shared cache, backend, write API or new industrial-state inference.
- `TrendLiveSession` (93 lines) owns one view's existing subscription and follow clock. Native
  source resolution, subscription plans, reconnect reload, one-second window advance and bounded
  alarm refresh are retained. Following/connection are the page's original signals, passed by
  reference. The page still merges incoming samples using the existing model functions.
- `TimelineHistoryStatus` (25 lines), `TimelineIntervalList` (29), and `TimelineAlarmEvents` (28)
  present the original quality/errors, interval controls/list and recorded alarm actions. They emit
  intent; filter/order/limit and investigation context stay in the coordinator. Display-contents
  hosts preserve layout and focus selectors. Existing styles are shared as Sass mixins, including
  diagnostic ancestor styles inside the extracted boundaries.
- Display-format (58 lines) and mounted CSV-download (29) helpers retain original timezone,
  precision, range/escaping, filename, native-link behavior and URL lifecycle.
- `MachineReplay` is reduced from 378 inline-source lines to 187 TypeScript / 36 template lines.
  Its entire exported class implementation compares byte-identical to the original. Its clock,
  event stepping, visibility handler, interpolation/gap policy, source timestamps, outputs and
  teardown are unchanged. `ReplayTransport` (25 lines) and `ReplayReadings` (31) present existing
  controls and computed readings, using shared original style rules. No replay/session persistence.

Live verification completed on M10 (no numeric sources) and M12 (existing spindleSpeed/powerKw):
measurement-picker draft cancellation retained both selections; preset/zoom/reset worked; Replay
layout, recorded-event steps, 60x playback, pause, keyboard Home/Arrow scrub, exact source readings
and close-focus restoration passed. Follow live advanced the chart window and source timestamps,
then paused before navigation. Shared Timeline interval filtering/focus and Return to full range
worked; original one-hour/two-measurement preference restored. Partial-history disclosure retained
its per-source cap explanation. No browser errors or live configuration/native data writes.

The first live Replay check revealed missing development style metadata after new external styles
were introduced. The production artifact already contained those rules. Restarting the local Angular
server and signing in again restored correct scoped style registration; the final live view confirms
the original replay grid/transport layout. No error suppression or authentication persistence change.
Evidence: `output/trends-replay-cleanup-2026-11-11.jpg`.

Native CSV download inspected independently: UTF-8 BOM, 450 rows (225 per measurement), rev/min and
kW units, original scalar values, history_limited=false, source timestamps 22:33:18.191–22:40:46.345Z,
all inside the exported 22:33:17.524–22:40:47.524Z zoom window. Test export remains in Downloads.

Production build and formatting pass. Bundle/style/CommonJS warnings are not suppressed; the shared
extracted timeline-view stylesheet also exceeds the 4 kB warning budget (7.43 kB). This is scoped
presentation CSS, not a runtime or calculation failure; tighter per-view style partitioning remains
an optimization opportunity. Existing native routes, access, saved models/dashboards, preference
schema, history bounds/limits, realtime semantics and replay behavior are preserved.

Automated acceptance: 379 contract and 167 Angular tests pass (546 total), including sixteen
Trends/Replay regressions. The post-extraction populated-alarm regression was added after the
successful production build; production behavior did not change afterward.

### Timeline stylesheet budget correction

Removed the broad timeline-view stylesheet from the three extracted views. Shared Sass now emits
only the workspace/status/interval/alarm selectors each owner can render; declarations, tokens,
responsive values, hover/focus treatment and diagnostic ancestor behavior remain unchanged.
Workspace styles also omit extracted-only selectors that Angular's scoped parent CSS cannot reach.
No budget configuration or warning suppression changed, and no runtime/template/data/permission
behavior changed. Per-view stylesheet files are intentionally small selectors of the shared mixins.

Production build now reports no Timeline stylesheet warning. Compiled scoped CSS is 2,528 bytes for
history status, 2,393 for intervals and 3,879 for alarm events, each below the unchanged 4 kB budget
(previous broad stylesheet warning: 7.43 kB). Existing unrelated application bundle, other stylesheet
and CommonJS warnings remain visible. Formatting and all 167 Angular tests pass. Live visual verification completed after sign-in at
the normal desktop width and a temporary 560px viewport: Trends toolbar/status, partial-history
popup, responsive wrapping, Replay transport/scrubber/readings/source timestamps, close focus,
Timeline interval controls/list, filtering/sort, interval focus and full-range return all retained
their design and behavior. Restored All states/Most recent, the original one-hour/two-measurement
selection and the default viewport (1085px); Replay remains paused. No browser errors, native data
writes, permission changes or production-source fixes were needed during the final visual pass.
Evidence: `output/timeline-style-budget-verified-2026-11-11.jpg` and
`output/timeline-styles-narrow-2026-11-11.jpg`.


### Overview cleanup — completed 2026-11-12

Added thirteen regression tests before changing production code, then one rendered options/counts
wiring regression after extraction. The same tests cover native entity projection and partial
updates, stale/future source timestamps, missing telemetry, valid zero availability, measurement-only
assets, search/state/location scopes, saved views/preferences, creation grants, retry/disposal,
floor draft guards, operator display and focus restoration.

OverviewPage now coordinates native subscriptions, filters/preferences, location scope, navigation
and fullscreen/floor guards in 375 TypeScript / 206 template lines (previously 440 / 370).
OverviewControls owns the existing filter/options markup; OverviewAssetTiles owns card rendering;
OverviewEmptyState owns loading/error/empty/filter recovery. OverviewPresentation contains the
original stateless display/freshness formatting, shared without a second store or timer. Inputs and
intent outputs keep ownership explicit. Page retry, native event application and row merging are
unchanged. The floor editor and underlying adapters are reused without refactoring their behavior.

Moved the original styles to their rendering owners. Fullscreen tile sizing uses the existing
operator-mode input as a grid class, preserving the original dimensions while avoiding expanded
ancestor selectors. All Overview styles now fit the unchanged 4 kB component warning budget.
No budget increase or warning suppression; unrelated bundle/style/CommonJS warnings remain.

Validation: the full suite passed 379 contract + 181 Angular tests; the final empty-state extraction
then passed all fourteen focused Overview regressions. Production build and Overview formatting
pass. Live checks verified search, no-match recovery, clear filters, all three tile sizes, attention/
name sorting, fullscreen entry/Exit display with focus restoration, floor layout loading, asset-card
navigation and return. The selected BMo factory has no saved layout, so no populated floor geometry
was changed or edited. Source updates resumed visibly on return. No browser errors were captured.
Restored Asset tiles, Large, Asset name, all assets/locations, blank search and closed panels.
No asset, dashboard, floor layout, saved view, native relationship or permission data was written.
Design, calculations, transport semantics, permissions, routes and persisted schemas remain unchanged.
Evidence: `output/overview-cleanup-2026-11-12.jpg`.


### Assets directory cleanup — 2026-11-12

Added nineteen regression cases before changing production code; all passed the original page and
again after extraction. Coverage includes native MACHINE snapshots/partial updates, exact state and
source timestamps, stale/future readings, measurement-only/legacy assets, search/canonical/no-state/
freshness filters, numeric name sort, optional location/external identifier scope, existing saved
views, embedded editor destinations, creation/configuration/deletion grants, asynchronous per-asset
edit checks, move/template service handoff, saved-template export, confirmed delete/cancel/pending
protection and five native failure responses. Native mutation services are mocked in these tests;
no real asset is created, moved or deleted. The real controls, rows, Material menu and shared modal
run together. JSDOM checks modal labelling and the existing Cancel focus marker; actual focus is a
live-browser acceptance check.

Extracted AssetDirectoryControls (45 TypeScript / 72 template lines), AssetDirectoryTable (40 / 116)
and AssetDeleteConfirmation (20 / 39). AssetDirectoryPresentation (31 lines) shares only the original
directory state/freshness/name/time formatting between the filter coordinator and rendered rows.
The directory retains its own existing no-state/activity fallback semantics; it does not adopt the
Overview formatter's different presentation. There is no new runtime model, timer, cache or API.
MachineListPage reduced from 330 TypeScript / 309 template lines to 288 / 126. It still owns the
native feed, clock, filters, permission checks, template transport, pending deletion and all writes.
Native retry/event projection, access checks, template actions and deletion functions are unchanged.

All sixty-two original stylesheet rule/declaration groups, including responsive rules, are preserved
under the owning components. Display-contents hosts keep the existing layout geometry. The former
6.01 kB directory stylesheet warning is resolved under the unchanged 4 kB warning budget. Production
build and formatting pass; unrelated bundle/style/CommonJS warnings remain visible.

Full automated acceptance: 379 contract + 200 Angular tests pass (579 total).
Live acceptance completed after sign-in: search by native/label text, no-match recovery, canonical
state selection, Clear filters, existing Machine03 saved-view selection and reset, Options disclosure,
ascending/descending sort and native access-dependent menu entries. Delete confirmation named the
correct asset, initially focused Cancel and restored the action trigger on cancellation; Escape also
dismissed it without a mutation. Create-from-template opened the existing empty catalogue modal and
cancelled. Configure asset preserved its /machines return context; Done returned to the directory.
Opening the M10 row retained its existing None dashboard destination, without creating a fallback.

The 560px view retained readable state/source-time rows with no horizontal page overflow. Restored
the normal 1730×1117 viewport, blank search, All states, ascending names, closed Options and All
locations. No saved view, asset, dashboard, relation or permission writes; no console errors. Native
source changes appeared on subsequent directory loads. No source-code fixes were needed in this live
pass; read-only role and failure paths remain covered by fixtures, not new live account changes.
Evidence: `output/assets-cleanup-2026-11-12.png` and
`output/assets-cleanup-narrow-2026-11-12.png`.


### Dashboards catalogue cleanup — 2026-11-12

Added fifteen regression cases before changing production code. All passed the original catalogue
and again after extraction. Coverage includes saved custom versus generated views, unchanged native
read/edit/manage URLs and edit-return context, explicit scope/path labels, search/empty reset,
location-independent discovery, browser favorite restoration/order/filter/capacity/storage failure,
embedded heading, viewer assignments including explicit empty scope, engineering/native Site-write
controls, administrator setup recovery, partial/malformed directory results, hierarchy retry,
obsolete reads/destruction, real creation-dialog cancellation and one-use draft routing failures.
The tests use native service fixtures, the real controls/table and existing Material dialog. No native
assets, dashboards or grants are modified by the tests.

DashboardLibraryControls owns the existing search/favorites/refresh toolbar (19 TypeScript / 33
markup lines). DashboardLibraryTable owns the authorized results and existing native links (28 / 78).
The page supplies edit keys from its unchanged access decision; the table does not fetch inventory
or permissions. DashboardLibraryFavorites is a 40-line view-local helper for the original bounded,
account/connection-scoped localStorage list; it owns the same signal exposed by the page, with no
second cache, telemetry, persistence schema or backend. Its effect retains Angular owner teardown.
The coordinator/template reduced from 276/174 to 251/77 lines. Native load() and create() are
unchanged. Generation guards, bounded Site access checks, viewer projection, creation nonce cleanup,
return links, metadata parsing and source definitions remain in their existing owners.

Preserved all fifty original stylesheet selectors and declaration groups, including responsive
rules, under their rendering owners. Display-contents component hosts retain original geometry.
Production build, focused fifteen regressions and formatting pass. No budget changes, warning
suppression, new dependencies, route changes or saved-dashboard migrations. Existing unrelated
bundle/style/CommonJS warnings remain visible. Full suite passes 379 contract + 215 Angular tests
(594 total). No production changes followed the successful build/test run.

Live final acceptance completed after sign-in. Verified the two existing custom dashboards and
scopes, search, empty-result reset, adding/removing a temporary favorite, Favorites-only and empty
favorite recovery, native refresh, real New dashboard cancellation, and both asset/Site Edit links.
Both editors displayed their existing saved definitions with disabled Save/No changes; Done returned
to the catalogue through the preserved returnTo context. The Site name link opened read mode and
Back to dashboards returned correctly. Its saved Site scope currently contains zero accessible
assets, which remains explicit; no scope or relationship was changed to hide this condition.

Desktop layout matches the baseline. At 560px, mobile scope labels/actions remain readable with no
horizontal page overflow. Restored the normal 1730×1117 viewport, blank search, Favorites off and
the original no-favorites selection. No native dashboard/default/layout/binding/grant writes or
browser errors. No fixes were needed during the live pass. Viewer/engineer permission and failure
paths are fixture-tested, not a claim of new live account acceptance. Evidence:
`output/dashboard-library-cleanup-2026-11-12.png` and
`output/dashboard-library-cleanup-narrow-2026-11-12.png`.


### Configuration cleanup — 2026-11-12

Added twenty regression cases before changing production code, passing against the original page
and after extraction. Coverage includes section navigation/public connection recovery, mounted PDF
editor draft participation, theme preview lifetime, immediate color-scheme preferences/storage
failure, independent save/discard/defaults, pending unrelated drafts, normalized branding/name
visibility/optional monogram/logo sizes, validation/save failures, connection-change logout rules,
stale connection results, malformed endpoints, unauthenticated 200/401/403 responses, upload
validation/decode failures/cancellation, Stay/Leave/reload protection and native Configuration guard.

The actual ApplicationSettingsStore, forms, controls and Material dialogs run in these regressions;
HTTP uses HttpTestingController. A fixture interceptor would attach a token to regular HttpClient
requests, but both native/default and custom connection checks demonstrably bypass it and send
neither Authorization nor withCredentials. Native image decode is a browser boundary stub while
FileReader and logo envelope validation remain real. The unchanged ReportTemplateEditor is a
ViewChild-compatible boundary stub for coordinator tests; its actual preview/draft mounting was
checked live. No native settings, roles, credentials or external endpoints are modified by tests.

Extracted ConnectionSettings (24 TypeScript / 46 template lines), AppearanceSettings (29 / 76) and
BrandingSettings (22 / 144). A 29-line typed settings-form factory creates the same FormGroup and
controls once; every view shares that instance rather than copying drafts. ConfigurationPage stays
responsible for baseline/draft serialization, independent saves/discards/defaults, theme-preview
lifetime, endpoint checks, bounded uploads, report draft guard and logout/navigation. Its source is
375 TypeScript / 126 template lines, previously 406 / 365. Save/discard/reset/check/upload behavior
is unchanged. Existing PDF editor, routes, permissions, stored settings keys/schema and notification
semantics remain intact.

Each view owns its original settings-content wrapper to preserve direct-child grid and preview
geometry under Angular scoping. Small purpose-selected Sass mixins share content/help/preview rules;
all eighty-one original selectors/declarations, including responsive rules, are retained. The former
6.29 kB Configuration stylesheet warning is resolved below the unchanged 4 kB warning budget.
No suppression, budget increase or new dependency. Unrelated bundle/style/CommonJS warnings remain.

All 379 contract + 235 Angular tests pass (614 total), with production build and formatting passing.
Live administrator verification completed for the expected unauthenticated connection response,
custom-routing draft/Discard, transient Copper preview and section exit/reentry, theme Discard,
Dark/Light restoration, Branding field/visibility/monogram previews, Stay navigation and Discard.
PDF preview rendered successfully; its draft survived section switching and protected navigation
while hidden, then was discarded. Desktop/light/dark and 560px layout retained their design and
preview placement with no horizontal page overflow. Restored original settings, Light mode, default
viewport (1730×1117) and clean drafts. No Save control was used in the live app and no browser errors
were captured. Permission denials/save failures/uploads remain fixture-covered rather than live
account changes or saved branding writes. Evidence: `output/configuration-cleanup-2026-11-12.png`,
`output/configuration-cleanup-dark-2026-11-12.png` and
`output/configuration-cleanup-narrow-2026-11-12.png`.


### Viewer assignments cleanup — 2026-11-12

Added fourteen rendered workflow regressions plus four native API-boundary regressions before
changing production code. All eighteen passed the original and extracted implementations. Coverage
includes native directory pagination, saved versus absent/explicitly empty profiles, existing
catalogues including generated views, asset/dashboard/landing changes, display rotation validation,
Discard, dirty user switching, Stay/Leave, pending-save protection, expected baseline persistence,
conflict/failure retention, and invalid empty-dashboard versus valid empty-asset assignments.
New downtime-reason delegation requires the existing named-user/asset confirmation; cancellation
makes no write and confirmed fixture-only persistence retains audited API behavior. Existing
permissions are not reconfirmed when unchanged. No live delegation is enabled by these tests.

The API regressions retain the existing tenant-configuration guard, exact protected workspace PUT
payload with expected profile, authoritative attribute readback before success, mismatch rejection,
old-proxy failure and native paged users. Real form controls/Material dialogs are used with mocked
native services; API tests use HttpTestingController. No native account, profile or permission data
is written by the automated checks. Modal tests wait for closing animations before opening another
dialog, rather than suppressing focus errors or extending timeouts.

Extracted ViewerAssetAssignments (31 TypeScript / 42 template lines) and ViewerDisplaySettings
(31 / 42). Both emit typed intent and render page-owned drafts/catalogues; neither loads profiles,
checks grants or persists data. The existing scalar display-draft updates stay in the coordinator.
The original ViewerAssignmentsPage loading and mutation methods are unchanged; moving inline
markup/styles out initially reduced its source file from 403 to 239 lines plus a 52-line template. Existing save,
reason-confirmation, validation, expected-value/readback APIs, canLeave and user-selection behavior
remain authoritative. All eleven original style rule groups and responsive values are preserved,
with display-contents hosts retaining the two-column section geometry.

All 379 contract + 253 Angular tests pass (632 total), plus production build and formatting. No
budget increases, warning suppression, dependencies, route changes, grants or profile migrations.
Unrelated existing bundle/style/CommonJS warnings remain. Live follow-up after sign-in found an existing picker mismatch: cancelling dirty user switching
kept the correct original profile internally but left the native Viewer select displaying the new
user. Strengthened the pre-existing switching test to assert the native picker value; it failed
before the fix. Added an eight-line UI adapter that restores that native field to the unchanged
selected target after the existing asynchronous selectUser completes or cancels. No load/save,
assignment or authorization decision is altered. Source now has 247 TypeScript lines. All eighteen
focused tests pass with this correction. Live test drafts were discarded before the fix; no live
assignment save or downtime-reason delegation has been performed. Final production rebuild, formatting and all 632 tests pass with the correction.

Live recheck completed after sign-in. M10/M11 currently load the default unconfigured profile;
populated saved-profile and permission-expansion behavior remains fixture-covered. Temporarily
selected M12, verified its existing generated/custom dashboard catalogue, landing selection and
landing reset when that dashboard was unchecked, display rotation and interval edits. Stay now
restores m10 in the visible Viewer picker while retaining its 120-second draft. Discard restored
the original empty/default profile; switching cleanly to m11 loaded its own profile. Global App
settings navigation was guarded during a temporary asset draft, Stay retained the page, and Discard
then permitted normal App settings/Viewer assignments return. No live reason-access checkbox was
enabled and no Save assignments action was submitted. All temporary selections were discarded.

The two-column desktop and stacked 560px layout preserve their original presentation. Restored
normal viewport (1730×1117), clean m10 draft, no landing, rotation off and 60-second interval. No
browser errors, native assignment changes or permission changes. Evidence:
`output/viewer-assignments-cleanup-2026-11-12.png` and
`output/viewer-assignments-cleanup-narrow-2026-11-12.png`.


### Sites & areas cleanup — 2026-11-12

Added fourteen regression cases before changing production code; all passed the original and
extracted page. Real Material tree activation/expansion, the shared workspace collapse, original
creation/details dialogs, routed machine links and contents actions run with native service
fixtures. Cases cover roots/nested contents/unassigned machines, purpose/descendant count, native
conflict disclosure, creation versus configuration grants, loading/error/empty/retry, retained
hierarchy on failure, obsolete reads/teardown, top-level Site and contextual Area form data,
read-only machine classification, Cancel refresh after potential partial writes, failed detail
reads, duplicate/busy/destroyed dialog guards, success notifications, move handoff/cancellation
and destroyed-page move completion. Existing native hierarchy/model contract tests continue to
cover cycle validation, Site nesting rejection and create/update/readback behavior.

Extracted OrganizationTree (19 TypeScript / 43 template lines) and OrganizationContents (28 / 75).
Both take page-owned projections and emit typed selection/action intents; neither loads native
metadata, grants access, edits relations or saves hierarchy. Shared TwynixAssetWorkspace still
owns collapse/projection. OrganizationPage's complete coordinator class is unchanged, including
generation/destroy guards, native loading, create/edit/move flows, partial-close refresh and
permissions. Source reduced from 365 inline-source lines to 146 TypeScript / 48 template lines.
Creation/details/move components, native API, schemas and routes are unchanged.

Preserved all twenty original stylesheet selectors/declarations and responsive rules under their
rendering owner. Display-contents hosts preserve native navigation projection and contents layout.
All 379 contract + 267 Angular tests pass (646 total), with production build and formatting.
No budget increases, suppressed warnings or new dependencies; unrelated bundle/style/CommonJS
warnings remain visible. Baseline visual evidence: `/tmp/organization-cleanup-before/desktop.png`.

Live checks completed after sign-in. Expanded BMo → Factory → M10/M11/M12, selected the Site
and Area, verified Production purpose and three descendant machines. Loaded the existing BMo
and Factory edit fields and cancelled both dialogs. New subarea correctly preselected
BMo › Factory; New site showed Top-level location with no parent. Cancelled both. The Factory
move dialog showed current parent BMo and available destination Sites; cancelled without moving.
Collapsed/reopened Locations while retaining Factory selection. The M10 contents link opened
its existing asset page; browser Back returned to Sites & areas. Refresh retained all three
original Sites and their hierarchy. No browser errors were recorded.

Desktop and stacked 560px layouts visually checked. Restored normal viewport, All locations,
collapsed tree roots and expanded Locations navigator; Dark mode unchanged. No Create, Save
changes or Move asset confirmation was submitted; no live hierarchy or relationship writes.
Evidence: `output/organization-cleanup-2026-11-12.png` and
`output/organization-cleanup-narrow-2026-11-12.png`.
