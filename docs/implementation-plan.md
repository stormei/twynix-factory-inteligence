# TwynIX Monitoring implementation plan

## Active direction from 2026-10-06

Follow the latest focused direction in [TwynIX Monitoring concept](twynix-monitoring-concept.md). This standalone product serves small machining workshops; TwynIX Studio remains the broad engineering platform. Pause the earlier same-day SVG/HMI migration and presentation-database proposal. Historical checkpoints below retain their evidence and unresolved acceptance gates.

Current increment: native Site → optional nested Areas → Machines organization, with Production/Warehouse/Utilities/Other area purposes. The Sites & areas workspace creates containers and assigns equipment; a shared collapsible monitoring tree scopes Overview/Assets by native descendants and opens machine dashboards. Manage locations is an administrator action inside that navigator. See [ISA-95 alignment](isa95-alignment.md). Compilation and 234 tests pass. Native create/move/readback acceptance remains pending because live sign-in timed out through the configured proxy on 2026-10-06. No new location assets or relations were written during this check.

Next acceptance gate: verify one customer-chosen site, nested production area and warehouse, create/readback and machine move/readback, cycle rejection, and denial for non-admin accounts through the deployed proxy. Keep telemetry subscriptions, asset defaults and calculation bindings unchanged. The multi-request relation move is explicitly single-editor and may report a partial save; refresh/reconcile before retrying. Do not expand into ERP/MES or full OEE as prerequisites.

## Original factory solution target

Deliver one reliable machine-availability workflow: find a ThingsBoard `MACHINE`, understand its configured `machineState` and derived ActivityMonitoring signal, see their current values and source timestamps update live, then inspect bounded short-term history from ThingsBoard. Add long-range IoTDB history through TwynIX later. Do not show an availability percentage until its planned-time basis is defined.

ThingsBoard remains the asset and realtime system of record and serves as the temporary POC historian. IoTDB remains the intended long-term historian. Angular presents and configures the Factory model; it does not calculate industrial state. V1 supports the canonical `machineState` values RUNNING, IDLE, STOPPED, SETUP, and FAULT, plus ActivityMonitoring as an availability input/history signal. Scope is machine availability only; full OEE, performance, quality, and loss analysis are excluded. Keep the default Brunvoll brand replaceable through a small app-level brand configuration. Do not build a generic twin editor, command system, AI, or placeholder analytics pages as prerequisites.

## Current baseline

- Angular shell, authentication, machine directory/detail, two-tab machine editor (machine details and a dedicated State monitoring workspace), read-only telemetry browser, and realtime clients exist.
- The machine directory and grouped realtime query use ThingsBoard Entity Data over the existing proxy.
- The machine editor writes native asset identity and the five Factory model SERVER_SCOPE attributes. The state-mapping editor defines StateMonitoring, and the same generated ThingsBoard Calculated Field emits ActivityMonitoring `machineActive` from `RUNNING`.
- Strict Angular compilation and all seventeen contract/realtime/calculation-builder tests pass.
- The local app authenticated through the configured TwynIX proxy. The authenticated machine directory and overview returned an empty MACHINE set; no live machine/model or realtime subscription could be validated.
- The telemetry browser initially hit HTTP 400 on `/api/user/devices`. It now uses grouped ThingsBoard Entity Data queries for DEVICE and ASSET sources and successfully loaded 124 sources during a live check. The shared picker in the machine editor resolved `Pump-P501` keys and read a `flowM3h` sample; it detected the sample as numeric. The sample timestamp is preserved and remains visible; this old sample is not evidence of current operational state.
- The machine editor now provides a visual source-value mapper for the standard states `RUNNING`, `IDLE`, `STOPPED`, `SETUP`, and `FAULT`. It generates a fixed ThingsBoard Script Calculated Field that writes `machineState` and `machineActive` (`true` only for `RUNNING`) on the MACHINE asset. Users map source values and test them through ThingsBoard; they do not write TBEL. Live calculated-field provisioning and test-script API compatibility against the deployed ThingsBoard and TwynIX proxy still need verification.
- The production build succeeds with Angular CLI disk caching disabled. The default cached build reproducibly aborted in the native LMDB cleanup path with exit 134. Production output is 650.9 kB initial (150.9 kB over the current warning budget); application/component style budgets also warn.
- Exact live ThingsBoard and TwynIX revisions, asset/model reads and writes, Entity Data filtering behavior, and both WebSocket flows remain unverified end to end.
- No authorized logical-history API or Factory IoTDB chart flow is connected.
- Production builds pass with Angular CLI disk caching disabled; review the outstanding production bundle and style budget warnings before release packaging.

## Ordered implementation gates

### 0. Verify and provision the machine-state mapping

Use the visual editor to select one real DEVICE/ASSET status key, map every observed raw value to a canonical state, test each row in ThingsBoard, then create or update the MACHINE-level Calculated Field through TwynIX. Verify both output keys, source timestamps, WebSocket updates, and the active-time result for each canonical state. Unmapped raw values must not overwrite current state.

**Exit gate:** the app can save and reopen the visual mapping; the generated field passes ThingsBoard testing and emits the expected `machineState` and `machineActive` values. Permission and live compatibility are not yet verified.

### 1. Stabilize the integration baseline

Verify the exact running ThingsBoard CE and TwynIX proxy revisions. Recheck the proxy's caller-token authentication, asset and SERVER_SCOPE write policies, Entity Data query access, and WebSocket upgrade path against the deployed services. The local production build currently succeeds with Angular CLI disk caching disabled; review the bundle/style budget warnings and keep strict type checking and tests green.

**Exit gate:** production build succeeds; the app can sign in through the configured proxy; denied operations stay denied; no parallel backend or credentials are added. Sign-in and build are verified locally; target revisions, permissions, and denied-operation behavior still need verification.

### 2. Create one real MACHINE from the Factory form

Use one explicitly chosen test machine. Confirm the actual telemetry source entity and key in ThingsBoard/Telemetry Browser before saving. Ensure the editor does not silently present a default key as real machine telemetry. Create and edit the native `MACHINE` plus its `identity`, `telemetry`, `capabilities`, and `presentation` attributes; verify the machine appears in the directory and reloads with the same model. Do not add template authoring yet. The source browser now returns real entity lists; a test-machine choice and write verification remain outstanding.

