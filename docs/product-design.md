# Product design

## Current navigation authority — approved 2026-12-01

This supersedes older navigation instructions below. Use Monitor / Dashboards / Reports in the
accepted horizontal header, plus a separate Configure utility for existing engineering grants.
App settings remains administrator-only in Account. Navigation expresses a task; the asset heading
expresses equipment identity; the local tabs express the information being viewed.

Monitor has one compact row for its title, shared search, optional Location picker and View menu.
Tiles, List and Floor layout reuse the same authorized feed. State/advanced filters and density
options are secondary; avoid rebuilding a permanent row of switches. A Monitor location selection
does not scope Reports, Configure or the dashboard catalogue.

Asset pages stay under Monitor, including a saved dashboard opened within that asset. Standalone
catalogue read/edit pages stay under Dashboards. Asset properties stay under Configure. Keep exactly
one main destination active. Dashboard titles select saved views, separate from Timeline, Trends,
Alarms and Notes. Return links keep the exact report/editor origin; a dashboard's source scope
stays fixed even when launched from another asset. No permission, saved default or source changes
are implied by switching views. Retain the existing controls/styles within the focused editors.

Detailed navigation rules and implementation evidence: `navigation-model-2026-12-01.md`.

### Workflow refinement — 2026-12-02

Reports keeps asset, completed-period and report-type selection in one shared toolbar. Daily
details expand directly below the selected row, with expanded state, keyboard activation and focus
returned to the originating Details button on close. Keep technical revision evidence in a native
disclosure. On narrow screens, only the table scrolls horizontally; expanded details fit the visible
container. Anchor visually hidden table labels within their cells to prevent document overflow.
Export offers PDF and CSV only; the existing administrator-only PDF template command belongs in
Report actions. These presentation rules do not change source calculations or export evidence.

Keep the primary navigation and accepted state tiles stable. Within an asset, use the shared
`AssetViewNavigation` toolbar for sections, saved-view selection and the permitted dashboard edit
command. Do not repeat a Monitor back row when the main navigation already provides it. Retain
explicit report/alarm/measurement return context; standalone dashboard Back belongs in its heading.
Use the shared `fi-tabs--scrollable` modifier for single-row section bars: retain focus padding,
scroll horizontally and avoid vertical scrollbars from Material touch targets. Projected editor
icons use the existing small text/icon token.

The asset name is the switch control for engineers and viewers. Shift summary and Downtime reasons
must identify their active section, even though they are secondary menu items.

Retain viewing selections through `WorkspaceContext`, scoped to account and connection. Reports
remembers its last completed route (asset/period/type/detail filters); RouterLink consumes a parsed
UrlTree, not a query string treated as a path. Configure retains search/state/sort across editor
returns. Never store unsaved models, industrial readings or authentication as viewing preferences.

A confirmed empty source scope is a configuration state, not a telemetry failure or a calculated
zero. Summary-only dashboards with no declared native assets use one shared `DashboardScopeEmpty`
recovery instead of repeating empty widgets. Preserve mixed/fixed-source widgets, editor previews,
source bindings and geometry. Source editing and hierarchy links retain their existing native
checks. Do not infer an empty scope from a stream that is still loading or unavailable.

### Report/asset investigation continuity — 2026-12-02

Reports → Open asset retains the exact bounded local report origin. Back to report returns to that
asset/period/type/detail context even after viewing another section or asset; it never substitutes
another report selection. Use the shared report-return validator and parsed UrlTree; preserve older
downtime, alarm and measurement return conventions.

Within Trends, keep data selection and playback labels readable, group chart tools, and use named
icon controls for custom dates, reset and CSV. Retain native keyboard operation, source/partial-data
evidence and existing history/live/export behavior. The asset's saved-opening editor action says
Set opening dashboard, distinct from the temporary Choose dashboard reading selector.

### Configure workflow refinement — 2026-12-02

Configure reuses the shared asset search with a quiet View disclosure for secondary state filters
and existing saved views. Keep active criteria, result counts and Clear filters visible after the
panel closes. Legacy directory presentation remains compatible; directory filtering/preferences do
not alter permissions or location scope.

Asset configuration identifies the current section beside Configure asset; derive its label from
the property navigator. Use Properties & capabilities for that navigator instead of repeating the
page context. Top-level section changes restore the context heading into view. Retain individual
measurement/attribute input focus, independent Save/Discard, dirty indicators and route guards.

Calendar opens on the production schedule. Keep availability provisioning/status in an Availability
setup disclosure after the calendar, using the original components, reads and native grants. Rename
the calendar/list selector to Calendar / Weekly patterns / Date overrides so it does not duplicate
FullCalendar's Week / Day / Month choice. Preserve dated draft rules, completed-day locks, holidays,
revision handling and calculations. This is presentation organization, not a setup migration.

### Dashboard workflow refinement — 2026-12-02

The catalogue uses shared Search plus View, matching Configure's secondary-control hierarchy.
Favorites only and Refresh live in the Material menu; an active Favorites filter remains visible
and directly clearable. Dashboard names open read mode; Edit stays a direct row action. Put the
asset-owned Manage action in a secondary row menu, preserving its existing native-guarded route.
Keep mobile name space by sizing that action column to its actual controls.

Both focused editors identify Edit dashboard and keep independent Save plus guarded Done/Cancel.
Use No changes rather than Saved for a clean editor. Site default describes the existing Site
choice, distinct from an asset's opening-dashboard reference. Standalone asset-editor fallback
navigation returns to that exact canonical dashboard reader for both save and cancellation; explicit
validated return origins keep precedence. No definitions, bindings, defaults or grants are rewritten.

## Monitoring Study 02 — approved 2026-10-08

Use `mockups/fresh-monitoring/index.html` as the visual reference: neutral warm workspaces,
light/dark surface header, quiet text navigation, orange active marker, Inter and small radii.
Keep configured branding and palettes. Overview, Assets, Dashboards and Analysis are the main
destinations; Analysis opens existing Reports and Insights. Preserve deep routes and permissions.
Use breadcrumbs only where they provide asset/configuration context, not repeated root labels.

Asset tiles use state colors, one reported state and one validated availability result.
Stale data remains last known with separate freshness, never a new industrial state. Compact
tiles retain availability; decorative line art has no telemetry or interaction. Availability
uses a large server percentage, a small duration bar and one duration breakdown. Unknown and
pending time remain visible. The generated asset overview gives availability a full-width first
row; no saved custom layout is rewritten. Configuration retains its property navigator and
independent saves. Reuse Studio primitives where compatible with this quieter design.

## Workflow reliability patterns

Keep a selected report scope shareable and explicit; never broaden an inaccessible or empty asset selection. Distinguish no results, filtered results, processing and confirmed zero events. Offer the smallest recovery action beside the affected content: Retry, Clear filters, Generate selected-day detail, or connection settings. Keep previous confirmed evidence visible when a later operation fails. Administrative setup tasks belong only to authorized editors.

Long-running writes may pause after the current confirmed save; display progress without implying an in-flight server write was cancelled. A collapsible note composer preserves drafts and restores focus after save. Report exports use a reviewed, frozen-data preview with explicit Download. Chart failures preserve accessible numeric/report evidence. Bound authentication/history requests, and clean up chart observers and read subscriptions when views end.

The latest validation and live acceptance limits are recorded in [workflow reliability refinement](workflow-reliability-refinement.md).

Factory Intelligence uses a quiet industrial workspace design. Help people find a machine, understand its current readings, and configure one property at a time. Use shared patterns instead of styling each feature independently. Branding remains configurable; operational state belongs to ThingsBoard.

## Shared foundations

The Brunvoll color preset uses the public website's `--dark-cyan` #00859b for accent and
`--dark-slate-blue` #005587 for buttons/header-brand color, checked 2026-10-18 at
https://www.brunvoll.no/. Select it through App settings → Appearance and Save theme.
Reuse existing light/dark surface and contrast handling; preserve operational state colors
and saved customer palettes. This is a website-matched preset, not
a claim of compliance with an official brand manual.

