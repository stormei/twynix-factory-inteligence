# Navigation model — approved 2026-12-01

Status: approved by the user for integration into the Angular application on 2026-12-01.
The original connected prototype remains a design reference. The integration reuses actual Angular
screens, native grants, saved definitions/defaults and backend readers; it imports no sample data.

## Product promise

Find an asset, understand its condition, investigate what happened, and configure monitoring when
authorized. Navigation follows these tasks. Native asset storage and location containment do not
become the user's menu structure.

## One mental model

- **Asset:** the equipment or measurement point being monitored.
- **Dashboard:** a saved arrangement of readings with explicit, fixed source bindings.
- **Report:** evidence for an explicitly selected asset or asset set and period.
- **Configuration:** the definitions that make monitoring work, edited separately from viewing.

An asset may launch a saved dashboard, but does not own its navigation or editor. The same dashboard
can be opened from an asset or the global catalogue. No asset selection rewrites its sources.

## Navigation map

```text
Monitor                         Dashboards                     Reports
  Asset tiles or list             All permitted dashboards       Report type
    Asset workspace                 Open (read)                   Asset / asset set
      Dashboard                     Edit (authorized)              Period
      Timeline                        Focused canvas               Results / details
      Trends / Replay                 Save / Cancel                  Investigate
      Alarms                                                           Return to report
      Notes

Configure [engineering utility]                         Account [utility]
  Assets                                                 Identity / access label
    Details                                              Light / dark
    Measurements                                         App settings [tenant admin]
    State monitoring, if configured                       Sign out
    Production calendar, if applicable
    Opening dashboard (existing saved dashboard or None)
  Sites & areas [existing tenant-admin/native authorization]
```

Keep the accepted horizontal header geometry/branding/active marker. This proposal changes task
organization, not the product's visual identity. Configure is a labelled utility on the right,
separate from the three read workspaces. It remains directly discoverable to engineers; App
settings is a different administrator-only destination in Account.

## Why this structure

The current Overview and Assets both look like places to find and open a machine. The proposed
Monitor combines that task, offering Tiles/List as presentation choices over the same authorized
inventory. Configure's asset list is explicitly for editing, so its rows say Configure rather than
ambiguously opening another monitoring view.

Dashboards stays a direct main destination: the user has repeatedly needed generic/multi-asset
views and a visible Edit action. Hiding this library beneath Monitor, Assets, Setup or a generic
View selector recreates a known failure. Reports remains concrete vocabulary; adding an abstract
Analyze wrapper would introduce a destination without removing a task.

Keep familiar Dashboard, Timeline, Trends, Alarms and Notes labels within an asset. The main
header answers **what task**, the asset title answers **which equipment**, and section navigation
answers **which information**. Never mix saved dashboard names with analytical tools in one menu.

## Interaction contract

| Action | Result | Retained context |
| --- | --- | --- |
| Open an asset from Monitor | Asset workspace, configured opening dashboard | Monitor search, density and optional location filter |
| Asset has no selected dashboard | Honest empty state; authorized Choose dashboard | No generated or unrelated dashboard substituted |
| Switch asset | Same section on the chosen asset | Dashboard resolves the new asset's explicit selection; investigation section remains selected |
| Open a dashboard from library | Same saved dashboard in read mode | Its own source scope; no inherited location filter |
| Edit dashboard | Focused editor under Dashboards | Exact read origin; no asset property navigator |
| Configure asset | Focused asset editor | Exact read origin and independent section saves |
| Done / successful close | Return to origin | Exact selected asset/dashboard/section |
| Leave a dirty editor | Keep editing / Discard confirmation | Draft and original selection if cancelled |
| Investigate a report stop | Asset Trends at the selected recorded interval | Original report type, asset set, dates and filters in a safe return target |
| Back to report | Same report selection and results context | Never substitute a different asset or period |
| Choose location in Monitor | Filter the visible list | Does not change dashboard scope, report selection or authorization |
| Open a denied deep link | Explicit unavailable state with permitted recovery | Never silently display another asset |

Locations are organization metadata and optional **local list filters**, not a global navigation
mode. There is no persistent equipment tree in monitoring. A property navigator belongs inside the
asset editor only. Sites/Areas and native Contains remain intact in configuration.