**Exit gate:** a saved asset survives refresh; the persisted model passes the Factory validator; it references a real ASSET or DEVICE signal; permission failures and partial-write failures recover clearly.

### 3. Verify the live operational slice

Validate the machine page's progressive path: Factory model, latest ThingsBoard value, then realtime subscription. Test MACHINE-asset and external DEVICE sources, source timestamps, missing values, temporary disconnect/reconnect, and unsubscribe on navigation. Verify the grouped machine list/overview query returns the Factory `type=MACHINE` set and updates only requested derived current-state values. Do not infer `OFFLINE` from freshness or calculate state in Angular.

**Exit gate:** one real machine shows the correct latest value and timestamp; a new ThingsBoard value updates the UI; navigation closes subscriptions; reconnect works; the overview displays all intended machines without one request/socket per machine.

### 4. Add authorized long-term historian access to TwynIX

Confirm the exact Apache IoTDB 2.x release before relying on its schema or query behavior. Inspect the current proxy revision again, then extend the existing proxy with a bounded logical-history endpoint. The caller supplies MACHINE ID, logical telemetry IDs, time range, and point limit; TwynIX validates the model and caller access, resolves storage paths server-side, and returns typed values with original timestamps. Keep generic IoTDB SQL and physical paths out of the normal Factory frontend.

**Exit gate:** authorized reads return bounded number/boolean/string histories; unauthorized assets, unknown signals, malformed ranges, partial failures, and IoTDB outages have tested responses. Historian latency/outage does not delay current machine state.

### 5. Deliver the first history experience

The first normalized `machineState` timeline uses bounded ThingsBoard time-series reads and ECharts. Once the authorized logical-history API exists, add long-range history for generated ActivityMonitoring `machineActive` and `machineState` through it. Keep current value/realtime and historical loading independent. Add aggregation controls only where the signal type supports them; never average categorical states.

**Exit gate:** a user can compare live state with a bounded historical view; slow/failing history leaves the current-state panel usable; chart point counts remain bounded.

### 6. Prove delivery and recovery before release

Configure the ThingsBoard Rule Engine historian queue and MQTT delivery to IoTDB using the master plan's in-memory queue and QoS/retry requirements. Test planned IoTDB stop, backup, restart, and catch-up while ThingsBoard remains running. Document and test the official IoTDB backup/restore procedure. Verify deployment settings and Factory configuration permissions.

**Exit gate:** planned historian downtime does not lose events under the stated v1 guarantee; restore and queue recovery are repeatable; production build, auth, access, realtime, history, and backup acceptance checks pass.

## Scope decisions

- Machine templates remain later work. If introduced, instantiate by copying model data; existing machines must not inherit later edits at runtime.
- Do not implement commands, machine control, a generic capability engine, arbitrary TBEL editing, full OEE, performance/quality calculations, AI, or generic reports in this v1 path.
- Do not expand placeholder Analytics, Reports, or Insights pages until a real API-backed user task is defined.
- After each gate, update this plan and the reuse assessment with verified behavior; distinguish source inspection from live-service evidence.

## Approved extension: ISA-95 equipment organization

Additive equipment metadata and external role/physical-asset references are implemented in the existing machine identity editor. Shared organization filters scope Machines and Overview using the grouped ThingsBoard Entity Data query. Existing assets remain compatible. See `docs/isa95-alignment.md` for the intentionally limited profile and future MES/ERP integration gates. This does not complete the historian/reporting gates or implement a relation hierarchy editor.

## State-change widget with temporary ThingsBoard history

A focused `stateChanges` dashboard widget is available for machines with StateMonitoring. It presents the latest normalized state independently from a bounded ThingsBoard history query (`agg=NONE`, newest 5,000 samples, selectable 5/15-minute and 1/8/24-hour ranges) and one Apache ECharts segmented timeline. Users can zoom in/out, reset, or click a band to focus on a time interval without another history request. Source timestamps are preserved, missing-sample intervals remain unassigned, and a limit warning prevents partial results appearing complete. Recent transitions omit changes across data gaps. IoTDB remains the future long-range source; do not use the proxy's path-taking IoTDB query.

## Availability Generator gate — 2026-09-30

User approved a dedicated Generator/TBEL Rule Chain targeting the reported ThingsBoard 4.4 installation. The prototype and Machine03 import are prepared under `tools/availability-rule-chain`; thirteen live script-engine checks and all 80 application contract tests passed. Initial provisioning was blocked by TwynIX's denied `POST /api/ruleChain` route; the source update and subsequent manual deployment resolved that blocker. Apply the prepared narrow tenant-admin policy patch to the deployment, then verify Generator execution, history enrichment/page boundaries, saved `availabilitySummary`, known controlled states, late samples and restart behavior. Do not mark availability complete or expose a percentage in Angular until that gate passes. Today-only recomputation precedes historical finalization, shift reports and fleet scaling. See [production-calendar.md](production-calendar.md) for scope, artifacts and deployment steps.

Machine03 runtime verification subsequently passed: the dedicated 60-second Generator chain persists `availabilitySummary` after multi-page history integration. Corrections for acyclic graph topology, explicit TBEL routing lists and inclusive history starts are verified. Temporary diagnostics were removed, automatic updates observed, and the tenant root preserved at version 25. All 83 app/graph tests and 15 live TBEL checks pass. Today's report remains INCOMPLETE because of source gaps; no percentage is fabricated. The next UI milestone is to consume this authoritative snapshot with coverage/freshness rather than calculate it in Angular. Controlled live test data, restart recovery, prior-day finalization and fleet scaling remain distinct acceptance gates.


### Compact replacement — approved 2026-09-30

The 306-node availability chain is superseded and confirmed deleted. Its replacement `2f47c320-bd0e-11f1-85c9-edfb6732e4f4` uses a fixed nine-node Generator flow with one 1000-observation batch per tick, a checkpoint persisted with the result, and five-minute tail replay. It is installed through the same TwynIX save routes; no new backend or root-chain changes. Seventeen live TBEL fixtures pass, including retry, catch-up, late-tail correction and sample expiry. Live catch-up completed with matching duration totals, and a newer automatic one-minute snapshot proved checkpoint reuse. All 83 app/graph tests pass. Final configuration, root version 25 and old-chain HTTP 404 were verified; details are recorded in `production-calendar.md`. Historical finalization, older late-data backfill, process restart and fleet capacity remain separate gates.