Use `src/styles/_tokens.scss` for color, typography, spacing, borders and focus. Use `src/styles/_product-design.scss` for page headings, surfaces and Material control styling. Inter is the application font and Font Awesome supplies icons. Neutral surfaces, thin dividers and small corner radii define workspaces. Reserve accent color for navigation, actions and selection. Reserve state colors for the supplied industrial state.

`StateBadge` presents the five standard values consistently: RUNNING, IDLE, STOPPED, SETUP and FAULT. `ConnectionStatus` reports the telemetry transport connection separately. A connected stream does not prove that a reading is current. Preserve source timestamps and expose freshness without creating an OFFLINE machine state.

## Navigation and actions

The top navigation contains Overview, Assets, Reports and Insights. App settings and account actions are utilities. Breadcrumb parents are links; the current location is text. Do not add a duplicate back button beside the page title.

The account menu includes a light/dark theme switch. Persist this browser-local preference independently of brand colors and connection settings. Use shared surface, text and state tokens in both modes, including Material controls and overlays.

All feature screens, property trees, pickers, dialogs, notifications and dashboard widgets use these semantic tokens. Avoid literal light-only backgrounds, text and borders in feature styles. Canvas charts read the same tokens and redraw on theme changes; chart legends and tooltips must match the active palette without changing data or resetting zoom.

Within a machine editor, retain the property tree and open the selected property or read-only dashboard beside it. Open dashboards in view mode; Edit dashboard enters focused editing with the machine tree hidden and the builder using the full workspace width. Preserve the tree’s expansion and selection while hidden, and restore it beside the same dashboard after a successful Save or confirmed Cancel. Keep global navigation and breadcrumbs visible during editing. Use tree add actions to open focused creation dialogs.

On the standalone asset view, use one workspace navigation row for Dashboards, Timeline, Alarms, Notes and Reports. Show the current dashboard name, using a routed selector when multiple dashboards exist. Show the telemetry connection once beside the asset heading. Give each reading a clear title, centered value, and source timestamp; preserve the saved Gridster geometry in read mode so the display matches the editor.

Use one primary Save action for the current editor. Disable it when there are no changes, required information is invalid, or a request is pending. Provide Discard for a modified property where supported. Save each section independently. Keep secondary actions outlined or text; put infrequent actions in a labelled menu. Separate destructive operations and make their confirmation explicit. The dashboard builder uses a compact command toolbar above its canvas while editing, with the widget library toggle, name, saved status, Cancel, and Save. The read-only dashboard does not show editor commands.

Protect unsaved work on route departure and browser reload. A cancelled sign-out must preserve the session and draft. Dashboard edits also need protection when the property tree switches views. Clear the saved baseline after a successful save.

## Information hierarchy

Each page has one clear title, a compact action area and a working surface. Prefer grouped form sections and dividers to nested cards. Use cards for distinct readings or draggable widgets. Overview metrics form one summary strip. Machine rows show a human name, state and time; technical names appear only when distinct.

Keep core fields visible. Hide technical identifiers and advanced settings behind disclosure. Show required markers and errors beside their fields. Measurement editors pair configuration with a signal preview, and adapt to a stacked layout on smaller screens. Preserve explicit source identity, key, value and source timestamp.

Use short labels and task-specific empty states. Avoid architectural explanations, repeated mapping summaries outside their editor, and controls for unavailable features. Reports and Insights present finalized server results, with explicit missing-data and integration states. Configuration provides independent Connection, Appearance and Branding sections. These are browser-local settings; the connection recovery page is available from sign-in.

## Feedback and accessibility

Use the shared operation snackbar for completed create, save, update and delete operations. Keep validation and persistent errors next to the relevant controls. Success messages expire; actionable warnings and failures remain dismissible.

Keep accessible names on icon buttons, visible keyboard focus, dialog focus management and Escape dismissal. Provide keyboard alternatives to dashboard dragging. Do not communicate state using color alone. Respect reduced motion and reflow layouts without obscuring actions.

## Coverage of the unified UX pass

- Overview and Machines: shared headings, connection indicator and state badges; compact summary and readable rows.
- Machine view: concise actions menu, common state display and measurement styling, no duplicate back navigation.
- Machine editor: independent section actions; unchanged identity save disabled; identity discard; dangerous measurement removal identified.
- State editor: common inputs and actions, consistent state colors, accurate latest-sample label.
- Dashboard builder: shared controls, compact palette, saved status, guarded cancel/navigation and saved-baseline reset.
- Telemetry browser: shared page heading and control theme while retaining source browsing.
- Configuration: connection routing, color themes and white-label branding with previews and independent save/discard actions. Reports and Insights retain honest availability and integration states.
- Login, creation dialogs, quantity picker and notifications: shared control dimensions and existing accessible dialog patterns.

Validation: production build and 42 existing contract/model tests. Browser review covers authenticated navigation and representative editor interaction; no destructive data operation is required for appearance verification.

Machine dashboards and focused dashboard editors use the full available workspace width with 8–16 px outer gutters. Keep ordinary configuration forms at their existing reading width.

Availability widgets follow the MachineMetrics donut/center-KPI pattern: one Apache ECharts ring of authoritative scheduled-duration totals, the valid server percentage in its center, and one aligned list of category durations beside it. Remove the horizontal bar and duplicate metric tiles. Do not show empty unknown/pending rows. Show the elapsed scheduled total once below the duration list. Place Today and any attention status above, data coverage and update time below. Put date/timezone in the Today tooltip. Keep small widgets responsive, theme-aware and accessible through the HTML value and duration list. A missing percentage remains an em dash; the coloured ring is a duration distribution, never a fabricated availability percentage. Reference: https://docs.machinemetrics.com/docs/product-guides/dashboards-guide/#12-donut-chart-widget. Unknown coverage remains separate from downtime. Use explicit Incomplete data, Calculating, No scheduled time and Outdated data labels; previous-day results are never presented as today. Builder previews are placeholders. The current machine’s normalized StateMonitoring configuration anchors the widget; its fixed derived summary is grouped into the owning dashboard’s realtime connection.

Availability breakdown colours use dedicated theme tokens: vibrant green for Running, coral/red for Downtime, hatched amber for No data, and patterned blue for Calculating. Labels describe scheduled-time categories; Downtime includes all recorded non-RUNNING canonical states, not just STOPPED. Data coverage is distinct from availability. Match legend and metric markers to bar segments in both themes.

Availability polish: use a stronger widget title, restrained surface shading, a larger rounded ECharts ring, an aligned duration list and quiet period/attention chips. Hover and keyboard focus on a duration highlight the corresponding ring category; provide exact duration through its accessible name and tooltip. Preserve the single visible occurrence of each category/value, meaningful incomplete-data presentation, reduced-motion support and original report totals. Verify the footer fits the saved widget height in both light and dark themes.

Availability UX review: keep the unavailable KPI reason beside its value inside the ring, and use a plain empty state when there is no current report. Material tooltips on duration rows support focus and long press; keep hover and focus highlight states independent. Stack chart/list below 520 px container width. Below 360 px, prioritize the KPI and all durations without a decorative ring so the widget fits its existing height. Preserve the same report and coverage rules at every size.

Availability targets are optional widget settings. Color target attainment only when the server percentage is valid; missing coverage stays explicit. State timeline uses progressive disclosure with range, refresh and zoom controls. Expand the read layout temporarily so the KPI remains visible, preserving saved geometry. History loads on demand, and timeline failure never blocks the availability summary. Previous-period comparisons require finalized comparable server reports and are not shown from today’s checkpoint.

Shop-floor Overview uses responsive machine tiles linking to the default dashboard. Keep each tile to name, reported state, a separate stale indicator when needed, and valid today's availability in Standard/Large sizes. Search and attention/data filters operate on the grouped result; show progressive grouped-query loading honestly. Stale data retains its reported value with a separate label and does not enter current-state counts. Machine details includes a compact persisted-setup checklist; clicking a row navigates to the existing property editor without discarding drafts. Live verification is a timestamped read check, distinct from configuration and continuously subscribed operational views.