The prototype demonstrates the allowed header's primary destination even on deep links. An asset
page belongs to Monitor; a standalone dashboard read/editor belongs to Dashboards; asset editing
belongs to Configure. Do not activate two primary items simultaneously.

## Permissions

These are presentation rules, not new authorization:

- Viewers: assigned, native-readable assets and explicitly permitted dashboards only; no editing,
  assignment changes, alarm acknowledgement or downtime-reason rights are introduced.
- Management: authorized read scope and reports; no editing controls.
- Engineers: asset/dashboard actions only where existing native grants allow; no app configuration.
- Tenant administrators: existing engineering and app/hierarchy administration grants.

Real integration must use AuthSession's native checks, per-asset authorization, viewer assignments,
source grants and existing route guards. A role label or hidden button never authorizes a request.
Sample preview roles are not evidence of live permission acceptance.

## Visual rules

One clear heading, one compact control row and content. Search is visible in inventory/library;
location filtering is optional and local. One labelled active-filter reset when needed. Put
infrequent display/density/sort actions together during production integration rather than spreading
controls over several strips. Preserve all five state colors, freshness semantics and neutral
measurement-only equipment. No KPI is inferred by a navigation change.

Asset name and reported state remain primary. Dashboard title is secondary within an asset;
standalone dashboard title is the page title. A contextual Return to report replaces the ordinary
parent return, rather than adding another navigation row. Shared fields, buttons, pickers and
editor Save/Discard patterns must come from existing Angular components in production.

## Alternatives evaluated

1. **Keep four peer destinations Overview / Assets / Dashboards / Reports:** preserves current
   labels but leaves two competing equipment entry points. Not selected.
2. **Operations + universal location tree + View selector:** already explored locally; forces users
   to distinguish a location context from a dashboard's fixed sources and hides view types. Not selected.
3. **Monitor / Analyze / Configure only:** tidy conceptually, but hides the explicitly requested
   global dashboard library and adds an abstract wrapper around Reports. Not selected.
4. **Monitor / Dashboards / Reports + Configure utility:** a single asset entry, a visible saved-view
   catalogue, concrete reporting and separate editing. Selected for evaluation.

This is a reasoned candidate, not a claim of a perfect or universally validated design. It trades
one extra engineering utility for considerably less ambiguity in everyday viewing.

## Production implementation sequence

1. Add route/navigation regression tests against existing grants, assigned viewers, deep links,
   dashboard choices, fixed source bindings, editor guards and report-return selections.
2. Centralize destination ownership and safe return targets in existing navigation helpers. Keep
   native routes/bookmarks; add aliases/redirects only where covered. No saved-model migration.
3. Make Monitor the combined viewing directory, reusing Overview + Assets table presentation over
   the existing grouped read/subscription. Avoid mounting two independent inventory feeds.
4. Move the editing directory to the explicit Configure experience, reusing current editors,
   diagnostics and native permission checks. Remove duplicate user-facing Setup concepts.
5. Apply one asset heading/switcher + consistent local sections. Preserve explicit dashboard launch
   choices, legacy defaults, None, source timestamps and measurement-only behavior.
6. Keep the unfiltered authorized dashboard catalogue with separate read/Edit actions. Both asset
   and Site dashboard editors use the existing WorkflowReturn and leave guard.
7. Reuse existing Reports/Trends/Replay implementations and return context, keeping calculations,
   export validity, history limits and native access unchanged.
8. Verify admin, engineer, management and restricted viewer on deployed data. Test desktop, narrow
   viewport, keyboard, browser Back/Forward, missing access, errors and unsaved navigation.

Do not replace calculations, schema, dashboards, relationships, ownership, source bindings, API
policy, permissions or the backend to implement this model. Do not delete an existing feature because
its prototype is abbreviated. Keep portable legacy links and the current standalone monitoring scope.

## Usability acceptance

Ask an unfamiliar viewer to find a named machine, open its alarm, switch to another assigned machine
and find a named dashboard. Ask an engineer to edit a measurement, cancel safely and return, then
edit a dashboard from the library. Ask a manager to investigate a stop and return to the original
report. Observe hesitation, wrong turns and need for assistance; revise labels/placement based on
those observations before broad rollout. Automated checks cannot establish intuitiveness.

## References

