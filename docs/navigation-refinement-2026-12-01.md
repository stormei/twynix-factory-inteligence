# Navigation study — workflow refinement

This pass refines the connected proposal at http://127.0.0.1:4307/. It does not change the Angular
application, production architecture, permissions, ThingsBoard data or saved dashboards. The
baseline is documented in `navigation-model-2026-12-01.md`. The prototype remains a candidate for
user evaluation rather than a claim of commercial parity or perfect usability.

## Review and corrections

| Finding | Implemented refinement | Evidence |
| --- | --- | --- |
| Monitor had two command rows | Heading, search, optional Location and View now share one row; Tiles/List/Display live in View | Desktop and phone visual checks |
| Active Location changed meaning from selecting to clearing | Location always opens the same picker; a separate active-filter chip clears it | Filter and recovery interaction |
| Switching a dashboard unexpectedly left the asset workspace | The current dashboard title opens its selector; selection stays within that asset, keeping a distinct fixed source scope | M10 → Workshop overview retains M10 identity and three fixed sources |
| Report origin disappeared on local tab changes | Return context survives Dashboard/Timeline/Trends/Alarms/Notes changes | M11/31 days/downtime → Trends → Alarms → Back restores exact report |
| New dashboard was inserted before Save | Creation stages a transactional draft; Cancel/Discard adds nothing; explicit Save adds one preview record | Browser cancellation and save journeys; regression tests |
| Sample widget labels controlled semantics | Widgets now have independent kind, source asset, registered measurement and display title | Title/source changes and validation tests |
| Generic readings appeared regardless of configured source | Readers and editor use the same bound widget renderer; measurement-only sources have no fabricated state/KPI | Room preview shows 22.4°C and 46%; tests |
| Widget properties used a separate modal and unreviewable edits | Nonmodal overlay inspector retains canvas width; title/source/order remain draft changes; removal has named confirmation | Width 1201px before/after; reorder/removal Cancel/full Discard |
| Browser Back could lose work or produce confusing history | A dedicated history coordinator guards Back/Forward as well as links; original draft and origin survive Stay | Back/Stay retains typed M10 name; Back/Discard then Forward restores saved original |
| Search controls lost their context | Per-workspace queries persist; dashboard search also matches source asset names; no-match and clear-first Escape supported | Render regressions and browser keyboard checks |
| Repeated titles/state/source metadata added noise | Standalone dashboard has one title; asset state isn't repeated above a state widget; identical title/source names appear once | Reader checks and rendering tests |
| Timeline/Trends/Replay examples were largely inert | Local Apache ECharts example uses correct signal units, event focus, zoom/reset and a synthetic replay cursor with Play/Pause/seek | Browser signal switch, replay controls and chart inspection |
| CSV did not necessarily reflect visible rows | One frozen sample-report model drives rendering and CSV, including both stops and explicit period/timezone | Download inspected; CSV/render-scope tests |
| Measurement-only report scope could appear to select another asset | Explicit unsupported report scope stays empty with a required asset choice | Regression verifies no result rows/substitution |
| Fullscreen preview depended solely on Escape | Visible Exit display supports touch; Escape remains available; focus returns to View | Browser verification |
| Large prototype files impeded review | Models, drafts, history, dialogs, chart lifecycle, reports, views and actions have separate ownership; styles split into ordered files | No new dependency or production file changes |

## Interaction boundaries

- The prototype role switch is study tooling only. Native role and source-telemetry checks are not
  implemented or established by these fixtures. Current production permissions remain authoritative.
- Viewing a different dashboard does not modify the asset's opening-dashboard preference. Only an
  explicit independent save in asset configuration changes that preview preference.
- Dashboard sources remain fixed. Widget source choices are restricted to registered measurements
  and configured state/availability on that dashboard's permitted source assets.
- State, calendar and app-settings screens remain abbreviated saved-configuration previews. Their
  actual production editors are retained and must be integrated, not replaced with these samples.
- Replay, event times, percentages and samples are synthetic. They prove interaction placement, not
  machine calculations, historians or realtime behavior. Production continues to use existing
  ThingsBoard services/calculations and Apache ECharts Trends/Replay.
- CSV is an explicitly marked sample download. Print / Save PDF uses the browser print path with
  selected scope in print content; PDF output has not been separately accepted in this study.

## Verification

All **26** model, transaction, rendered-view and report-export regression tests pass. The catalogue
rendering error discovered during live review has a regression that failed before correction.
JavaScript syntax and formatting pass; no Angular build was needed because no Angular source,
budgets, configuration or live integrations changed.

Browser acceptance included:

- Monitor search/no-match/clear-first Escape and display exit/focus return.
- Searchable asset picker: no-match → first Escape clears → second Escape closes → trigger focus.
- Asset/dashboard selection without origin loss or fixed-scope rebinding.
- Browser Back/Stay/Discard/Forward and editor Done returning to the exact origin.
- Report scope selection, cross-tab return, signal changes, replay seek/play/pause/close.
- New room dashboard creation Cancel leaves four original rows; explicit Save creates exactly one
  row. Reset clears preview additions without modifying role definitions.
- Widget title/source change, keyboard reorder, removal confirmation cancellation and whole-draft
  cancellation; canvas stays the same width while the inspector is open.
- Measurement Discard restores the original name.
- Viewer has two assigned assets/two dashboards and no Edit/Configure; management is read-only;
  engineer has no App settings or hierarchy action; administrator has both.
- Actual sample CSV downloaded and inspected: both displayed stops, correct chosen asset, selected
  completed-day period and timezone. Sample fields remain explicitly labelled.
- Light/dark, desktop and 390px Monitor/asset/configuration/report reflow. Page width stays within
  the viewport; wide report tables scroll only inside their results region.
- No new browser console errors in final checks after correcting the catalogue regression.

Native pointer dragging, full assistive-technology auditing, browser PDF acceptance and deployed
permission/data integration remain separate checks. Automated and self-led testing do not replace
an unfamiliar viewer/engineer completing the tasks unaided.

Final evidence: `output/coherent-navigation-refined-2026-12-01/`.

## Recommended integration gate

Keep this model stable while evaluating it. Observe a new viewer finding M11 and opening its alarm,
an engineer changing/discarding a measurement, and a manager investigating a report stop and returning.
Record wrong turns, hesitation and completion without explanation. Address observed problems, then
integrate the navigation adapters incrementally behind existing route/permission regression tests.
Avoid another wholesale aesthetic rewrite or adding a workflow engine to solve navigation confusion.