The machine workspace now offers Dashboard / Timeline views. Timeline uses a compact range toolbar, optional configured-measurement picker (maximum three), one common cursor and zoom, and aligned state, schedule and numeric lanes. Current state and freshness sit above the recorded-history workspace. Saved-calendar bands supply shift context including excluded breaks; they do not claim historical execution or recompute availability. Missing or truncated observations remain visible. Both themes use the existing design tokens. Native disclosure controls contain custom date ranges and measurement selection; narrow screens stack these controls without horizontal overflow.

Shop-floor tiles use full state-colored surfaces with machine name and a prominent state/icon. Standard and Large sizes include one compact footer: today's availability percentage when valid, otherwise the shared availability status, and source-update freshness. Never show an invalid or stale percentage. Compact shows name and state only. Remove duration bars, coverage and duplicate metrics from tiles; these belong in the machine dashboard. Provide Compact (160 px), Standard (230 px default), and Large (300 px) responsive grid densities, remembered as a browser-local preference. Missing/stale readings remain neutral with explicit freshness; preserve the last reported stale state separately from its freshness indication. No time-in-state or KPI is inferred in Angular. Preserve keyboard focus, reduced motion and both themes.

Shop-floor color refinement: use brighter state surfaces with contrasting dark text in both themes, a darker machine-name band and a centered state with a restrained circular icon backdrop. Keep the full-tile state color, existing density choices and minimal content; do not restore coverage or duration breakdowns.

Machine overview is an automatic read-only dashboard of the saved machine model. Show it beside custom dashboard tabs and in the property tree; allow it to be selected as the default from dashboard settings. Generated widgets inherit measurement metadata and existing theme/interaction patterns. Do not expose Edit for automatic layouts or duplicate operational calculations. Existing custom defaults remain authoritative until the user changes them.

Downtime review uses the shared report workspace and selected-machine/day context. Keep intervals and a concise reason ranking together, offer duration/time ordering, unassigned filtering and pagination, and assign reasons in a focused modal with optional revision history. A failed save keeps the modal draft. Read-only deployment/permission state is explicit and disables write controls. Insights ranks only reviewed, report-matching intervals and links to the same review workflow. Unknown coverage is excluded visibly; no guessed reason or availability percentage.


### Overview controls and fleet navigation — 2026-10-03

One quiet toolbar contains Search, a Tiles / Floor layout switch, organization Filters when applicable, and View options. Sorting, tile size, saved views, manual refresh and Operator display appear only inside View options. Open only one disclosure panel at a time. State summary buttons are the sole state-filter control; do not duplicate them with a dropdown. Canonical state summary buttons filter the grid; missing/stale data is separate from Stopped and Fault. Summary counts describe the selected organization, while the results line states visible versus authorized fleet totals and indicates ongoing page loading. Clear filters resets search, state and organization together. Tiles retain the approved full state colors and one availability result; source timestamps are available on hover/keyboard focus. Empty filters provide Clear filters; failed data reads provide Retry.

Fleet pages use consecutive grouped query commands on one existing ThingsBoard socket. This is progressive loading, not a fleet capacity guarantee. Refresh/retry rebuilds the query inventory after provisioning or deletion.


## Commissioning UX refinement — 2026-10-03

Keep the saved-setup summary in the main asset-details section, with direct links to focused configuration sections. Show required-check progress and a direct next unresolved setup action; optional measurements do not block readiness. Detailed checks remain expandable and live verification remains separate from saved configuration. Refresh after confirmed saves or availability activation.

Empty availability widgets inspect existing authorized provisioning status independently of telemetry. Distinguish not enabled, prerequisites, waiting for a first report and verification failure. Offer the Calendar setup link only when verified tenant-admin access allows configuration. Do not enable calculations automatically. Automatic read dashboards temporarily shrink empty full-width availability panels and move following widgets; preserve custom/saved geometry and restore normal geometry when a report arrives.

The state mapper uses one mapping table with output keys behind a disclosure. Put Test and Save together in the existing sticky action bar. Reopened saved mappings show Saved mapping / No changes, separately from a current test result. Draft changes invalidate tests; in-flight test results for an older draft must not authorize saving the new draft. Saving requires a changed draft and a passing ThingsBoard test. These changes do not alter canonical states, TBEL or KPI calculations.

## Workspace refinement — 2026-10-04

Floor mode hides fleet counts by default; State counts reveals them. The factory toolbar stays compact and supports native fullscreen, including Material overlays and Escape to exit. Overview mode, search, state and organization filters, selected factory, and each factory's map position are session-local presentation preferences scoped to connection and signed-in user. Persist neither telemetry nor unsaved layout drafts. Validate restored values and select only factories in the authorized directory.

At reduced canvas zoom, enlarge typography in canvas coordinates and progressively hide secondary measurement details. Preserve state-colored machine markers and full names in their accessible descriptions. Numeric value widgets may show a bounded recent-history sparkline. Small legacy floor value widgets retain their value-only presentation. Operating bands are optional explicit measurement display metadata with two finite ordered bounds; gauge range never supplies an implicit operating band. They do not configure alarm rules or change industrial state.

Reports show finalized daily percentages above the detailed table. Include every completed day in the requested window using the machine timezone, leave missing/invalid percentages as gaps, and preserve true zero percentages. Do not average these percentages or calculate availability in the browser. Report filters use the shared toolbar/disclosure pattern. Missing availability inspects existing provisioning and offers setup review or retry without provisioning automatically.

### Readability and task hierarchy — 2026-10-04

Floor labels preserve the machine's distinguishing identifier or name tail at reduced zoom; accessible descriptions retain the full name. Fit content frames all layout objects with padding while Fit canvas retains the whole drawing. The floor workspace uses the remaining viewport height and groups factory/view controls together. Semantic state fills come from shared floor tokens in tiles, markers, summaries, legends and timelines; labels use a contrasting shared color. Availability uptime uses the same RUNNING fill while downtime remains a separate duration category.

Commissioning checks use a Ready · n/n or required-check status disclosure; incomplete setup exposes its next action beside the compact status strip. Live verification remains distinct inside the disclosure. The automatic dashboard places availability, current state and the first configured measurement in a compact first row, followed by the state timeline and remaining measurements/cameras. This changes only generated presentation; custom dashboard geometry is preserved. Its availability summary avoids a nested scroll region and redundant embedded timeline. Machine action menus start with Edit and separate Delete from template actions. Reports retain their table when percentages are unavailable and replace an empty plot with a concise period-specific state; do not render an empty percentage grid.

### Quieter administration workspace — 2026-10-04

Dashboard editing uses one command bar and a clearly marked sample preview. Open the widget library from Add widget; existing dashboards start with it hidden and empty dashboards start with it open. Search filters only the available widgets. Widget titles appear once; drag/configure/remove chrome appears on hover or keyboard focus on pointer devices and remains visible for touch devices. Properties retain the measurement selector and appearance; exact grid size and optional gauge range overrides use disclosures. Configuring a widget must still overlay the canvas without resizing it.

Show the commissioning checklist on the Machine section, keeping measurement, calendar, state and dashboard workspaces focused. Configuration uses a narrow section navigation, compact theme choices, a separate presentation preview on wide screens, and a sticky current-section Save/Discard bar. Put restoring defaults in More actions. Retain all existing persistence, validation and confirmation behavior; visual edits never change privileges or machine calculations.

The main Machine form keeps identification and physical-machine details visible; optional organization/external IDs sit behind a disclosure. Measurement save status appears once in the action bar.

### Overview hierarchy — 2026-10-04

Keep the machine tiles as the main Overview content without an outer card or repeated Shop floor heading. State counts use a compact horizontal row. Preserve visible result totals, active-filter feedback and Clear filters when controls are collapsed. Operator display is a secondary View options action; Escape exits and returns focus to the visible options trigger. Keep the existing tile colors, configured densities and authoritative telemetry behavior.