- MachineMetrics separates the shop-floor rollup, individual machine investigation and designed
  dashboards: https://docs.machinemetrics.com/docs/product-guides/dashboards/
- Its machine view supports direct drill-down and an asset switcher:
  https://docs.machinemetrics.com/docs/product-guides/dashboards/machines-machine-view-guide/
- Tulip distinguishes app authoring and shop-floor execution:
  https://support.tulip.co/docs/set-up-your-tulip-instance

These are workflow references inspected 2026-12-01, not imported layouts or code. Tulip's broader
workflow platform does not justify introducing Tables, a general app runtime or equipment controls
into this monitoring product.

## Prototype and evidence

`mockups/coherent-navigation/` is a separate local HTML/JavaScript study on port 4307. Synthetic
readings, sample role assignments and in-memory drafts only. No ThingsBoard/TwynIX calls, credentials,
Angular source changes or persistence. Static SVG charts establish navigation context, not a new
charting implementation; production Trends continues using Apache ECharts. Replay transport,
exports and state/calendar editors are abbreviated placement examples, not new implementations.

### Verification completed

- Nine pure navigation tests pass: assigned inventory/deep-link denial, engineer/admin separation,
  unique destination ownership, same-section asset switching, exact report return, editor origins,
  fixed dashboard source scope and per-stop interval routing. JavaScript syntax and formatting pass.
- Browser: M10 → Trends → switch M11 retains Trends. Downtime / M11 / 31 days → Investigate →
  Back to report restores that exact selection.
- Asset draft Cancel → Keep editing retains the typed name; subsequent Discard restores the
  original. Dashboard Add widget → Cancel/Discard returns without changing its saved sample layout.
- Utilities location filter narrows Monitor to one asset; Dashboards still shows all four authorized
  dashboards. Viewer preview shows only M10/M11 and their two dashboards, with no Configure/Edit.
  Management has no Configure. Engineer has no App settings/Sites & areas; administrator has both.
- M12's None launch state stays empty until explicitly assigned Workshop overview in preview.
  Opening it retains all three fixed source assets rather than silently filtering to M12.
- Light/dark and 390px viewing/report layouts inspected. Corrected search-field flex direction,
  body theme inheritance and report-table overflow; final page width is within the viewport while
  the results region scrolls independently. Browser console recorded no errors.
- Returned preview to Engineer / Monitor / Tiles / no filters / original fixture records / light
  mode, with the viewport override removed. Production app and data were not touched.

Evidence: `output/coherent-navigation-2026-12-01/monitor.jpg`, `asset.jpg`, `configure.jpg`.
The preview is left open at http://127.0.0.1:4307/. No Angular build was required because no
application source or configuration changed. Formal keyboard/accessibility, actual permission
acceptance and independent usability testing remain production/integration gates.

## Refinement pass — 2026-12-01

The follow-up in [navigation-refinement-2026-12-01.md](navigation-refinement-2026-12-01.md)
supersedes the earlier prototype implementation details and nine-test count. It adds transactional
creation, in-place asset dashboard selection, persistent report origins, guarded Back/Forward,
source-bound widget editing, one-row Monitor controls and a working local ECharts/replay example.
The expanded 26-test suite and rendered journey checks are documented there. This does not approve
or perform a production migration or change the current master architecture.


## Angular integration

- Shell now has three viewing destinations and a separately guarded Configure directory. Existing
  read/edit routes remain; the independent asset dashboard read alias is additive.
- Shared `MonitoringToolbar` gives Overview and the assigned-viewer inventory consistent search,
  local Location and View controls. Tiles/List reuse each page's original grouped subscription.
- The Configure directory reuses the existing asset table and editor/unsaved guards. Native Site
  administration remains restricted. Monitor filtering does not hide configuration rows.
- Dashboard catalogue names use standalone read routes, with existing separate Edit actions.
  Catalogue search/favorites-only viewing preferences restore through existing account/connection
  scoped `WorkspaceContext`; saved dashboards and favorite definitions are not rewritten.
- Asset dashboard selection emits read references. Linked Machine readers reuse the existing asset
  reader; linked Site readers reuse `SiteDashboardReadings` and `SiteDashboardCanvas`. Fixed sources,
  geometry and standalone catalogue visibility rules remain authoritative. Async obsolete results
  are ignored, and transports are disposed on leaving a reader.
