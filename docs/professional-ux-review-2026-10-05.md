# Professional monitoring UX review — 2026-10-05

## Direction

Keep the approved TwynIX Studio visual foundation and existing colored Overview tiles. Apply machine-first monitoring and investigation patterns from [Tulip machine monitoring](https://support.tulip.co/docs/machine-monitoring) and [MachineMetrics machine views](https://docs.machinemetrics.com/docs/product-guides/machines-machine-view-guide/): one clear asset context, distinguish monitoring from configuration, and make scope and data quality explicit. These are workflow references, not a pixel-copy specification or a claim of commercial feature parity.

## Review and implementation passes

| Pass | Finding | Implemented change | Verification |
| --- | --- | --- | --- |
| Asset navigation | Comparing assets required returning to the directory. | On-demand authorized asset switcher preserves the monitoring view. Search, current selection, retry, pagination and keyboard selection. | Live M10/M12 switching; single-result Enter; no new telemetry cache/subscription. |
| Unsaved navigation | Switcher and route guard could each prompt. | Route guard owns the unsaved-change decision. | Local note draft stayed on Stay; Leave opened M10 once with an empty composer. No note written. |
| Automatic layout | Two top widgets left a third of the row empty. | One/two/three top readings divide the generated row evenly. | Contract tests; live M10 automatic dashboard. Saved custom geometry untouched. |
| Dashboard selection | Native select initially showed automatic while a saved custom dashboard rendered. | Standalone Angular form binding synchronizes dynamic options. Also applied to widget source selectors. | M12 selector shows Cameras alongside that saved dashboard. |
| Widget discovery | Flat twelve-widget list was hard to scan. | Monitoring, Readings & gauges, Trends, Cameras groups retain the existing filtered inventory. | Live saved dashboard library review. |
| Measurement inheritance | Selecting a measurement concealed the defaults widgets inherit. | Read-only unit, range and precision in properties; source IDs under Signal details. Shorter measurement labels. | Live spindleSpeed gauge: rev/min, 0–10000, 0 decimals; selection correct. |
| Preview clarity | Availability editor preview was nearly empty. | Clearly marked editor-only 80%/six-hour fixture and sample state strip. | Compiled and browser preview checked. No sample telemetry published. |
| Canvas semantics | Builder nested a main landmark inside the app's main content. | Named Dashboard canvas section. Keyboard movement shortcut exposed. | Browser region/control accessibility. |
| Dialog semantics | Replacing Material defaults dropped the dialog role. | Extend MatDialogConfig defaults before applying Studio panel classes. | Asset switcher has role dialog, heading, search focus and explicit Close/Cancel. |
| Report hierarchy | Report types followed scope controls; export actions crowded the header. | Report-type navigation first, then asset/period. One Export menu for PDF/CSV/template. | Live report navigation and PDF preview. |
| Scope truthfulness | An inaccessible requested asset silently fell back to another asset. | Explicit unavailable scope remains unselected, with direct selection recovery. Organization exclusions also require reselection. | Model tests; unavailable UUID browser check; selecting M12 restores its scope. |
| PDF context | Daily preview was titled Asset comparison PDF. | Caller supplies the frozen asset/report title; comparison supplies its date. | Production compilation and final preview review. |
| Directory order | Alphabetic ordering could place numbered equipment incorrectly and was not controllable. | Natural numeric name order with an accessible direction toggle. | Live M10/M11/M12 then M12/M11/M10 ordering. |
| Alarm emptiness | A valid empty active query used a generic message. | Status-specific empty text; keyboard-accessible result region. | Source review/build; live empty-state inspection. Acknowledgement grants unchanged. |
| Routine configuration | Full setup checklist pushed identification below the fold. | Compact required-check status and next action; details expand on demand. Optional measurements identified explicitly. | Final live configuration review. |
| QUDT choices | RotationalFrequency and RotationalVelocity shared the same source label. | Disambiguate equal labels by semantic local ID; preserve exact IDs. | Catalogue inspection, model regression test, final unit UI review. |
| Removed dashboard links | A removed dashboard opened a fallback silently. | Explicit status identifies the fallback dashboard while retaining the same asset and existing resolver. | Source/build and final stale-link browser review. |
| Global asset access | Report/configuration users had to return to the directory. | Header Find asset and Ctrl/Cmd+K reuse the authorized picker; mobile menu includes the same action. Existing route guards retain draft protection. | Final live keyboard/route/mobile review. |
| Report completeness | Two results in a seven-day scope were easy to read as a complete report. | Concise unique local-day count, such as 2/7 days reported; missing reports never become zeros. | Source/build and final browser count review. |
| Responsive/theme review | Narrow screens and overlays needed validation after hierarchy changes. | Shared theme tokens and existing responsive navigation retained. | 390px dark reports had document width 390px; original theme/viewport restored. |

## Acceptance boundary

Changes focus on navigation, clarity, accessibility and reuse. Availability percentages remain ThingsBoard results. Source timestamps/freshness remain presentation information. Native permissions, Gridster layouts, asset configuration and report data remain authoritative.

Browser checks use existing assets and dashboards without saving measurements, notes, layouts, calendars or backend settings. A transient local note draft was discarded through its existing guard. Temporary presentation theme changes are restored. The user-owned development server is left running.

This review cannot certify parity with a commercial manufacturing platform. Operator/engineer acceptance, larger authorized fleets, write/rollback paths under every role, journal-backed downtime workflows and deployment-scale reliability require separate acceptance evidence. This pass does not alter or redeploy the proxy and does not grant new permissions.

Production build passed; 208 contract/model tests passed. Existing bundle/style-budget and PDF CommonJS warnings remain. Final browser verification confirmed the QUDT options distinguish Rotational Frequency/Rotational Velocity and global Find asset opens the selected asset’s default dashboard. Screenshot: `output/professional-ux-2026-10-05.png`.

The last additions—global keyboard shortcut, removed-dashboard notice, compact commissioning strip, report completeness count and revised PDF title—compile, but their full browser paths were not all rechecked before the 60-minute deadline. Header search was checked live; its Ctrl/Cmd+K shortcut was not exercised. Earlier unsaved-note, grouped palette, inherited gauge properties, dynamic dashboard selector, unavailable report scope, sorting and mobile/dark checks were verified as described above. No live write acceptance is claimed.

## Continued monitoring workflow round (22:41 Oslo)

The next bounded improvement round retains the Studio visual system. Competitor workflow references include MachineMetrics' [machine view guide](https://docs.machinemetrics.com/docs/product-guides/machines-machine-view-guide/), Tulip's [machine data analysis](https://support.tulip.co/docs/machine-data-analysis), and Vorne's [dashboard guide](https://www.vorne.com/products/webinar/dashboard-guide.pdf). The useful patterns are synchronized investigation, clear report scope, visual comparisons with an exact table, readable alarm context and quick asset navigation. No competitor branding or proprietary visual assets are copied.

Implemented:

- Completed-day comparison: valid-only availability bars and scheduled-time duration breakdown. Explicit incomplete/no-report/not-scheduled results, chart/table toggle, bulk draft asset selection, sticky asset column, one Export menu. Preserve metric/presentation when returning from daily-report drill-through.
- Native alarm triage: server-side search/sort, readable details/technical disclosure, scoped investigation/return, retained URL controls, cancellation and honest unavailable scope. Acknowledgement privileges unchanged.
- Optional native recorded-alarm lane on the synchronized timeline: bounded 200 results, creation timestamps, status-as-read, independent failure/cancellation. Selection/range/lane presentation preferences are session scoped. Hide the empty measurement selector.
- Pinned/recent authorized asset switcher and quiet heading pin action. IDs only in account/connection-scoped browser storage; no access grant, asset metadata or telemetry cache.
- Shared PDF preview: local 75–200% relative-to-fit zoom, Fit width, scrollable page inspection and responsive resize, retaining PDF/download behavior and cleanup.
- State-interval investigation: collapsed observed-history list with canonical-state filters, recent/longest ordering and bounded results. Inspect aligns state, saved shift and configured measurements. Sample-limited broad history triggers a smaller native detail read; Full range restores exact bounds and keyboard focus. Recorded duration is explicitly distinct from scheduled downtime.
- Authorized asset search: native Entity Data Query text search, debounced typing, cancellation, bounded text and paginated results. Keeps the MACHINE filter and native authorization; does not create a directory telemetry subscription.
- CSV exports reuse the existing delayed file-URL cleanup path instead of revoking immediately during the download click. PDF page rendering clears a prior page-render error before retrying a changed page/zoom.

Live acceptance so far:

- M11 finalized 2026-10-04 report displayed 52.0%; M10 not scheduled and M12 no report remained distinct. 2026-10-03 showed M11's incomplete coverage as no-data duration rather than an availability percentage.
- Both exact-table and chart-bar drill-through opened the correct M11/day report. Return retained selected assets/day, table presentation and scheduled-time chart metric.
- Comparison PDF rendered the three reviewed rows with native evidence and unavailable statuses. Zoom 125% and Fit width worked, with no browser error/warning logs. Narrow dark preview retained close/download and scroll controls.
- Native alarm search/sort queries returned zero results without a service error. Leave/Back restored scope. Invalid requested asset showed selection recovery and no misleading empty table; selecting accessible M11 recovered.
- M10 synchronized state/schedule timeline and optional zero-result alarm lane rendered. Pin/unpin and pinned ordering in the switcher verified; temporary pin removed after testing.
- Dark comparison at requested 390px viewport: actual document client width/scroll width both 375px (scrollbar allowance), no horizontal document overflow. Theme and viewport override restored.
- Embedded M10 alarm controls retained All, Highest severity and temperature after switching to Timeline and returning; native query returned the honest zero-match state.
- Native asset search returned M11 by name, all three assets by Maskinsenter label, and a zero-match result for an unmatched term. Enter opened the unique M10 result; its default dashboard loaded. A fleet beyond 100 assets is not available for live pagination acceptance.
- M11's older STOPPED interval (22:15:45, 18 seconds) opened a bounded detail query with spindle-speed observations beyond the initial 1,000-sample page. Full range restored the original one-hour bounds, STOPPED dropdown value and Reset zoom keyboard focus. Screenshot: `output/monitoring-investigation-2026-10-05.png`.
- Cmd+K opened the global authorized asset finder on Reports. Wide-screen comparison caps the name column instead of reserving 28% of every desktop width, and recomputes the layout after resize. Screenshot: `output/asset-comparison-2026-10-05.png`.
- At the requested 390px mobile viewport, both the full timeline and focused interval had document client/scroll widths of 375px, without horizontal page overflow. The focused interval retained Full range, aligned shift/state/measurement lanes, and concise selected-state context. Screenshot: `output/monitoring-investigation-mobile-2026-10-05.png`.
- Dark timeline review exposed low contrast in the shift label and numeric line. Use the existing validated primary-strong fill with inverse text for planned bands, and the shared measurement accent for numeric lines. Canonical state colors remain unchanged.
- Investigation windows shorter than two minutes show seconds in the range caption, avoiding identical start/end minute labels.

No test alarms or production configuration were written. With no native alarms in these assets, populated detail-dialog and marker-click live acceptance remains outstanding; contract/model tests cover mapping/query/range/detail handling. The existing downtime-journal capacity issue remains separate, unresolved deployment work. This round does not claim commercial parity or change/redeploy the proxy.

Validation: 225 contract/model tests passed, including native search preserving the type filter, paging, whitespace normalization and search bound. Development and production compilation passed. Existing initial/style bundle budgets, PDF/qrcode CommonJS and four dashboard optional-chain warnings remain. The comparison chart now delays initialization until an eligible visible plot exists; live empty-percentage → duration-chart switching produced no new chart warning. The earlier 21:00:40 zero-size warning was recorded before that correction.

Comparison CSV activation was exercised, but the in-app browser's download event did not provide a saved-file result. CSV content is covered by the existing model tests; do not interpret the click or delayed cleanup as proven file delivery. PDF rendered-preview acceptance is established; final download delivery and populated native-alarm actions still require a suitable live acceptance environment.

## Storage, report recovery and role acceptance — 2026-10-06

This continuation preserves Studio styling and prioritizes reliable workflows over another visual redesign.

- Added an administrator-only, collapsed Review storage disclosure showing the compact loaded journal's UTF-8 size, stored days, largest day and immutable annotation revisions. The documented 180 kB / 62 days / 2,000 intervals per day values are POC references; the proxy remains authoritative. Near-limit status is presentation only.
- Added Download saved review, exporting the complete loaded journal with asset ID, export timestamp and native revision. No entries are removed and no capacity is increased. Export is evidence, not an archival or restoration feature.
- Corrected the storage-conflict message to distinguish a rejected proposed update from a full existing journal. Saved PROCESSING days are labelled Partial detail / Saved generation progress, rather than implying an actively running task.
- Report Asset/Period selectors remain usable after the authorized directory loads, while superseded historian requests use existing cancellation. Export and refresh remain disabled during a report read.
- Daily report charts initialize only for an eligible visible plot after lazy loading, release their initialization flag on completion and use the shared readable measurement accent.
- Numeric trend axes expand the measurement's configured range to include finite observed readings. Gauge scales, source values, timestamps and operating-band metadata remain unchanged. Missing/nonfinite points never become zero.
- Dark-mode inspection found low contrast in the brand-colored numeric gauge and selected asset tabs. Numeric widgets, percentage comparison bars and categorized loss bars now use the existing light/dark measurement accent. Selected tab/pin/comparison controls and alarm-name links use the existing theme-aware link color. Layout, semantic state colors, brand action fills and border styles are retained.

Live read-only acceptance:

- Engineer login offers all three authorized assets, New asset and asset action controls; App settings stays hidden. Management sees all three assets without creation/edit action controls or App settings. Both operator logins see only their respective M10/M11 asset, with editing controls hidden.
- M10's direct request for M11's report shows Requested asset unavailable and offers only M10 for recovery. No unauthorized report or silent substitute is displayed.
- M11 operator downtime review is explicitly read-only; administrator storage/export and generation controls are absent. Admin can inspect the same native journal and its new diagnostics.
- M11's native saved journal revision 23 is only 0.6 kB: one processing day, zero frozen intervals and zero annotation revisions. This suggests the earlier capacity rejection concerns a proposed generated result rather than accumulated saved annotations; the precise server-side cause is not established by these read checks. Do not report downtime generation capacity as resolved.
- Saved-review JSON arrived in Downloads and passed the existing journal parser, retaining revision 23 and its processing-day data. Preservation of nonempty immutable annotation histories is covered by regression fixtures.
- Rapid M12 → M11 and 31 → 7 day selection during report loading settled on the requested M11/7-day scope, with correct native rows, a visible trend and no browser error/warning logs.
- Daily M11 CSV arrived in Downloads with one header and three report rows / twelve columns. Daily M11 PDF preview rendered and its downloaded file is a valid one-page PDF. These checks establish file delivery, superseding the earlier download-event uncertainty for this daily-report path; comparison file delivery was not rechecked in this round.
- Desktop diagnostics screenshot: `output/downtime-storage-2026-10-06.png`. A requested mobile viewport did not apply to this background tab, so no new mobile acceptance is claimed; the override was reset. Previous round's mobile evidence remains separate.
- Live dark dashboard and comparison checks confirmed brighter gauge/bar rendering and readable asset navigation, without browser warnings. Screenshot: `output/asset-dashboard-dark-2026-10-06.png`. A remaining shared Reports tab override was then corrected and compiled. Final sign-in attempts timed out at the proxy, preventing visual acceptance of that last tab correction and restoration of the original light-mode preference. The browser-local preference remains dark; this is not a tenant branding or backend change.

230 contract/model tests pass, including full-journal snapshot isolation, UTF-8 sizing, all near-limit dimensions and unclipped numeric trend bounds. Final production build passed; existing bundle/style budgets, PDF/qrcode CommonJS and dashboard optional-chain warnings remain. No proxy code, native role permissions, calendars, dashboard layouts, annotations, notes or industrial telemetry were written. Actual engineer creation/save lifecycle, populated alarm actions, deployment-scale recovery and downtime retention/capacity remain open acceptance gates. Numeric trend bounds have regression and compilation evidence; a saved live trend with an out-of-range source was not available for visual acceptance in this round.