### Asset terminology — 2026-10-05

Use Assets for the equipment directory and user-facing entity labels. Equipment type in identification distinguishes Machine, Robot, Assembly cell, Test bench and Other, independently of optional monitoring capabilities. Keep category and physical identity details. Existing unspecified equipment remains unspecified; retain native model types, URLs, source bindings and saved configuration.

### Asset dashboard refinement — 2026-10-05

Give the asset name and optional equipment type a clear heading, followed by one workspace navigation row. Do not render a redundant dashboard tab for a single automatic dashboard. Preserve saved Gridster geometry. Center the current-state reading and use a restrained state-colored edge and surface; preserve authoritative state values and source timestamps. Keep raw telemetry keys in tooltip detail rather than normal dashboard copy. State-history widgets use one title/range/zoom toolbar, a state legend and a collapsed Recent transitions disclosure, avoiding a duplicate current-state reading. Camera widgets own their title. Keep embedded dashboards beside the asset tree and their explicit edit action; standalone dashboards remain monitoring views.

Small numeric dials use sparse endpoint/midpoint labels and restrained ticks to avoid overlapping scale text. Preserve configured ranges, units, precision and the exact reading; do not auto-scale the measurement or change monitoring rules.


### Asset workflow navigation — approved 2026-10-05

Dashboards is the primary asset monitoring destination. Show the current dashboard name even when only the automatic dashboard exists; multiple dashboards use the existing routed selector. Authorized asset editors have a visible Configure asset action and contextual New dashboard / Edit dashboard actions. Read-only users retain monitoring navigation without editing actions. Asset configuration is a distinct mode with a guarded Return to dashboard action and section-specific saves. Breadcrumbs use the already-loaded asset display name and current configuration section; restore section selection from existing tab query parameters. Keep App settings distinct from asset configuration. New asset creation starts with identification and equipment type, with optional equipment details collapsed. Preserve native permission checks, routes, telemetry bindings, saved layouts and ThingsBoard persistence.


### Asset directory refinement — 2026-10-05

Use one primary toolbar with search, state selection and authorized result count. Saved views sit behind View options; show organization filtering only when there are configured identifiers or an active organization filter. Keep selected criteria visible with one Clear filters action. Preserve source update timestamps on narrow screens and expose full asset names/full timestamps through titles. Retain last received rows with an explicit warning during a temporary unavailable connection; these remain last received observations, not new state. Remove the obsolete first-100 label because the grouped subscription already paginates. Existing permissions, saved-view scope, subscriptions and asset actions remain unchanged.


### Investigation and downtime review workflow — 2026-10-05

Reason drill-down from Insights opens all report-matching completed days in the selected range, rather than silently showing the first day. The review queue preserves the owning period/timezone on each frozen server event; sort, reason and unassigned filtering do not derive downtime. Distinguish days with generated detail from days whose events all have assigned reasons. Preserve day/reason/unassigned/range context when opening bounded timeline investigation and provide Return to downtime review. Read-only users may inspect annotation history in a read-only dialog; writes remain behind the existing audited proxy policy, with no new grants. Reports/Insights hide empty organization filters, label the disclosure Organization, and expose report timezone context. App settings actions follow native configuration permission. Existing commissioning checks and portable templates remain the reuse basis; broader operator annotation rights and tenant-wide configuration health remain separate acceptance/design work.

### Ten-cycle workflow review — 2026-10-05

Native search inputs support quick reset; organization disclosures use the same label across fleet/report views. A saved-view label represents matching criteria only; changed criteria show Custom view. Asset load failures expose Retry without duplicating the grouped feed; old/future source timestamps receive separate freshness labels while retaining reported state.

Report scope changes reset contextual day/reason/unassigned filters. Downtime CSV exports matching rows across pages in the displayed sort order, and its label makes that scope explicit. Protect changed reason-dialog drafts on every dismissal path, using the existing confirmation. Dashboard properties move focus to Close and restore the originating cog; keep the overlay non-modal and canvas geometry stable. Alarm failures never masquerade as successful empty results. Measurement previews inherit decimal precision immediately after field commit and flag future timestamps. See `docs/ux-iteration-review.md` for the ten findings and verification limits.


## Search, recovery and pending operations

Show active criteria beside the result count after controls close. Keep reading freshness separate from machine state; missing or stale readings can be filtered without changing the reported state. Empty searches offer a direct reset. In modal source/unit pickers, Escape clears an active query before closing on a subsequent Escape. Distinguish partial results and failed reads from empty inventories. Clear obsolete keys and value previews when switching telemetry entities.

Reflect pending operations in their controls. Historian refresh stays disabled during its request; calendar mutation controls stay disabled during saving. Saved calendar revisions do not advertise draft-only interactions. Keep validation beside the owning field; dashboard save opens invalid widget properties. Label note versus handover creation explicitly and expose the message length limit. Retained notes after a failed refresh are identified as previously loaded.

## Commercial monitoring workflow refinement (2026-10-05)

Management comparison uses one evidence table over completed asset-local days, with status replacing unavailable percentages rather than displaying fake zeros. Date/scope/sort are explicit; no fleet average. Preserve comparison context when inspecting one report and focus the opened detail. Insights uses recorded-loss Pareto with accessible exact-duration links and direct investigation. Existing accepted colored Overview tiles stay unchanged.

Dashboard editing supports bounded Undo/Redo and duplication behind the existing properties/context actions. Respect input-field native undo, retain custom geometry and show copies as drafts until save. Confirm dashboard removal as well as widget removal. Asset Display reuses the mounted monitoring view, hides engineering chrome and exits safely with focus restored. Do not turn presentation mode into an access control or introduce industrial-state inference.

Comparison exports offer a preview before Download and retain the selected scope and each asset's calendar basis. On narrow screens scroll the results table, not the whole page; its region is keyboard accessible. Inline comparison asset selection autofocuses search and returns focus to its trigger on Apply, Cancel or Escape. Gauges label out-of-scale values quietly while retaining the actual value; do not infer an alarm from display bounds.

## Professional monitoring and engineering refinement — 2026-10-05

Preserve Studio visual tokens and accepted colored fleet tiles. Asset monitoring offers an on-demand authorized switcher beside the asset name and preserves the selected monitoring view. Its navigation uses the existing unsaved-change route guard once. A requested unavailable report asset never silently becomes another asset; require explicit reselection. Report type precedes scope; PDF and CSV exports share a menu and previews identify the frozen asset/report scope.

Generated top dashboard rows divide the available width evenly for one to three readings; saved custom Gridster layouts remain untouched. Widget discovery groups existing widgets by purpose. Properties show inherited measurement unit/range/precision read-only and put technical source detail behind a disclosure. Editor sample values are explicitly marked, local-only and never published as telemetry. Dynamic native selectors must retain the selected model value as options arrive. Shared Studio dialogs extend Material defaults, including roles and focus behavior.

Existing asset configuration starts with a compact commissioning status and next useful action. Expand the detailed checks on demand; identify optional measurements separately from required checks. QUDT labels must distinguish different semantic IDs even where the upstream catalogue repeats the same English label. No unit conversion or monitoring rule is inferred from the label.

See `docs/professional-ux-review-2026-10-05.md` for findings, checks and acceptance limits.

Global Find asset and Ctrl/Cmd+K reuse the authorized asset picker and open the asset's default dashboard. Suppress the shortcut while dialogs or monitoring display mode own interaction. Mobile navigation exposes the same action. The existing route guard protects engineering drafts. Removed explicit dashboard links identify their resolved fallback rather than silently presenting another layout. Reports expose the count of unique local days reported in the selected completed-day scope.


## Quiet monitoring chrome — 2026-10-08