- Section and asset switching carry bounded return metadata. Downtime investigation records the
  original report asset so returning after switching equipment restores the original report.
- Reports no longer inherits Monitor location selection. Its explicit native-readable asset,
  period, report type, calculation and export paths remain unchanged.
- No schema, backend, calculation, assignment or saved-dashboard migration is included. The source
  comparison against the pre-integration snapshot confirms existing API/persistence services and
  industrial calculation models are untouched.

Regression coverage includes native route boundaries for the access levels, legacy/canonical
routes, safe return URLs, one-feed Monitor list switching, independent Configure/Reports scope,
fixed linked-source rendering, native/assignment denial, stale-load disposal, saved default/None,
section switching and report returns. Live acceptance is recorded after the final build/checks.

### Integration verification

- Contract suite: 390/390 passed, including native permission, model/default preservation,
  calculation and new navigation/reference contracts.
- Angular suite: 295/295 passed across 30 files. After tightening the explicit missing opening
  reference case, all 8 asset-reader navigation tests passed (7 existing plus the new regression).
- Final production build passed with existing warning-level initial/style budgets and CommonJS
  dependencies. No budget or warning suppression changed. The new Configure utility styles live
  in their own small component; the existing shell stylesheet is byte-for-byte unchanged.
- Source comparison confirmed core API/persistence services and native permission implementation
  unchanged. The only auth-guard change is the legacy Setup bookmark's Configure destination.

### Signed-in acceptance — 2026-12-02

Verified against the running Angular app as the signed-in tenant administrator:

- Monitor Tiles/List/Floor layout, search, empty local Location and clear/recovery. The same
  filter left both saved dashboards, all three Configure assets and all three report assets visible.
- M11's saved linked Site dashboard stayed in the M11 frame. Explicit Asset overview selection
  rendered existing state, availability, measurement and timeline widgets without saving a default.
- Switching M11 → M10 kept Trends selected. Configure retained that exact origin. A temporary
  display-name draft survived Stay, then Leave without saving returned to Trends and restored the
  original saved name.
- Catalogue search restored on return from reading/editing. The saved Cameras dashboard opened
  independently, with its original live widgets; cancelling a temporary title draft restored its
  name and returned to the exact standalone reader.
- Reports retained 31 days while changing asset/type. Availability details opened and closed.
  Original M10 / 7 days / Availability selections were restored afterwards.
- Floor layout rendered existing machines without entering edit mode. Fullscreen display exited
  on Escape and restored focus to View. Monitor returned to Tiles, empty search and All locations.
- No browser console errors were recorded during these checks. No live schedules, dashboards,
  defaults, assignments or other saved operational data were written. Prototype screenshots are
  not claimed as screenshots of the integrated application.

One remaining route inconsistency was reproduced: the dashboard editor's View live link still
opened the legacy asset route. A regression failed on the old link; it now uses the independent
saved-dashboard read alias. All 14 dashboard-editor regressions pass and the production build passes
with the same existing warnings. The corrected link was also clicked in the signed-in app: it
opened Cameras in read mode with Dashboards as the sole active main destination. Native
permissions, saves and the shared header design are unchanged.

Existing setup findings were retained rather than silently corrected: Workshop monitoring uses
the Shop floor Site, which currently has zero machines (confirmed in its standalone reader and
Monitor location filter). Downtime review had 0/31 generated days for M11; no detail was generated
just for testing, so investigation-return behavior remains covered by route regression tests.
Other access levels were checked by automated native permission/route/render tests; this live
session was not used to sign in as every role or change grants.


## Commercial-workflow refinement — 2026-12-02