Individual KPI telemetry is now published alongside `availabilitySummary` from the same TBEL result and tick timestamp. Live Machine03 readback verified 20 scalar keys, retained checkpoint progress and unchanged duration totals. Scalar/summary parity and invalid-percentage omission are checked across the 17 live fixtures; all 83 app/graph tests pass. Daily snapshots remain cumulative and are not finalized multi-day reports. See `production-calendar.md` for keys and consumer validity rules.


Today’s elapsed scheduled-time presentation is implemented as an Availability dashboard widget and fallback machine panel. It consumes only ThingsBoard reports and protects percentages with period, timestamp and freshness checks. Development/production builds pass (production reports existing bundle/style budget warnings), and all 89 tests pass, including six report presentation cases. Finalized shift/day/week reports remain out of scope for this widget.


## Approved product milestones — Tulip / MachineMetrics, 2026-10-01

Implement in this order, using existing ThingsBoard/TwynIX infrastructure:

1. **Setup verification:** read saved state definition, measurement count, calendar, calculation metadata and default dashboard. Distinguish configured from verified current state and availability; link missing items to their existing editor section.
2. **Shop-floor overview:** compact machine tiles with state, freshness, today's valid availability, downtime and planned-time context. Grouped Entity Data subscription, organization/search/attention filters, default-dashboard drill-through. No fleet percentage from averaging machine percentages.
3. **Synchronized machine timeline:** canonical state, selected measurement trends and schedule bands on one zoomable clock range. Historian remains independent of current state; missing observations stay explicit.
4. **Finalized availability reports:** prove prior-day/shift finalization, calendar revision attribution, restart recovery and late-data handling before comparisons/exports. Supply server reports rather than computing period KPIs in Angular.
5. **Machine templates:** copy model, measurement presentation and dashboard presets on creation; require explicit source mapping, never clone live calculated-field entity references blindly.
6. **Downtime review / Pareto:** approved availability extension. First establish authoritative event IDs/intervals and an audited ThingsBoard-compatible annotation contract. Reasons annotate source events without changing measured state or denominator. Duration/event-count reports come from server results.
7. **Actionable alarms:** reuse ThingsBoard rule/notification infrastructure; prove deployed API permissions and scheduled-time behavior before exposing configuration.

First implementation adds the saved-configuration checklist to Machine details and replaces the repeated overview table with grouped live machine tiles. Verification evidence is recorded after the live review; later milestones above are not implied complete by the presence of charts or configuration controls.


Milestones 1–2 verified on 2026-10-01: production build passes (bundle/style warning budgets remain), all 99 tests pass. Live grouped overview showed three machines through TwynIX, including Machine03 and machine002 summaries with invalid percentages hidden and coverage/durations preserved. Search narrowed to one machine and the stopped/fault filter narrowed to the currently stopped machine. Machine03 checklist read back configured state, four measurements, calendar, the matching availability calculation and default dashboard; live verification correctly showed current state verified with incomplete availability. These are read checks, not a claim that all setup or calculation acceptance gates have passed.


Milestone 3 implemented — synchronized machine timeline (2026-10-01): Reuses existing ThingsBoard/TwynIX history APIs and the canonical state segment model. State history and up to three configured numeric measurements load independently; request cancellation and generation checks protect range changes and view destruction. Calendar windows use saved effective revisions, IANA timezone, breaks and exceptions. Shared ECharts cursor, slider, pan, zoom buttons and reset control only the loaded viewport. Presets and custom queries are bounded to 24 hours; the existing 5,000-state/1,000-measurement sample limits are disclosed. Numeric gaps break lines; tooltip values identify their sample timestamps. Current state retains the existing grouped subscription while hidden dashboard signals are unsubscribed. Dashboard layouts remain unchanged.

Verification: 104 contract tests pass, including schedule timezone, closed exceptions, clipping, overnight daylight-saving transition, numeric gap/zero preservation and bounded/missing calendars. Production build passes with existing bundle/style budget warnings. Machine03 live review verified independently updating current state, populated numeric lanes, three-measurement selection limit, preset/custom ranges, invalid-range feedback and a saved midday break projected at 12:00–12:30 Europe/Oslo. Light/dark themes and zoom controls were reviewed. This is a recorded-history investigation workspace; finalized shift/day reports and the remaining calculation acceptance gates remain milestone 4.

Responsive check at 390px passed after stacking disclosure controls: the custom-range panel stays within the viewport. Returning to Dashboard restored live measurement readings and grouped connection status. Final live console review reported no warnings or errors. Screenshot: `screenshots/machine-timeline.png`.

## Automatic machine overview — implemented 2026-10-01

Saved measurements and enabled capabilities now generate a read-only overview through the existing dashboard widgets, without storing copied layouts. Gauges inherit configured ranges, numeric history uses existing ECharts trends, and state/calendar configuration adds history and authoritative availability presentation. Automatic view is available in dashboard tabs and the editor tree, and can be selected as default. Existing custom defaults/layouts remain preserved. Verified against Machine03 live data; build and 107 contract tests pass. Calendar configuration still requires a separately enabled and verified ThingsBoard calculation for valid availability.

## POC completion pass — 2026-10-02

Machine-save readback, measurement display defaults, automatic-dashboard setup verification, saved mapping checks, native/portable measurement templates and browser-local saved views are implemented. Templates require explicit source mapping and strip machine-specific runtime configuration. Production build and 136 contract tests pass; current-day and daily generated TBEL fixtures passed against the live script-test API. Native template save/load was verified; machine instantiation/provenance is a separate live acceptance gate. See [poc-completion.md](poc-completion.md) for evidence and ordered remaining deployment/pilot gates.

## Monitoring workflow delivery checkpoint — 2026-10-03

User-approved additions 1–6: connected downtime review, completed-shift reporting/comparison, native MACHINE alarm inbox, actionable reason drill-down, commissioning template progress and shared notes/handover. Code is implemented using existing Angular/ThingsBoard/TwynIX infrastructure. The combined TwynIX patch is prepared against upstream 0c0633b89af559818b1a5fc8732287c81da31c76 and applies cleanly; it has not been published or deployed. Existing chains are unchanged; new shift calculation is enabled explicitly per machine from Reports.