The default Shop floor view shows its heading, asset tiles and one actions menu. Search, state and organization filters open on demand; active criteria and reset remain visible after controls close. View options, fullscreen and refresh share the same menu. Connection health appears when action or attention is needed; individual source freshness remains separate from reported industrial state.

Global utilities live in the account menu, with Find asset also available through Ctrl/Cmd+K. Asset monitoring keeps Dashboard, Timeline and Alarms as its primary views; occasional actions share one menu. Configure asset remains a direct authorized action. Avoid repeating configuration labels and complete-data badges. Preserve native permissions, accessible labels, recovery paths and server validity.


## Shared location scope — 2026-10-08

Use one compact Locations selector above monitoring workspaces. Its searchable tree opens on
demand; Pin navigation makes it a temporary sidebar. Scope selection persists across Overview,
Assets and Analysis in the signed-in session. Location includes nested areas, never permission
inheritance. Show explicit empty/unavailable scope; preserve area context when opening an asset.
Viewers see only assigned native-readable assets and accessible ancestors. Keep scope away from
configuration and focused editing. External identifiers remain a separate optional metadata filter.
Report deep links identify an asset outside the current scope; user scope changes clear an
incompatible report selection without automatically substituting another asset.


## Measurement-only assets — 2026-10-16

Start a new asset with one starter selector, identification and an explicit monitoring purpose.
Default to Measurements only. Show state/calendar setup when selected or already configured;
never disable runtime configuration through a presentation control. Changing asset type does not
rewrite measurements or saved dashboards. Keep independent saves and unsaved-route protection.

For measurement-only assets the setup checklist asks for measurements and a dashboard, not a
running signal or production schedule. Overview/directory tiles show the asset type and dashboard
entry in neutral styling instead of missing state/availability warnings. Actual measurement
widgets retain their source timestamp and no-data handling. Add measurement presets inside the
existing source-selection modal, with clear unit confirmation and normal QUDT editing afterwards.
Do not imply that display ranges are alarms or that selecting a preset converts raw telemetry.


## Task-first creation and recovery — 2026-10-16

New asset creation is a focused form: starter, identity and one Create action. Keep type and
monitoring-purpose customization behind Customize setup rather than repeating the starter's
choices by default. Reveal the full property navigator after confirmed creation; existing
asset configuration keeps independent section saves and draft guards. Do not show a commissioning
checklist or No changes status on a not-yet-created asset. Cancel remains guarded.

Allow form submission to explain invalid input inline; mark fields touched, associate name errors
and focus the first invalid control. Keep nonessential identity and external identifiers collapsed
for creation. The existing asset editor remains full width; only creation is bounded for readable
form proportions. Empty measurement sections give an Add first measurement action.

The directory retains fast search, with state filtering only where applicable or already selected.
Saved views and external identifiers share Options. Active criteria remain visible and empty
results offer one reset action. Normal Connected is quiet; recovery/connection problems remain
visible. Overview disclosures focus their controls and return focus to the owning menu on Close
or Escape. A failed saved-mapping read offers Retry loading without discarding an edited draft.
These changes alter presentation and interaction only, not persistence, grants or calculations.

## Moving assets — 2026-10-16

Use one Move to location dialog from the asset directory, asset actions and Sites & areas.
The existing asset editor exposes Change location beside the current placement. Show current
and destination paths, with a searchable site/area tree and one Move asset action. Exclude the
moving area and its descendants, prevent unchanged placement, and verify native write access.
Keep this administrative operation restricted to tenant administrators with the required grants.

Recheck the placement captured when the dialog opened before writing Contains relations. Confirm
the new relation before removing the old one, and confirm the final placement before showing
success. Native relation changes are not atomic: surface partial failures and require refreshed
locations before retrying. Refresh shared location metadata after dismissal, including partial
failure cancellation. Moving changes placement only; asset identity, configuration and permissions
remain unchanged. Cross-site moves flag that site dashboards may need updating.


## Visible theme application — 2026-10-18

The configured header color must style the real application header, not just its monogram or
settings preview. Use the existing light header text tokens and contrasting active/focus markers.
Navigation, focus and tree selection inherit the palette while machine states retain semantic
colors. This corrects the former neutral header's disconnect from the Header color control.

Appearance edits preview across the mounted app immediately, including custom valid colors.
Keep the preview transient and limited to Appearance: Save theme persists it; Discard, changing
settings section or leaving the page restores the saved palette. Invalid custom colors never
enter the global theme; normal Save validation remains visible. Light/dark remains an independent
immediately persisted preference. Preview never changes connection, branding identity or grants.

## Site and nested area creation — 2026-10-18

Sites are always top-level locations; never silently convert or nest a Site. The creation API
rejects a Site with a parent, and existing placement validation rejects moving a Site. Existing
conflicting relations remain visible for review, without automatic data conversion or deletion.

Sites & areas exposes New site globally. New area is available from All locations with a parent
selector; selecting a Site preselects that Site, and selecting an Area offers New subarea with
that Area preselected. Parent site or area choices show full paths. Native type remains AREA at
every nested level; purpose is descriptive. Machines may belong directly to Sites or Areas.
Existing administrator/native grants and create/readback/partial-failure behavior remain intact.

## Individual location details — 2026-10-21

Sites & areas exposes Edit on each location row and Edit site / Edit area for the selected
container. Use a focused modal that reads the saved details first; focus Display name after
loading. Areas also expose the existing Production / Warehouse / Utilities / Other purpose.
Disable unchanged/pending saves, retain failed drafts and confirm native readback before success.
Edit the human-readable native label, preserving the stable technical name and all native fields.
Purpose updates merge into areaProfile, preserving other keys. Placement, children, dashboards,
telemetry and permissions are not modified. Preflight changed details and report uncertain/partial
writes explicitly; closing refreshes the location tree even after partial failure. Existing
administrator and native asset-write checks remain authoritative; no Site/Area type conversion.

## Monitor workflow and machine cards — 2026-10-30

Engineering uses three primary tasks: Monitor, Assets and Analysis. Existing site-dashboard routes
belong to Monitor, with Shop floor and Site dashboards as inline local choices beside the Monitor
heading. Fullscreen keeps its selected location heading. Site editor drafts keep their focused
heading and route guards. Viewers retain their quiet My assets / Site dashboards experience.

Search, single-asset alarms and authorized settings have recognizable labelled header utilities;
theme and sign out stay in Account. An alarm shortcut from an asset retains that asset. Do not
label the current single-asset alarm browser as a fleet inbox. Analysis has one consistent view bar
across Reports and Insights, retaining asset and period on route changes. Overview / Timeline /
Alarms form the asset monitoring workspace, with Back to monitoring in configuration.

Tulip reference: https://support.tulip.co/docs/machine-monitoring, Machines grid view screenshot.
Adapt the functional layout, retaining our own typography, canonical states and brand system:
name and explicit state/icon in a darker split header, one availability result in the colored body,
source-update freshness in a quiet footer. No decorative equipment graphic, duplicate state or
fabricated duration. Keep neutral stale/missing data, source-time detail, valid-zero percentages,
measurement-only assets and all tile densities. Card readings use the existing grouped feed only.

Workflow reference: https://docs.machinemetrics.com/docs/product-guides/dashboards/.
No new jobs, quality, OEE, commands, viewer writes or calculation architecture is introduced.

Live follow-up (2026-10-30): inspected the administrator's real Shop floor at Compact, Standard
and Large densities, restoring its original Large preference. Verified Monitor → Site dashboards,
Availability → Loss analysis → Availability with the same asset/seven-day scope, and Analysis →
asset → configuration. No native asset or configuration data was written. Fixed card accessible
names to include identity, reported state, gated KPI and freshness; made the owning Site explicit
beside site-dashboard actions even at All locations; updated the downtime empty-state wording.
Final template fixes compile successfully. The development reload returns this in-memory-auth
session to sign-in; final rendered recheck, dark/mobile and non-administrator acceptance remain
pending. This does not establish WCAG conformance or production acceptance.

## Shared location picker — 2026-10-30