Reference review: [MachineMetrics machine view](https://docs.machinemetrics.com/docs/product-guides/dashboards/machines-machine-view-guide/)
and [Tulip monitoring dashboard](https://support.tulip.co/docs/machine-monitoring-dashboard). The
relevant patterns are clear machine context, direct investigation, retained viewing selections,
and separation of setup from operational reading. The approved header, native data model and
bounded availability scope remain authoritative; no MES/OEE or equipment-control features are added.

| Review pass | Finding | Implemented correction |
| --- | --- | --- |
| Asset information hierarchy | Repeated return/section/dashboard rows delayed access to readings | Shared compact section/view toolbar; remove redundant root Monitor row; Back and Edit belong in the independent dashboard heading |
| Selection clarity | Engineer asset-name/chevron controls differed from viewer switching | The asset name itself is the switch control; keep the existing authorized picker/menu behavior |
| Secondary sections | Shift/Downtime could leave no visible current section | More shows the selected section name and current-page indicator |
| Task continuity | Main Reports navigation lost asset, period and report type | Account/connection-scoped route preference; only completed navigation is recorded; external/editor URLs rejected |
| Engineering continuity | Returning to Configure lost the directory search and sort | Restore validated presentation preferences, with no asset/model storage |
| Source recovery | Empty Site scopes produced repeated large empty cards | One shared scope explanation with native-permitted Review scope / Sites & areas actions |
| Responsive density | More and saved-view commands could create extra toolbar rows | Keep sections in one locally scrollable navigation row; constrain long saved names and use an accessible edit icon |
| Terminology | Floor-plan controls still called native Site containers factories | Visible labels now use Site; native FACTORY types, API methods and saved floor layouts are unchanged |
| Accessibility | Some menu accessible names omitted their visible/current name | View, secondary section and saved-dashboard labels now include the text users see |
| Regression review | A remembered Reports query was being encoded into a path | Parse the safe route as UrlTree; rendered-header regression checks the exact query destination |

The recovery predicate uses configured native scope, not received telemetry count. It does not
replace fixed widgets or editor previews. Source transports, operational calculation models, native
grants, API write services and saved data remain unchanged. The component-projection warning found
during extraction was corrected structurally using named containers; no diagnostics were suppressed.

Acceptance is based on finding an asset, switching sections/equipment, opening and editing the
correct saved dashboard, discarding a draft, returning to the same report, and recovering from an
empty scope without an unexpected write. Tests cover denied engineering actions, account/connection
preference isolation, old routes and fixed data bindings. A self-assigned 9/10 score or commercial
parity is not claimed: final visual/responsive acceptance and unfamiliar operator/engineer task
trials remain necessary evidence.

### Refinement verification

The 393 contract tests and 314 Angular UI tests pass (707 checks). The final production build and
format checks pass. Existing initial/style-budget and CommonJS warnings remain; no budget,
diagnostic or warning suppression changed. The initial bundle increased by about 1.6 kB raw for
the route preference adapter; existing backend transports were reused. The asset stylesheet is
smaller after extracting its navigation presentation.

Comparison against `/tmp/monitoring-ux-before-2026-12-02/src` confirms core API services,
authentication/permission implementation and existing industrial calculation models unchanged.
The only added model helper is the presentation predicate for a known empty summary scope. No
live operational data was written. Final signed-in desktop/narrow-screen/keyboard review remains
pending because the development reload returned the app to Sign in. All runtime code changes
are now frozen for that acceptance pass.

### Focused-product acceptance continuation — 2026-12-02

The user reaffirmed keeping TwynIX HMI separate. The running tenant-administrator session verified:

- Compact asset sections, explicitly selected Asset overview and the single linked-Site recovery.
- Keyboard Enter navigation into Trends and Done returning from asset configuration.
- Reports' main/mobile navigation restored the selected 31-day period after visiting Monitor.
  M10 / 7 days / Availability were restored after the check.
- Configure search M11 remained active after opening M11 and returning with Done; search was then
  cleared, without saving an asset or dashboard draft.
- At 390px width the asset page had no horizontal page overflow (375px page width). Only the
  section bar scrolled locally. The temporary viewport override was reset.
- No browser console errors were recorded. Stale source points were presented separately from
  connection/current state; no industrial state or availability was inferred in the browser.

The visual pass found a two-pixel section-bar overflow caused by a button touch target and an
oversized projected edit glyph. The shared opt-in `fi-tabs--scrollable` pattern now retains padding
for focus, hides vertical overflow and uses a thin horizontal scrollbar. The projected edit icon
uses the existing 13px token. These are source/style corrections, not new interaction or data models.
The targeted 27 navigation/asset tests and final production build pass; formatting passes. Existing
build warning categories and budgets remain unchanged. Core API/authentication/permissions and
industrial calculations are untouched. The subsequent signed-in check confirmed no vertical overflow (52px client/scroll height), a 13px glyph
inside its 40px target, keyboard section/menu access and a 390px page without horizontal overflow.
The original viewport and Monitor were restored; saved data and permissions were unchanged.


### Monitor → asset → Trends → Reports review — 2026-12-02

The signed-in tenant-administrator walkthrough found that Reports → Open asset dropped the origin,
while Trends wrapped its CSV action into an isolated second row at the normal viewport width.
The asset empty state also used the same Choose dashboard label for a temporary viewing picker
and the editor that saves its opening reference.

Corrections:

- Reports → Open asset carries the exact safe local report URL, including asset, period, type and
  detail filters. Back to report uses a parsed UrlTree and survives local section/dashboard/asset
  switching. Existing downtime/alarm/measurement returns remain intact. External/editor return
  destinations are rejected by the same shared validator as remembered Reports navigation.
- Trends groups its five chart/export tools, uses labelled icon controls for custom dates/reset/CSV,
  and retains readable Measurements, Follow live/Pause and Replay actions. Native custom-range
  validation, CSV scope, live transport, replay, history-limit evidence and keyboard access remain.
- The empty-state editor action says Set opening dashboard, distinguishing it from the temporary
  Choose dashboard picker. This does not set or rewrite a dashboard reference.

Regression tests first reproduced the missing report origin. All 393 contract tests and 317 Angular
UI tests now pass (710 total); production build passes with unchanged existing warning categories
and budgets. Core API/authentication/permission sources and calculation models compare unchanged
against `/tmp/monitoring-workflow-2026-12-02/src`. No operational writes were made. The signed-in desktop/390px check confirmed Reports → Open asset → temporary Asset overview →
Trends → Back to report restores the exact M11 / 31 days / 2026-12-01 detail URL and focuses the
restored detail panel. Native Enter controls and mobile navigation worked. The original M11 /
7-day report selection was restored. Monitor showed all three authorized tiles; None and the
linked Site's confirmed-empty scope remained explicit without changing either opening reference.

The mobile review found an off-screen custom-date popup (492px document at 390px viewport), an
oversized CSV glyph and a cramped None-dashboard empty state. Corrections anchor the narrow popup
to its toolbar, use the existing 13px icon token and stack that empty state's heading/actions.
These are scoped styles only. The final production build and 35 targeted route/report/Trends tests
pass; no budget increases or warning suppression. No browser console errors were recorded before
the stylesheet reload. Final signed-in visual confirmation passed at 390px and 320px. At 390px the popup spans
x=21–301px with no horizontal page overflow (390px document/viewport); at 320px it spans
x=21–284px (305px document width, 320px viewport). The CSV glyph is 13px in its existing 40px
button. The dashboard-None heading and both actions stack legibly without wrapping button text.
Custom range opened/closed with Enter; its draft was not applied. No browser console errors were
recorded. Normal viewport and the user's original Configure page were restored. No further runtime
code changes or operational writes were needed; saved data, calculations and permissions remain
unchanged.


### Configure workflow review — 2026-12-02

The review followed Configure search → asset properties → measurement → calendar → Done, using
the signed-in tenant-administrator session. Corrections reuse existing components and handlers:

- Configure shows search and View; secondary state filtering moves inside the disclosure. Active
  filters remain explicit and clearable. Legacy /machines controls retain their previous placement.
- The editor header shows Configure asset plus the current section; the property navigator is
  labelled Properties & capabilities. Top-level section switches scroll the context heading into
  view, retaining field focus for individual measurements/attributes.
- Calendar shows the schedule first, with existing provisioning controls/status behind Availability
  setup afterwards. Calendar / Weekly patterns / Date overrides no longer repeats Week as a second
  unrelated control. The calendar's instructional footer is shorter; dated edit semantics remain.

New regression tests first reproduced the directory/filter and section-context gaps. The full
393 contract + 319 Angular UI suite passes (712 checks); production build and formatting pass.
Existing bundle/style-budget and CommonJS warning categories remain, with no budget changes or
suppression. Comparison with `/tmp/configure-workflow-2026-12-02/src` confirms API/authentication,
permission code, calculation models and save implementations unchanged.

Live verification: search M11 and open its editor; reveal/hide View; inspect properties/measurements;
edit a temporary measurement description and Discard; edit a temporary display name, switch to
Calendar and back, confirm its draft survives, then Discard; open tomorrow's Day schedule and Cancel,
confirm no remaining calendar draft; open/close Availability setup without enabling anything; check
390px calendar, collapse/reopen property navigator and keyboard Enter controls; Done restores the
M11 directory search. Restored the normal viewport, cleared test search and left Configure showing
all three assets. No browser console errors, operational writes, calculation or grant changes.
Saving/failure/authorization behavior is covered by automated regressions; no live save was used to
verify this presentation change. Other access levels were not signed into during this live pass.


### Dashboards workflow review — 2026-12-02

Source review identified a catalogue toolbar with different secondary-control conventions,
competing persistent Edit/Manage row actions and an asset editor whose Cancel fallback opened its
asset's default rather than the dashboard being edited. Applied presentation/navigation corrections:

- Shared picker search plus View menu for Favorites only/Refresh, with a visible clearable active
  Favorites filter. Search/favorites preference storage and authorized discovery remain unchanged.
- Separate read-name and Edit actions remain direct. Asset-owned Manage moves to a secondary Material
  row menu, retaining its exact route and visibility boundaries. Narrower actions leave room for names.
- Shared heading style and Edit dashboard editor context; clean drafts say No changes. Site default
  clarifies the original checkbox without changing its stored meaning.
- Save/Cancel/Done fallback uses the exact canonical asset-dashboard reader; explicit safe return
  URLs still take precedence through WorkflowReturn. Existing leave guards and save logic remain.

Regression tests first reproduced the fallback and control changes. All 393 contract and 320 Angular
UI tests pass (713 total), including both dashboard editors' dirty/cancel/error/authorization checks.
Production build passes with existing warning categories and unchanged budgets. API/permissions,
calculation models, persistence implementations and saved dashboards were not changed. No native
writes were performed. Signed-in live acceptance completed in the tenant-administrator session: search Cameras; open
its canonical read view; Edit; rename a temporary draft; Cancel → Stay retains it; Cancel → Leave
without saving returns to the same Cameras reader with its saved name unchanged. Back to dashboards
retains the Cameras search. At 390px, View → Favorites only remains explicit and Clear favorites
filter restores the original unfiltered state without adding/removing favorites. The catalogue fits
390px with no page overflow. Site editor opens from its direct Edit action; change a widget title,
close properties and Cancel → Leave without saving returns to the catalogue. Reopening confirms
the saved Asset status title and clean Done exit. The mobile asset editor also opens cleanly as
Cameras (375px document width at 390px viewport), and Done returns to the catalogue. No browser
console errors or native saves occurred. Search/favorites-only state, normal viewport and original
Configure page were restored. Saved dashboards, calculations and permissions remain unchanged.
No further runtime changes were needed during acceptance.

### Reports workflow acceptance — 2026-12-02

Daily details previously appeared below the entire result table, separating a selected day from
its evidence. Details now expand immediately beneath that row and can be toggled with the same
button or closed with focus returned to it. Revision metadata remains available under Report
evidence. PDF template stays administrator-only and moves into Report actions; Export contains
PDF and CSV. Source calculations, exports, permissions and persistence are unchanged.

Regression coverage reproduced the original detached-detail behavior before implementation.
All 393 contract tests and 321 Angular UI tests pass (714 total). The final production build passes
with existing warning categories and unchanged budgets. A mobile check found an absolutely
positioned screen-reader label escaping the table's scroll area; positioning its header cell anchors
it without hiding labels or suppressing errors.

Signed-in tenant-administrator acceptance verified inline details, evidence disclosure, close/focus
restoration and asset-search cancellation. At 390px and 320px, document width stays within the
viewport; table overflow remains local and expanded details fit the visible container. PDF preview
fits 320px, zoom changes to 125%, and both CSV and PDF downloads complete. Downloaded CSV contains
seven M11 daily records for the selected seven completed days with source durations and coverage;
the downloaded PDF has a valid PDF signature. No browser console errors were recorded. Dialogs
were closed, the normal viewport restored, and M11 / Last 7 days / Availability retained as selected
at the start of this final acceptance. No reporting setup, review data or permissions were saved.
