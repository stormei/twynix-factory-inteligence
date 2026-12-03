# Commercial workflow refinement — 2026-10-05

Time-boxed response to the request to improve commercial competitiveness, with a 60-minute maximum. Preserve the accepted Overview tiles, asset-first configuration, ThingsBoard state/calculation ownership and native permissions.

## Selection rationale

[Tulip machine data analysis](https://support.tulip.co/docs/machine-data-analysis) emphasizes ready-to-use machine analytics. [MachineMetrics dashboards](https://docs.machinemetrics.com/docs/product-guides/dashboards-guide/) and [production analytics](https://docs.machinemetrics.com/docs/product-guides/production-analytics-guide/) support fleet visibility and loss investigation. Apply these workflow patterns to our own asset model rather than reproducing their branding or expanding into full OEE.

## Implemented

1. **Completed-day asset comparison:** selected authorized assets, local date, availability/coverage/durations, sortable evidence table, CSV, branded PDF preview/export, and direct report inspection. Every missing/invalid/failed asset remains visible; no fleet percentage average. Maximum 20 assets/four concurrent requests, cancellable reads, bounded three-day historian envelope and 20-second timeout.
2. **Downtime Pareto:** ECharts duration bars and cumulative share, including unassigned losses, with reason drill-through and accessible existing reason links. No frontend event generation or KPI integration.
3. **Dashboard undo/redo:** 50-entry in-memory history covering name, widget properties, add/remove, move/resize; coalesced typing and keyboard shortcuts that preserve native input undo. Save resets history; no draft persistence.
4. **Widget/dashboard duplication:** same-asset bindings and appearance preserved, fresh IDs, custom widget geometry retained with free-space placement, duplicate names prevented, explicit dashboard removal confirmation. All copies are drafts until saved.
5. **Asset monitoring Display:** same mounted dashboard expands to the viewport with focus trapping, safe exit and hidden engineering controls. Saved geometry and telemetry subscriptions remain intact.
6. **Report loading/drill-through polish:** report data no longer waits for setup inspection, requests cancel on context changes/destruction, failure is distinct from an empty report, selected details focus/scroll into view and have shareable date context. Back to comparison restores selection/date/sort.
7. **Realtime reading ordering:** ignore older/replayed samples, retain original source timestamps, and update every measurement definition sharing the same source/key.

## Verification

- Production build and 190 contract tests pass. Existing size and PDF CommonJS warnings remain; no new template warnings.
- Tests cover true zero, invalid/missing/failed/incomplete reports, extreme-zone/DST query bounds, provenance/formula-safe CSV, Pareto grouping, nested draft restoration/branching/bounds, same-asset copy bindings/geometry and timestamp ordering.
- Live administrator checks: comparison distinguishes M10 Not scheduled, M11 52.0% complete/100% coverage and M12 No report; selected scope/sort survives report drill-through and return; exported CSV was inspected in Downloads with raw authoritative seconds, IDs and report/calendar revisions. Details scroll/focus and retain `reportDay` in the URL.
- Live management checks: all three authorized comparison rows load, App settings/PDF template/configuration actions are hidden, and the editor return route is denied. Light/dark comparison layouts were visually inspected; original light preference restored.
- Asset Display was visually verified with live state/availability/measurement data and timeline. Exit/Escape restores normal navigation. Escape and keyboard focus restoration were finally verified on the assigned-asset Operator account.
- Dashboard Add/duplicate/remove-confirmation/Discard was verified with unsaved drafts. Both drafts were discarded; the saved automatic/default dashboard remains unchanged. Undo/redo and copying populated widget geometry/bindings have model tests and a successful production build; no custom dashboard was saved merely to exercise the editor.
- The live proxy returns the explicit missing-extension notice for downtime review. No journal exists for the inspected assets, so Pareto rendering/reason drill-through with real classified data remains a deployment acceptance gate. No synthetic events were injected into the live UI.

- Operator live checks: only its assigned M10 asset is offered by Overview, Assets and comparison; no engineering/App settings actions are shown. Native management/admin and operator scopes are preserved.
- Responsive comparison checked at 390px: page-level horizontal overflow was found and fixed; only the results table scrolls. Search autofocus, Escape return focus and a keyboard-scrollable results region were verified. Viewport override was restored.
- PDF comparison uses the existing pdfmake engine, configured accent/logo/footer/orientation/evidence, frozen selected rows and honest missing statuses. Live PDF preview was rendered and visually inspected with the three native results. A direct Download link is provided; the in-app browser did not expose a download event or a file for PDF, so saving the file in a normal browser remains an explicit acceptance check. CSV download was confirmed.
- Twenty-row PDF QA files were generated as clearly marked sample data and all portrait/landscape pages rendered through Poppler and visually inspected, including repeated table headers, long names, evidence and page footers. No sample data was stored in ThingsBoard.
- Out-of-scale gauges now retain their true numeric label and expose a quiet Above/Below display-scale note, without inferring an alarm or state. Zero is no longer treated as an absent gauge reading.

## Remaining commercial acceptance gates

These features are not a claim of complete commercial parity. The deployed audited TwynIX downtime/notes extension, real reason-write/reopen/conflict tests, native alarm authorization, Generator restart/overnight/missing-coverage acceptance, multi-user commissioning and large-fleet/reconnect/mobile accessibility testing remain release gates. Keep performance/quality OEE, control commands and speculative AI outside the present monitoring product.

### Proxy deployment follow-up — 2026-10-05

The user deployed the published proxy. Live downtime and notes endpoints are now reachable; the former missing-extension gate is resolved. Administrator generation of M10's two no-planned-downtime days completed correctly. M11 reached the existing 180,000-byte journal storage guard while preparing actual historical detail, so real classified loss/Pareto acceptance remains blocked by capacity/retention design. Notes presents administrator creation and operator read-only views. No invented notes/reasons, telemetry edits or journal deletions were performed. See `monitoring-workflows.md` for acceptance boundaries.