Location selection uses a bounded, theme-aware PickerPanel over the existing CDK anchored overlay,
with one title/Close area, search/tree body and action footer. The trigger is an outlined scope
control with visible expanded state. Keep Refresh, authorized Manage locations and Pin/Unpin in
one footer; the pinned tree retains its own footer. Use shared TwynixTreeRow geometry/selection,
small expanders, type icons, Site/Area metadata and a check for the current selection. Long labels
truncate without widening the page. Keep native Material tree navigation and native caller scope.

PickerSearch is shared by location navigation, asset switching and move destinations. It provides
consistent search/clear controls, focus treatment and clear-first Escape behavior; a subsequent
Escape lets the owning popup dismiss and restore focus. Maintain existing query limits, single-match
Enter handling for asset switching and disabled state during moves. Show loading, error/retry and
one no-match message distinctly. Search retains authorized ancestors and matching subtrees without
adding inventory reads, telemetry subscriptions, permissions or persistence.

Live picker verification (2026-10-30): administrator popup layout, ancestor-preserving M10 search,
clear-first Escape, second-Escape dismissal with trigger focus restoration, pin/unpin and the shared
asset-switcher search were inspected in the running app. The pinned layout exposed auto-margin
shrink-to-fit on the grid's page-content item; give the shared page-content wrapper width: 100%
while retaining its max-width. Build passes after this fix. That final stylesheet reload returns
the in-memory-auth session to sign-in; post-fix pinned-width rendering, dark/mobile and restricted
account acceptance remain pending. No native hierarchy or asset settings were changed.

## Coherent workspace redesign — 2026-10-30

Use cool neutral surfaces: light #f3f6fa canvas / white workspace, dark #101722 canvas /
#182231 workspace. Keep the saved branded header and action palette separate. Shared controls
are 38px high, surface corners 6–10px, page titles 24–30px semibold, and numeric readings use
stable tabular figures. Reuse PickerSearch, PickerPanel, TwynixTreeRow and TwynixAssetWorkspace.
Avoid per-feature imitations of these components.

Location belongs in the header beside the task navigation, with its existing optional pinned tree.
The open trigger uses header contrast while the detached popup uses normal surface tokens. Fleet
search is visible; state filtering opens from Filter, and view preferences/display/refresh remain
in one actions menu. This supersedes the older completely hidden fleet search. Active criteria and
reset remain visible. Full-color tiles keep one canonical state and one gated KPI; reduce their
height and avoid a separately boxed status cell. Preserve saved density preference and keyboard
names/freshness. Do not generate fleet averages or time-in-state labels.

Monitoring and engineering share foundations but retain distinct work surfaces. Asset monitoring
uses selected local tabs and framed readings. Configuration retains a quiet tinted property tree,
white/slate form surface, one section save and guarded return. Analysis scopes occupy one grouped
control strip above the chart/table. Calendar provisioning checks share a strip on wide screens.
Preserve existing permission checks, errors, persistence, chart zoom and saved Gridster geometry.

See [redesign review](ux-workspace-redesign-2026-10-30.md) for observed checks and remaining acceptance.

## Quiet default overview — 2026-10-30 follow-up

The previous redesign still repeated too much chrome. Replace Monitor + segmented view tabs with
one contextual heading selector: Shop floor / Site dashboards. Shop floor normally shows that
heading, Search and filter, one actions menu, then the tiles. Remove the separate visible search,
Filter button and asset-count toolbar. Search and State open together; show active criteria and
Clear filters independently of the disclosure. Closing returns focus to Search; closing options
returns to the actions trigger. Retain the underlying result announcement for assistive technology.

Consolidate global Find asset, asset alarms and authorized settings into Account alongside theme
and sign out. Retain keyboard search and native guards. This overrides the earlier visible-search
and header-utility rules. Do not hide operational freshness, invalid KPIs or actionable failures.

Live verification: desktop/mobile default layout, contextual dashboard navigation, account utility
items, search M10, closing a filtered panel, retained active scope, Clear filters and focus restoration.
The production build passes; existing 303 tests pass. No operational settings or native data written.

### Flat machine tiles — user correction 2026-10-30

Use square corners and no drop shadow on Shop floor and viewer asset tiles, following the
Tulip-inspired flat machine-grid direction. This overrides the preceding rounded-card treatment
for these tiles only. Preserve state colors, information, density, focus and telemetry behavior.

### State-first machine tiles — user correction 2026-10-30

Prioritize machine identity and reported state over availability. Give the full-width name band
readable typography and the main tile body a large explicit state/icon. Show today’s gated
availability as a small supporting row; retain freshness separately, neutral missing/stale styling,
measurement-only behavior, all densities and accessible names. Viewer tiles also keep availability
secondary to name/state. No industrial value or calculation behavior changes.

Tile balance follow-up: keep identity unchanged; use 26px state text (28px Large) and 20px
availability numerals, with proportionally reduced state icons. Compact uses 20px state / 16px
availability. State remains primary while availability stays readable. Verified on live Shop floor.

### Concrete Tulip grid reference — 2026-10-30

Shop-floor tiles now follow the documented Tulip Machines grid's structure: roughly 2:1 split dark
name/state header, a thin vertical separator, and two-column readings on a flat state-colored body.
Availability and source freshness use the existing grouped data. State icon replaces the reference's
time-in-state number because no authoritative state-duration value is configured. Do not manufacture
that value or read extra tags. This overrides the temporary state-in-body presentation. Full names
remain in title/accessibility labels; missing/stale behavior and density choices remain supported.

## Task-focused Analysis and automatic asset view — 2026-10-30

Analysis has one header containing the report-title selector, asset, period, actions and daily Export.
Shared timezone/report coverage context sits beneath the title inside that header. Remove the
separate report tabs and filter card. Report actions holds Refresh, Open asset and optional external
identifiers. Active external filtering remains explicit. Downtime uses Summary / Events & reasons
rather than separate peer Downtime and Loss analysis destinations. Existing routes and shareable
asset/period scope remain authoritative.

The results table shows shared timezone once and repeats it only for mixed-zone results. No data
and Coverage columns appear when any loaded day needs them; individual day details and exports
retain exact values. Keep invalid/unavailable percentages explicit. Plot caveats appear only when
applicable. Preserve row detail focus, comparison return context and export preview.

Automatic asset monitoring places supplied normalized state and last-reading timestamp in the asset
heading. Remove its duplicate full-width state panel and close the resulting canvas gap. The pure
automatic-dashboard stateInHeader option changes generated layouts only; stored custom dashboards,
bindings and default choices are unchanged. Activity-only and measurements-only behavior remains.
Group availability values with readable gaps; flat operational panels share a dedicated radius token.
Do not treat source freshness as industrial state or add source subscriptions beyond the configured
visible header/widgets.

### Workflow recovery audit — 2026-10-30

- Read-only asset monitoring keeps Monitor selected; engineering routes keep Assets selected.
- Tree Add actions navigate through the existing draft guard before opening their dialog. Cancelling
  stays in that section with correct URL, breadcrumb, tree selection and focus.
- Telemetry selection starts at search and marks only the selected source.
- Required-name errors stay inline with field focus; avoid a second toast repeating the same error.
- Closing report details returns focus to its day action. Mark the selected report in its menu.
- Keep new-asset headings and identification compact. Existing monitoring purpose fits beside type.
- On narrow screens use a labelled configuration icon and prevent automatic availability from
  clipping content behind a nested scrollbar. Do not alter persisted widget dimensions.
- Login supports native browser-filled fields without adding credential persistence.

### Release engineering surfaces — 2026-10-31

Keep Diagnostics, Backup & recovery and Notifications & schedules out of normal viewer monitoring.
Use App settings links and an asset-scoped Diagnostics menu action for authorized engineers.
Diagnostic results distinguish configuration checks from runtime/report evidence and controlled
fixtures. Show incomplete review preparation and capacity limits explicitly. Keep controls on demand.