Next acceptance gates, in order: deploy proxy extension; verify live notes/reason write/reopen/conflicts and viewer rejection; run the new shift TBEL fixture harness and verify actual Generator output/restart; verify native alarm read/acknowledgement; complete template instantiation/provenance. Browser automation timed out during this pass. Build plus 151 app and 70 proxy tests pass, but those results do not close live gates. Details: [monitoring-workflows.md](monitoring-workflows.md).

## Proxy publication — 2026-10-03

User authorized commit and push to main. Published commit `270cb2a` ([GitHub commit](https://github.com/stormei/twynix-proxy/commit/270cb2a)) includes audited downtime review and shared notes/handover; 70 proxy tests passed. The code is now on upstream main, so pull main and use the existing manual deployment/restart procedure instead of applying the historical patch. Running-service deployment and live acceptance remain unverified.

## Completed: SVG factory floor overview (2026-10-04)

- Added Tiles / Floor layout mode, a FACTORY selector and native factory creation.
- Added SVG machine palette placement, reposition/resize, areas, walls and labels, properties overlay, palette collapse, zoom/pan, grid snapping and undo/redo.
- Reused authorized grouped overview telemetry; machine links open the default dashboard, stale readings remain last-known state, filters dim markers.
- Added bounded schema validation, navigation/unload draft protection and native SERVER_SCOPE floorPlan save with preflight comparison and readback.
- Production build passed; all 156 tests passed. Live browser checks confirmed machine palette drag, marker movement, snapped area coordinates, draft cancellation, native save/reload and machine-dashboard navigation. Test placements were removed afterward; a blank Shop floor FACTORY is available for the real layout.
- Single-editor POC scope; atomic concurrent editing and imported floorplan files remain future work.

## Completed: floor measurement widgets and graphics (2026-10-04)

- Added machine-bound values, ECharts dial/ring/linear gauges and trends to the floor palette, inheriting saved measurement quantity/range/precision.
- Added one grouped floor-measurement subscription, deduplicated bindings and timestamp ordering; viewport/document visibility and teardown stop unnecessary subscriptions.
- Added bounded local PNG/JPEG/WebP uploads, raster optimization, embedded floorPlan storage and contain/cover fit, with existing drag/resize/properties/history protection.
- Production build and 158 tests passed. Live browser tests confirmed matching value/gauge telemetry, bitmap upload, widget movement/resize and draft cancellation. Existing Hall C layout retained; no test additions saved and no proxy changes needed.

### UX refinement checkpoint — 2026-10-04

Completed the six workspace refinements: compact floor controls and fullscreen; shared toolbar/tab and Save/Discard presentation; scoped overview/factory/map context restoration; scale-aware canvas typography and progressive measurement detail; numeric sparklines and explicit optional operating-band display metadata; actionable provisioning/report empty states and a finalized daily availability trend. Browser checks covered map restoration after machine navigation, fullscreen picker visibility, a temporary measurement sparkline, safe draft discard, and missing-availability setup links. Existing factory layouts were preserved. Contract suite: 161 passing tests. Production build passes with existing size/PDF dependency warnings.

## Product progression — small-factory monitoring (2026-10-04)

The product centers on configuring a MACHINE once and reusing its measurements, state, calendar and cameras in operator monitoring and management workflows. Custom dashboard engineering remains optional. Prioritize reliable operational workflows over more chart types.

1. **Operator monitoring:** viewport-filling tile/floor display, clear connection/freshness, safe exit and no engineering controls; attention ordering for management. Implemented in this increment, using existing grouped telemetry.
2. **Pilot reliability:** exercise disconnect/reconnect, auth expiry, overnight schedules, incomplete coverage and server restart with real machines; document deployed versions and proven operating limits.
3. **Loss investigation:** validate finalized day/shift → downtime event → reason review → Insights flow against live service, including permission denial and stale report conflicts.
4. **Commissioning:** verify template creation and complete new-machine setup with a first-time engineer; shorten only steps that retain source binding, ThingsBoard mapping tests and readback.
5. **Management reporting:** validate comparable shift/daily evidence and PDF exports on pilot data before introducing further summaries. No fleet percentage averaging.
6. **Release readiness:** viewer/operator authorization, multi-writer journal limits, deployment/backup acceptance, browser/accessibility and high-machine-count testing; then long-term IoTDB retention through the approved API.

These are successive acceptance gates, not claims that unverified production behavior is complete. Keep machine control, performance/quality OEE and speculative AI outside this increment.

## Commercial workflow refinement — 2026-10-05

Added completed-day asset comparison, evidence-preserving CSV/report drill-through, recorded-loss Pareto, bounded Gridster undo/redo, same-asset widget/dashboard duplication, focused asset monitoring Display, asynchronous reporting setup and current-reading timestamp ordering. These are presentation/workflow improvements over existing native data; no new backend, permissions, industrial-state or KPI engine. Added branded comparison PDF preview/export, narrow-screen overflow and keyboard focus fixes, and quiet out-of-scale gauge cues. Production build and 190 contract tests pass. See [commercial-workflow-refinement.md](commercial-workflow-refinement.md) for scope and acceptance evidence. Deployment/pilot gates remain separate from feature implementation.

## Viewer workspace — 2026-10-06

Implemented read-only My assets landing, single-asset default-dashboard redirect after complete grouped inventory, authorized asset switching and named dashboard tabs. Viewer accounts hide engineering navigation, location tree, breadcrumbs and configuration actions. Native merged grants determine presentation; native ThingsBoard remains the authorization boundary. Dashboards inherit asset access, with no per-dashboard ACL introduced.

Validation: production build passed with existing size/CommonJS warnings; 234 existing tests passed. Live management account displayed M10/M11/M12 and opened M10 through its default dashboard; authorized asset selector was exercised. M10 operator account opened its sole asset automatically and hid the switcher. The deployed assets tested expose only the automatic dashboard, so multi-custom-dashboard switching remains a pilot acceptance check. Permission grants and server configurations were not changed. Evidence: output/viewer-dashboard.png and output/viewer-single-asset.png.

## Viewer monitoring refinement — 2026-10-06

Implemented state-tinted viewer cards with shared authoritative availability validity gates, freshness separated from reported state, and replay-resistant grouped readings. Added integrated asset-name selector and compact Details menu to existing read-only Timeline/Alarms/Notes/Reports routes. Viewer selector uses friendly names, alphabetical ordering and no pin controls; engineering behavior remains unchanged.

Validation: production build passed (existing size/CommonJS warnings), 239 tests passed, including missing/stale/future timestamp presentation, snapshot membership and replay ordering. Live management checks confirmed the three authorized assets, default dashboard entry, friendly asset switching, Timeline and return to dashboard, and light/dark rendering. Existing administrator workspace was also observed unchanged. Source access remains separate: M11 spindleSpeed is denied for management and correctly displayed as unavailable; no grants were broadened. Custom multi-dashboard and physical tablet acceptance remain pending. The browser viewport override did not change its actual viewport, so no responsive live-test claim is made. Evidence: output/viewer-assets-polished.png and output/viewer-dashboard-polished-dark.png.

## Viewer delivery — 2026-10-07

Implemented six viewer improvements: presentation assignments/landing, scoped measurement
source support and access inspection, active-alarm card links, current-shift summary,
dashboard discovery previews, and selected-asset display rotation. See
`docs/viewer-workspace.md` for deployment and acceptance gates. Assignment persistence
requires the prepared proxy patch; raw M11 source access remains a native permission
configuration task. Current-shift TBEL fixtures passed natively, but its new chain has
not been activated on live assets. These gates must not be reported as deployed completion.

## Scoped operator downtime reasons — 2026-10-07

Implemented the asset-local completed-stop queue, explicit per-asset reason permission,
separate annotation/preparation capabilities, draft guards and existing audit-safe saves.
The combined proxy patch targets upstream 270cb2a and includes pending viewer workspace
routes. Activation requires proxy deployment and explicit saved delegations; no live
account permissions or reasons were changed. Current-day live events and journal capacity
resolution remain separate milestones. See `docs/operator-downtime-reasons.md`.

## App increment — 2026-11-02: investigation workflow

MTConnect gateway work is deferred at the user's request. Continue focused app monitoring work.
Connect existing Trends to saved numeric measurements, native alarm details and downtime review.
Keep original timeline actions, source ranges and review/alarm filters, and provide contextual return
links in both analytical views. Engineering measurement investigation selects one saved signal and
15 minutes of history; the existing route guard protects drafts. Validate numeric measurement IDs
against the current loaded model and reuse safe workflow-origin normalization. No new navigation
section, telemetry ingestion, persisted model change, proxy endpoint or native permission is needed.

Verification: 365 automated tests passed and the production build completed (existing bundle/style
and CommonJS warnings remain). In the running app, M11's saved spindleSpeed measurement opened
a single-signal 15-minute Trends view, returned to the same measurement and retained the original
Assets destination through Done. The existing leave guard retained an unsaved draft when Stay was
chosen; the draft was restored without saving. Alarm and downtime entry points compiled but their
event-specific round trips were not exercised live during this increment. No business data was saved.

## Asset representation image — 2026-11-02

Implemented an independent Asset details image editor with proportional preview, upload/replace,
remove, Save/Discard, inline validation and existing route/reload draft protection. Extracted the
existing floor raster processor into a shared utility without changing its limits. Optional
presentation.image uses existing caller-authorized preflight/readback; no proxy route or storage
service was added. Existing dashboard fields and legacy normalization retain images; portable
machine templates omit instance imagery.

Verification: 368 automated tests pass; production build passes with existing warnings. Live M11
checks covered PNG processing/preview, Save/readback, reopening in a fresh signed-in tab, Remove
as a draft, Discard restoring the saved image, confirmed removal and unsupported SVG rejection.
The existing unsaved-change dialog retained the upload on Stay. Console errors were empty.
The generated test picture was removed with verified save; M11 returned to its original no-image
setting, with no pending draft. Other native configuration and saved dashboards were preserved.

## Floor marker image references — 2026-11-03

Added optional Show asset image to selected SVG machine-marker properties. Floor persistence stores
only the boolean plus existing machine reference; four concurrent bounded static presentation reads
resolve visible authorized images. Existing grouped state transport is unchanged. Missing images
fall back to the previous marker. Enabling increases only draft geometry, with undo/redo and normal
layout save. Native model, placement, permissions and dashboards are untouched.

Verification: 369 tests and production build pass (existing warnings remain). Live BMo draft verified
adding M11, enabling the checkbox, marker resizing, missing-image fallback, Undo and confirmed Discard.
Restored original Asset tiles preference; no layout or asset configuration was saved. Actual photo
rendering on a populated native floor and restricted-account image reads remain live acceptance checks.

## Machine Replay — 2026-11-06

Implemented Replay inside Trends using existing bounded native history and the shared ECharts
renderer. Transport includes 1×/10×/60× playback, restart, native keyboard scrubber and previous/next
recorded state-transition/alarm-creation navigation. A single lightweight graphic overlay follows
the selected instant across lanes; playback does not rebuild series or request data per tick.
Readouts use actual preceding source observations and the existing plotted gap policy, retaining
zero values and source timestamps without interpolation or numeric extrapolation. State rendering
uses existing historical segments. Replay/live are mutually exclusive; range/zoom/loading, modal
inspection, hidden/suspended pages and teardown pause playback. Close restores trigger focus.

Verification: 373 tests pass and production build succeeds with existing warnings. Native M11
checks covered 15-minute spindle/state history, next-event seeking, playback, 60× speed, Pause,
keyboard End, zoom pausing/scoping, replay/live exclusivity and closing/focus restoration. Fixed a
Material button query/focus bug found during browser testing; final close restored Replay focus,
with no new console errors after the correction. Evidence: output/machine-replay-2026-11-06.jpg.
No native asset, telemetry, permission or dashboard configuration was saved. Only one configured
numeric lane was available in the live test; multiple lanes, recorded-alarm stepping, physical
background/suspend and restricted-account checks remain acceptance cases. Pure tests verify gap,
zero, no-future observation, event-boundary and playback end/speed behavior. Local dev server was
started for verification and remains running on 127.0.0.1:4200.

## Tested asset editor extraction — 2026-11-11

Added Angular CLI/Vitest/jsdom HTTP, route and rendered-section regression tests before extracting
Details, Cameras and Attributes into focused signal-input/output components. Kept the shared typed
form and all save orchestration, native guard/persistence paths and draft ownership unchanged.
`npm test` now runs both existing contracts and Angular tests. 373 contract + 15 Angular tests pass;
production build passes. Live M12 layout, draft retention and original-dashboard return checked
without saving native data. See docs/angular-cleanup-2026-11-11.md for scope and evidence.

## Measurements editor extraction — 2026-11-11

Added five controller regressions and ran them successfully before extracting the existing
measurement form/source preview into `AssetMeasurementsSection`. Parent save/discard, validation,
source uniqueness, confirmation, native grants and persistence remain unchanged. Added eight further
interaction/integration tests, including the encapsulated QUDT reset and real route leave guard.
401 tests pass (373 contract + 28 Angular); production build passes with existing warnings.
The original markup/styles and responsive breakpoints are retained. Live visual checks were blocked
by rejected sign-in credentials; no deployed data was saved. See docs/angular-cleanup-2026-11-11.md.


## Live measurements acceptance — 2026-11-11

Verified M12 measurement editing, cross-measurement draft retention, native Save/reopen/readback,
restoring the original saved value, Discard, Stay/Leave and exact dashboard return. Fixed rejected
decimal recovery: the existing Discard action now appears for display errors and restores rejected
native field text as well as the model. Added a failing regression first and a parent/child guard
regression. Confirmed the corrected behavior, range/band and QUDT discard, and Trends round-trip
live after reload. 403 tests and production build pass with existing warnings. Original saved values
are restored; no design, permission, binding, dashboard or industrial-calculation changes. See
`docs/angular-cleanup-2026-11-11.md` for scope and the final screenshot.


## State monitoring presentation extraction — 2026-11-11

Passed ten new regressions before extracting `MachineStateMappingTable` from the existing state
mapping editor. Kept the original controller, row mutations, saved mapping loader, native test and
asset/calculated-field save paths. Original outer section geometry and markup remain; scoped table
styles moved with a shared heading partial. Added one source-selection wiring regression afterward.
414 tests (373 contract + 41 Angular), production build and formatting checks pass. Live M12 verified
saved rows, native test success, draft leave protection, restored row/add/remove and clean final
status without saving anything. Calculation code, permissions, schemas and saved data are unchanged.
See `docs/angular-cleanup-2026-11-11.md` and `output/state-monitoring-cleanup-2026-11-11.jpg`.


## Human-maintainable calendar extraction — 2026-11-11

Passed eight regression tests before splitting the existing calendar into its edit/save controller,
`MachineCalendarGrid` for FullCalendar presentation and `MachineCalendarEntries` for pattern/override
lists. Kept all date/revision policy, dialogs and native persistence in the original controller.
Added two callback/projection regressions afterward. 424 tests (373 contract + 51 Angular), production
build and formatting checks pass. Live M12 verified saved views, completed-day protection, a future-day
draft, list editing, Stay and Discard restoring the original schedule, without any native save.
FullCalendar emitted two transient ResizeObserver mount warnings; no functional failure was observed
and no suppression was added. Availability calculations, native grants, schemas and saved data are
unchanged. See `docs/angular-cleanup-2026-11-11.md` for ownership, evidence and limits.

## FullCalendar resize callback fix — 2026-11-11

Reproduced the mount warning and traced it to FullCalendar 7.1.0 synchronously committing size-related
DOM changes within its ResizeObserver callback (upstream #8082). Added a version/source-checked,
idempotent ESM compatibility patch applied on installation/start/build/tests, coalescing that flush
into the next animation frame. Observers and error reporting remain active; no suppression or extra
dependency. Six regression tests cover scheduling, errors and install/upgrade safety. 430 tests and
production build pass. Repeated remounts, Week/Day/Month, 1280/640 resizing, hide/show and a cancelled
drag in the running app produced no post-fix errors. Original viewport and saved configuration are
retained; no native writes. Review/remove the documented patch when upgrading FullCalendar. See
`docs/angular-cleanup-2026-11-11.md` for evidence, maintenance and limits.

## Nameplate and QR cleanup — 2026-11-11

Added eight regression tests before extracting the shared-form renderer and QR preview/download
component. The editor retains one FormGroup and the original validation, draft, Discard and save
contract; native persistence remains in the asset editor. Components are 88/38/80 TypeScript lines
with separate templates/styles and a small download helper. SVG label output matches the original
byte for byte for the escaped-label fixture. All 438 tests and the production build pass. Live M12
checks verified QR generation, draft retention, route protection and Discard; restored original values
and local preview settings with no native write or browser errors. Design, permissions, calculations,
schemas and saved data are unchanged. See `docs/angular-cleanup-2026-11-11.md` for evidence and limits.

## Asset dashboard editor cleanup — 2026-11-11

Added thirteen regressions before extraction, covering the real editor controls, draft/history,
registered sources, geometry changes, confirmation, save/readback failures and navigation/native
route guards. Split the 489-line template into a 75-line composition of toolbar, widget library,
Gridster/sample canvas and stateless properties components (24/48/85/55 TypeScript lines). The
520-line parent retains one draft/history and the original persistence/leave/validation policy;
small presentation helpers own the existing tool catalogue and widget defaults. No dependency,
schema, permission, saved-dashboard or calculation change. All 451 tests, production build and
formatting pass. Live baseline captured before refactoring; final M12 checks verified overlay geometry/focus,
keyboard/body movement, palette/add, undo, cancelled removal and guarded navigation. Discarded all
test edits and reopened the original four-widget dashboard with identical geometry, Saved status and
no browser errors. No live writes made. The separate Site editor is unchanged.
See `docs/angular-cleanup-2026-11-11.md` for ownership, evidence and remaining acceptance.

## Site dashboard editor cleanup — 2026-11-11

Added seventeen pre-refactor regressions (rendered editor/coordinator and native HTTP save tests),
then one async-scope regression after extraction. Toolbar, library, Gridster canvas and stateless
properties now have focused components; one page-local draft object owns existing widget edits,
and a page-provided read helper owns the existing grouped subscriptions/bounded source reads.
The page retains native permissions, viewer/scope projection, saved baseline/defaults and writes.
Controller/template reduced from 874/396 to 596/199 lines without a new model/store/backend.
All 469 tests, production build and formatting pass. Save/readback preserves unrelated Site
presentation and rejects stale expectations; routes, defaults, schemas and permissions remain.
Live verification completed: inspector/focus, palette/add, keyboard movement, removal cancellation,
Stay, default/scope draft controls and guarded Cancel back to the catalogue. Reopening restored the
original three widgets and exact geometry/default setting, No changes and disabled Save; no browser
errors or live native writes. The Site has no assigned assets; source binding is fixture-tested. See `docs/angular-cleanup-2026-11-11.md` for ownership and limits.

## Reports page cleanup — 2026-11-11

Added twelve pre-refactor routed regressions, then two command/lifecycle regressions after extraction.
Split shared type selection, report toolbar, daily results and daily details into small components;
page-scoped exports retain frozen PDF context/preview and exact CSV output. The page remains the
single owner of authorized directory/scope selection, report reads/parsing, request cancellation,
URL context, setup permissions and detail focus. Controller/template reduced from 531/373 to
458/166 lines; existing comparison/shift/downtime tools remain separate and unchanged. No calculation,
permission, schema, backend or saved-data change. All 483 tests, production build and formatting pass.
Live verification completed for M10/M11 selection, 7/31-day periods, daily details/focus, Shifts,
three-asset comparison and downtime navigation. Verified CSV contents and PDF preview/zoom/download,
with independent rendering of the complete one-page PDF. Restored M10's seven-day Availability view
and the original comparison Chart preference. No browser errors, configuration/data writes or fixes
needed. See docs/angular-cleanup-2026-11-11.md.

## Downtime review cleanup — 2026-11-11

Added eight pre-refactor regressions, then rendered-control/export and reason-draft safety checks
(13 total). Extracted interval table, reason breakdown and storage panel into focused stateless
components, plus unchanged display/CSV helpers. One coordinator still owns native grants, journal,
filters, report matching, generation, save and navigation. Its load/prepare/edit source is unchanged;
controller/template reduced from 393/387 to 350/213 lines. No calculation, permission, persistence,
API, design or saved-data change. Automated checks cover 496 tests, production build and formatting.
Live read-only verification completed for asset/period/day scope, storage, retained partial progress,
Summary/review navigation and refresh; restored M10/seven days/all completed days. No browser
errors or live writes. The selected ranges have no ready detail, so populated interval/reason and
CSV behavior remain fixture-tested; no generation or annotation saves were invoked.
See `docs/angular-cleanup-2026-11-11.md` for component ownership and verification limits.

Downtime verification follow-up: added rendered filter controls, exact investigation-menu destinations
and reason-form Cancel regressions; CSV now invokes the rendered export command. M12's 31-day
range also has no ready detail, so these populated paths are verified with isolated fixtures.
Live day selection and asset-picker cancellation passed; M10/seven-day scope restored without
writes. No production code changes were needed. See the cleanup log for the live-data limitation.

## Alarms cleanup — 2026-11-11

Added fifteen pre-refactor alarm regressions (rendered workflow/details and native HTTP), then two
rendered acknowledgement/route regressions. Extracted filter form, results table and safe detail
content into focused components. One coordinator still owns native grants, directory and filter
state, requests/cancellation, route context and acknowledgement. Detail dialog retains closing and
investigation navigation. List template reduced from 156 to 48 lines; detail shell from 227 to
71 TypeScript lines. Load/acknowledge logic, alarm evaluation/configuration, native API, permissions,
shared design and saved data are unchanged. All 516 tests, production build and formatting pass. Live read-only checks passed for standalone
and embedded filters, search/clear, sorting, asset switching, refresh, pagination empty state and
Back/Forward route restoration. No live alarms exist across the three assets with status All;
populated details/investigation and acknowledgement remain fixture-tested. No live acknowledgements,
alarm creation, rule changes or saved-data writes. M10/Active/Newest first restored. See the Angular cleanup log.

## Asset notes cleanup — 2026-11-11

Added fourteen pre-refactor rendered/native HTTP regressions. Extracted the note composer and
note/handover history into focused views, leaving one 153-line coordinator and 56-line template.
The original native writes, retry IDs, journal/revision, grants, failures, focus handling and
navigation guard contract remain unchanged. Shared styles and schemas are reused. All 530 tests,
production build and formatting pass. Live M10 checks verified draft type/text/count, hiding/reopening
and focus, Stay, global navigation with explicit draft discard, reopening blank/disabled Add note,
and Refresh. No browser errors or native writes. Populated history/filter/resolution paths remain
fixture-tested because M10 has no saved notes. See `docs/angular-cleanup-2026-11-11.md`.

## Trends and Machine Replay cleanup — 2026-11-11

Added fifteen pre-refactor regressions, then one populated alarm/action regression. Extracted scoped
history reads, live transport, history status, interval list, alarm events, formatting/downloads,
and Replay transport/readings. Trends controller/template reduced from 777/453 to 579/290 lines;
Replay from 378 inline-source lines to 187 TypeScript/36 template lines, with its full class
implementation unchanged. The same view-local sample signals and native adapters remain; there is
no new backend/cache, calculation, permission, route, saved-data or preference-schema change.
All 546 tests, production build and formatting pass. Shared timeline-view CSS has a visible 7.43 kB
warning against the 4 kB style warning budget; no warnings/errors are suppressed.

Live checks passed for source picker cancellation, zoom/reset, recorded-event stepping, playback/
pause/speed/scrub, live sample advancement, Replay close focus, partial-history disclosure and
Timeline interval focus/full-range recovery. Verified real zoomed CSV: 450 exact source rows inside
the selected window with native units and UTF-8 BOM. Restored M12's two measurements and one-hour
period; left Replay paused. No native writes or browser errors. New external Replay styles needed
a clean development-server restart before final visual acceptance; production styles were correct.
See `docs/angular-cleanup-2026-11-11.md` for ownership, evidence and verification details.

Timeline style-budget follow-up: replaced broad shared CSS inclusion with owner-specific Sass
selection for history status, interval list and alarm events. Compiled scoped styles are 2,528,
2,393 and 3,879 bytes respectively, all below the unchanged 4 kB budget. The new Timeline warning
is resolved without suppressing warnings or modifying budgets. Original declarations/responsive
rules, design and all runtime/data/permission behavior remain. All 167 Angular tests and the build
pass. Final desktop/560px visual checks passed for Trends/status/popup, Replay, Timeline intervals,
filter/sort and focus/full-range recovery. Default viewport and original selections restored;
no browser errors or saved-data changes. See the cleanup log for evidence.


## Overview cleanup — 2026-11-12

Added thirteen pre-extraction regressions and one rendered options/counts regression. Split the
Overview into focused controls, asset tiles, recovery-state and stateless presentation units,
leaving the page responsible for native updates, preferences, filters and view/navigation guards.
Coordinator/template reduced from 440/370 to 375/206 lines. Original design, state/KPI semantics,
permissions, saved views/data and native routes are preserved. Owner-specific styles resolve the
Overview warning under the unchanged 4 kB budget; unrelated warnings remain visible.

Full suite: 379 contract + 181 Angular tests pass; final recovery extraction: all fourteen Overview
regressions pass. Production build/formatting pass. Live cards/search/empty recovery/size/sort,
fullscreen exit focus, floor loading and asset navigation/return verified. Original Large/name,
tile mode, unfiltered scope and closed panels restored. No browser errors or native saved-data
writes. BMo has no saved floor geometry, so populated layouts remain regression-tested rather than
modified live. See `docs/angular-cleanup-2026-11-11.md` and the final screenshot for evidence.


## Assets directory cleanup — 2026-11-12

Added nineteen pre-extraction regression cases, passing against both the original and extracted
page. Split filter/options controls, row/action rendering, and delete-confirmation presentation into
small standalone components. A 31-line stateless formatter retains the directory's exact native
state/freshness presentation. The page remains the owner of subscriptions, scope, access checks,
service calls and pending mutations; native action and write functions are unchanged.
Coordinator/template reduced from 330/309 to 288/126 lines. Preserved all sixty-two stylesheet rule
groups and responsive declarations. Assets stylesheet now fits the unchanged warning budget.
All 579 tests, production build and formatting pass. Live desktop/560px checks completed for
filters/empty recovery, existing saved-view selection, sort, action menus, delete Cancel/Escape and
focus restoration, template cancellation, configure/Done return and native asset opening. Restored
unfiltered ascending directory and normal viewport. No console errors, source-code corrections or
real create/delete/move/save operations. Design, permissions and saved data remain unchanged.
See `docs/angular-cleanup-2026-11-11.md` for ownership and verification evidence.


## Dashboards catalogue cleanup — 2026-11-12

Added fifteen regression cases before extraction, passing against the original and refactored
page. Extracted the original catalogue toolbar/results into small standalone components and moved
the unchanged bounded local favorites preference into a view-owned helper. Coordinator/template
reduced from 276/174 to 251/77 lines. Native loading/creation workflows, viewer filtering, access
checks, saved definitions/defaults, source bindings, routes and safe edit returns remain unchanged.
All fifty original stylesheet selector/declaration groups and responsive rules are retained.

All 594 tests, production build and formatting pass. Live desktop/560px checks passed for catalogue
scope/links, search/reset, favorite/filter restoration, refresh, creation cancellation, both Edit
routes/Done returns and Site read-mode opening/return. No browser errors or native dashboard writes;
original preferences/viewport restored. Restricted roles and failures remain fixture-tested in this
pass. See `docs/angular-cleanup-2026-11-11.md` for ownership and evidence.


## Configuration cleanup — 2026-11-12

Added twenty pre-extraction regression cases, then extracted Connection, Appearance and Branding
views with one shared typed FormGroup factory. The page retains original draft/baseline, save/
discard/defaults, preview lifetime, credential-free endpoint tests, upload and navigation ownership.
Coordinator/template reduced from 406/365 to 375/126 lines; the existing PDF editor remains mounted
and contributes its draft guard. Native grants, routes, storage keys/settings schema and behavior
are unchanged. Original section/preview wrappers and all eighty-one style selectors are preserved;
Configuration now fits the unchanged stylesheet warning budget.

All 614 tests, production build and formatting pass. Live desktop/dark/560px checks passed for
connection feedback/draft discard, theme previews/restoration, Branding previews and navigation
protection, and actual PDF rendering/hidden-draft protection/discard. Restored original settings,
Light mode, clean drafts and normal viewport. No live saves or browser errors. See the cleanup log
for detailed ownership, fixture boundaries and screenshot evidence.


## Viewer assignments cleanup — 2026-11-12

Added fourteen workflow and four native persistence-boundary tests before extraction. Split the
asset/dashboard selection and landing/display forms into focused components with typed outputs.
The original coordinator methods remain unchanged; extraction produces a 52-line template and
239-line class file, previously 403 inline-source lines. A live cancellation check then exposed a
pre-existing Viewer picker mismatch; a small UI adapter (247 total TypeScript lines) restores the
visible user to the unchanged selected profile after cancelled switching. Its regression fails
before and passes after the fix. All eleven original style groups/responsive rules remain.
No profile, API, permission, reason-confirmation or save/readback behavior changed.

All 632 tests, production build and formatting passed after extraction. All eighteen focused
regressions and the full 632-test suite pass with the picker correction, as do the final build and
formatting. Live desktop/560px checks passed for catalogues, draft asset/dashboard/landing/display
controls, Stay target restoration, Discard, clean user switching and navigation guards/return.
Temporary drafts/viewport restored; no browser errors, live saves or permission expansion. See `docs/angular-cleanup-2026-11-11.md` for ownership,
regression boundaries and subsequent live acceptance evidence.


## Sites & areas cleanup — 2026-11-12

Added fourteen pre-extraction regression cases, passing against original and extracted page.
Split the real Material tree and location contents into small components with typed intents.
The original complete coordinator class, native hierarchy service, permission checks, dialogs,
create/edit/move flows, readback/partial-failure handling, routes and schemas remain unchanged.
Page source reduced from 365 inline lines to 146 TypeScript / 48 template lines; all twenty
original style selectors and responsive declarations are retained.

All 646 tests, production build and formatting pass. Live desktop/560px acceptance completed:
nested tree and contents, loaded Site/Area details, contextual creation forms, create/edit/move
cancellation, collapse/expand, asset navigation/return and refresh. No browser errors; restored
All locations, normal viewport and original Dark mode. No live location or relationship writes.
See the cleanup log for ownership, regression boundaries and screenshot evidence.