Configure a numeric measurement's native alarm in a focused modal beside that measurement: unit
context, trigger, threshold, clearing threshold, delay and severity. Save independently from display
metadata, preserve drafts on error, protect dismissal and disable edits while saving. Do not use
configured display ranges as inferred alarm thresholds. No default threshold or test alarm is created.

Recovery exports retain originals and say Prepared until external file persistence is confirmed.
Verification confirms format/checksum, not a full database restore. Delivery setup clearly hands off
to native ThingsBoard; show rule availability separately from tested delivery. Do not present a
browser-local PDF layout as a running report schedule. Native console addresses are ordinary local
preferences, with no token transfer or credential persistence.


### Dashboard discovery — 2026-11-01

Dashboards is a first-class engineering destination beside Monitor, Assets and Analysis.
Use a quiet library: one title/action row, one search/favorites row, then a flat list with
dashboard name, scope and owning Site/asset. Keep automatic/default distinctions secondary.
Creation uses one focused modal for name, Site and scope, followed by the existing editor.
Require Site ownership without requiring a dashboard to belong to a machine. Preserve direct
asset dashboard access and defaults. Viewers see only authorized read-only destinations.
Favorites are local per account/connection; location selection filters discovery and never
changes saved source bindings. Partial failures remain explicit and retryable.

### Asset model versus dashboard workspace — 2026-11-01

Keep properties, measurements and capabilities in asset configuration. Dashboard lists and
layout editing belong to Dashboards, not the asset property tree. A shared Dashboards menu in
asset monitoring lists assigned asset views and relevant Site views; one Manage dashboards link
opens the separate engineering workspace. Use the same menu for viewers without engineering
actions. Preserve asset default landing and old bookmarks. Site dashboard scope is fixed and
must not be retargeted by discovery filters. Dashboard-only writes leave asset configuration alone.

### Separate generated overviews from custom views — 2026-11-01

Dashboards is the custom-view library. Automatic Asset/Site overviews remain available through
monitoring and existing routes, without appearing as library rows. Use a single meaningful Scope
column (Site · name, Area · name, Asset · name, or N assets); remove Belongs to. The compact asset
menu is Related dashboards and lists custom views only. Asset overview explicitly opens the
authorized generated view and is selected only while that view is shown. Existing custom defaults
and viewer assignments remain unchanged; an unavailable automatic view is not offered to a viewer.
All custom engineering stays in Dashboards; asset properties/capabilities stay in configuration.

Custom asset-dashboard deep links select the Dashboards main destination. Asset root/default and
explicit automatic routes retain Monitor; preserve legacy root landing semantics for custom defaults.

## Operations / Reports / Setup — 2026-11-01 approval

This supersedes the previous Monitor / Dashboards / Assets / Analysis navigation and separate
Related dashboards menu. Operations is the single read workspace. Use the shared
OperationsViewSelector for equipment, shop-floor and Site readers; generated and custom views
share that vocabulary. Browse all views opens the existing searchable catalogue. Show the
selected equipment or location as the context heading. Preserve saved custom defaults.

Reuse LocationNavigation as a collapsible Equipment navigator. Never use tree selection to
change a saved view's scope. The tree starts collapsed on narrow screens and disappears during
focused editing; selection continues through existing native caller-authorized hierarchy reads.
Setup contains Equipment and Views, reusing current directory/catalogue and separate guarded
editors. Keep independent asset section saves, explicit Done, native readback and failure recovery.
Use WorkflowReturn for safe, local edit origins. Reports retain existing shareable asset/period
and drill-down return paths. Do not rename native types, migrate persisted dashboards or modify
grants to implement presentation navigation.

### Viewer switching refinement — 2026-11-01

For viewers, show two to four available views as flat, one-click choices in the shared
OperationsViewSelector. A single view is a quiet current-view label. Larger view sets retain the
compact selector. All views opens the same authorized catalogue; no view definitions are copied.

The asset heading opens a compact menu drawn from the existing caller-authorized hierarchy and
current viewer assignments. Mark the current asset; show at most twelve choices and keep the
existing searchable selector for larger/unavailable directories. Recheck assignment when choosing.
Selecting another asset opens its existing default. A single assigned asset has a static title.

Flat viewer equipment lists omit location reset and unnecessary search; search appears above six
assets and full hierarchy controls remain for actual Sites/Areas. Denied asset pages offer My
equipment alongside Retry. Native guards, source permissions, saved definitions/defaults and
engineering navigation are unchanged. No new inventory cache or telemetry subscription is added.

### Engineer editing refinement — 2026-11-01

Reuse EngineeringEditorHeader for asset configuration and both dashboard editors. Show the
editing context and asset/Site identity once; keep Done for clean drafts and Cancel for unsaved
drafts. Existing leave guards protect navigation, including View asset / View live. Keep asset
section saves independent. Dashboard names are edited in the shared header, with inline required
validation; the canvas toolbar owns widget tools, draft status and Save.

Setup section navigation shares its heading row. Engineering catalogue rows distinguish live
View from Defaults & more; name links retain the existing editor routes. WorkflowReturn accepts
the exact asset dashboard-management list as an edit origin, but rejects editor loops and external
addresses. Do not change saved dashboard definitions, defaults, source bindings or caller grants.

### Report selection refinement — 2026-11-01

Reports uses one labelled selection row in the order Report type → Asset(s) → Period. Reuse the
same report-type template and report-control geometry in comparison; keep result sorting and
chart/table choices beside results. Period choices explicitly say completed days. Preserve existing
7/31-day queries, completed comparison-date bounds, timezone/coverage context and shareable URLs.

Single-asset reports and comparison share ReportAssetPicker, using PickerSearch and Material dialog
focus/dismissal. Supply only the existing caller-authorized, location/identifier-scoped directory;
revalidate the returned IDs before loading. Single selection opens immediately; multi-selection
uses Apply and retains its twenty-asset bound. Cancel never changes scope. Never substitute another
asset for a requested unavailable ID or broaden an explicit empty comparison. Keep existing source
calculations, validity checks, exports, saved data and permissions unchanged.

### Explicit dashboard discovery — 2026-11-01 correction

Use Dashboard / All dashboards / New dashboard / Edit dashboard throughout presentation controls.
Setup labels its existing section=views tab Dashboards. Keep the catalogue action visible rather
than hiding it inside the selector. Fleet tiles/floor use Display, not Dashboard. Asset dashboard
selection contains only authorized dashboards; Investigate contains the existing analytical tools.
Investigation selection must not mark a dashboard as currently shown. A single assigned dashboard
becomes a return button during investigation. Retain existing routes, grants, default choices and
all saved definitions. This supersedes earlier mixed View-selector terminology, not storage.

### Location as an optional filter — 2026-11-01

Remove the shell's pinned equipment sidebar and reopen control. The header's Location filter opens
the existing themed, searchable popup only on demand. Show Sites/Areas rather than machines;
selection updates filter state in place and never navigates to a dashboard. Active scope stays
visible in the trigger, with Clear location filter in the popup and empty asset-list recovery.
Without a filter the tile heading is All assets; filtered lists use Assets with secondary location
context. Preserve saved floor/tiles preference. All monitoring content uses the available width.

Keep Sites & areas management in Setup with existing authorization; asset property trees stay in
configuration. Location projection must use already-authorized hierarchy metadata, preserve native
Contains and viewer assignments, and never change fixed dashboard source scope or native grants.

### Direct task destinations — final correction 2026-11-01

Use Overview / Assets / Dashboards / Reports for engineers and administrators. Viewers have assigned
Overview / Dashboards / Reports, preserving existing read-only assignments. Remove Setup and
Investigate as user-facing navigation concepts. Assets owns the directory and the authorized Sites
& areas link; App settings stays in Account. Old Setup URLs redirect through existing engineering
guards to Assets or Dashboards without breaking saved edit-return links.

Asset names open the saved default dashboard. Asset sections are Dashboard / Timeline / Alarms,
with shift, downtime and notes under More. Show named dashboard selection only when meaningful.
Catalogue names always open read mode; Edit is separate and automatic dashboards remain read-only.
Creation uses existing writable-Site checks, and editor routes retain native guards. Existing
saved data/defaults, bindings, relationships, assignment filtering and calculation rules remain.

### Asset dashboard choice — 2026-11-01

Asset editor → Dashboard → Open dashboard selects any readable saved dashboard, or None, with an independent Save/Discard action. The asset click opens that exact saved view. With None, show a quiet empty state and authorized Choose dashboard action. Do not expose competing “Set default” actions in asset dashboard management. Keep existing saved custom destinations compatible until explicitly replaced. The catalogue shows all readable saved dashboards without Location filtering, and separates Open from Edit. Link selection never changes dashboard scope or permissions.


### Reverted visual experiment — 2026-11-01

The user requested reverting the MachineMetrics-inspired redesign. Restore the preceding top bar, full-state-color tiles and existing asset switching. Preserve the prior explicit asset dashboard choice, saved dashboard catalogue, Edit actions, data and permissions.

### Top bar refinement — 2026-11-01

Retain horizontal Overview / Assets / Dashboards / Reports navigation. Use a shared 64 px header height so sticky dashboard toolbars stay aligned. Separate the bounded brand and account utilities with subtle dividers; use flat navigation links and a bottom active marker rather than filled navigation pills. Location is a quiet optional filter with explicit active-scope treatment. Keep configured branding and light/dark semantic tokens.

Preserve username/access-level information beside the account icon where space permits, and show the full identity in its menu at every size. Small screens use the existing keyboard-accessible navigation menu and an icon-only Location trigger with its full accessible scope label. No routes, grants, saved dashboards, asset selection or calculations change. Production build passed; desktop presentation, account-menu identity, narrow header overflow and Enter/Escape menu controls checked in the running application.

### Overview asset-card hierarchy — 2026-11-02

Keep the approved top bar unchanged. Overview tiles retain the full existing state color and square edges. Stack the asset name and icon/state label as the primary reading area, allowing two name lines rather than squeezing it beside a separate state compartment. Keep availability and source freshness in a quiet, consistently aligned footer; omit the redundant Source data label. Preserve compact/standard/large preferences, full accessible names, timestamp tooltips, missing-percentage labels and neutral stale/missing treatment. Do not add controls, metrics or decorative charts. This supersedes the earlier split name/state header presentation only.

Production build passed. Live overview checked with valid percentages and No scheduled time, compact/large densities and aligned footers. Original Large preference restored after checks. No top-bar, source-state, KPI, permission or saved-dashboard code changed.

### Asset Trends — 2026-11-02

Trends is a focused investigation section of an asset, with one compact toolbar: period/custom
range, registered measurements, Follow live/Pause, zoom, link and CSV. The shared chart aligns
normalized state and numeric lanes; diagnostic mode omits the schedule lane, uses distinct signal
colors and retains shared cursors, source timestamps and visible gaps. Recorded alarms appear in
a compact event list with native details and ±5 minute focus; omit the empty alarm chart lane.

Keep live transport status separate from source freshness. Pause freezes realtime and the viewing
window; already-requested historical reads may still finish. Zoom pauses follow. Truncated history
shows bounded-read evidence and a Load visible detail action, never a false complete trend. The
measurement modal stages up to three registered numeric signals with Apply/Cancel and shared search.
Selections are local per account/connection, separate from Timeline preferences. Asset switching,
read-only native grants, saved dashboard choices and the approved top bar stay unchanged.

### Trends verification and noise reduction — 2026-11-02

Use one compact date/time range that follows the actual chart zoom. Keep timezone in its tooltip
and the custom-range editor. Do not repeat connected/paused transport text or aggregation captions
beside the explicit live control. Show connection problems only when actionable. Consolidate bounded
history notices into one Partial history disclosure, retaining per-signal limits on demand and the
Load visible detail action. Hide the empty alarm section. Errors remain visible; do not hide missing
history to make a chart look complete.

CSV uses a mounted native download link, an asset-trends timestamped filename, UTF-8 BOM and a Blob
kept until the next export or view destruction. Export freezes live follow and captures the exact
visible loaded samples. Empty exports are disabled. Preserve source timestamps, units and explicit
history_limited flags; do not claim a complete export when a source read was truncated.

### Branding marks — 2026-11-02

Monogram is optional: clearing it or choosing Remove monogram produces a text-only brand when no
logo is configured. Do not retain an empty badge. Logo takes precedence; removing a logo reveals
only an explicitly configured nonempty monogram. Share this behaviour between shell, sign-in and
settings preview. Accept SVG alongside existing raster formats; retain the 256 KB size bound and
preview before saving. Preserve wordmark aspect ratio within bounded dimensions. PDFs use the
same decoded logo, rasterized locally, so SVG selection cannot break report export.

### Independent logo sizes — 2026-11-02

After uploading a logo, show separate native range controls for Topbar (50–150%) and Login page
(50–300%), percentage outputs and Reset sizes. Use the shared BrandLogo component for both previews
and actual rendering. Scale within proportional width/height bounds with no stretching or cropping;
cap the mobile topbar mark to leave room for navigation. Preview only the draft until Save branding;
Discard restores both sizes and Reset branding restores 100/100. Existing logo-free/monogram choices
remain intact, old stored settings default to 100/100, and report layouts are unaffected.

### Optional brand names — 2026-11-02

Branding has Show organization name and Show application name controls, applied consistently to the
header, login page and previews. Keep saved names available for re-enabling and for existing report
and browser identity. Hiding both produces a compact logo/monogram-only lockup; do not retain empty
name containers. When logo, monogram and both names are absent, omit the empty brand link and login
context column. Save/Discard/Reset use existing independent branding persistence and draft guards.

### Investigation entry points — 2026-11-02

Use existing contextual actions to connect monitoring and engineering with Trends. A saved numeric
measurement exposes View trends in its existing actions menu; do not offer it for unsaved or
nonnumeric sources. Open that registered signal's recent 15-minute history. Return to measurement
opens the same asset/measurement and retains the original safe editor return destination; existing
leave guards protect unsaved edits without duplicate confirmation.

Native alarm details offer Open trends alongside Open timeline. The downtime table keeps one
Investigate menu with State timeline and Measurement trends choices. Both retain native time bounds
and existing report/alarm filter context. Context return links are quiet text actions and appear
only when an actual origin exists. Engineering return actions require existing edit authorization;
viewers remain read-only. No saved source, dashboard, KPI or native grant changes are involved.

### Asset image — 2026-11-02

Place Asset image in Asset details after Equipment details. Show a compact proportional preview
with Upload/Replace and Remove; keep Save image and Discard visible only for a changed draft.
Reuse the shared bounded raster processor used by floor graphics. Show concise format/size help
and inline errors, retain the previous draft on invalid uploads, and protect navigation through
the existing editor leave guard. Save independently from identification and preserve other drafts.
No extra property tab, card decoration or overview layout change is needed.

### Floor marker images — 2026-11-03

Selected machine marker properties offer Show asset image, referencing the image in Asset details.
Keep proportional imagery above a state-colored name/state footer; do not cover operational text.
Enable with a readable draft size, retaining existing drag/resize, undo/redo and Save layout. Missing
images fall back to the normal marker. No duplicate upload or image bytes in the floor attribute.

### Machine Replay — 2026-11-06

Trends offers Replay beside Follow live. Open a compact transport/readout panel above the existing
chart: selected local timestamp, restart, previous event, Play/Pause, next event, scrubber and speed.
Show recorded state and up to three configured measurements with their actual source sample times.
Gaps stay No data; failed reads stay Unavailable. Previous/next means a recorded state transition
or alarm creation, not inferred cause. Seek from the chart while Replay is open. Zoom scopes replay
to the visible interval and pauses it; Follow live closes it. Closing restores the Replay trigger's
focus. Playback never starts automatically, and hidden/suspended views pause safely.
