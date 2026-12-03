# Workspace redesign — 2026-10-30

## Findings and decisions

The previous shell put location in a detached row, then repeated broad navigation in page headers.
Dark mode used green-tinted neutrals, creating weak separation from industrial running state.
Fleet search was hidden in an ellipsis menu, while large tiles spent too much height on a small
amount of information. Search controls had diverged between pickers and inventory screens.

Retain the approved three-task structure and native routes. Put location in the global branded
header, preserve its on-demand tree and optional pin, and use a quieter consistent workspace below.
Make search and one filter disclosure visible in the fleet. Retain one menu for occasional actions.
Keep direct configuration access on the asset and independent section saves in engineering.

Central tokens now provide cool neutrals, matching light/slate-dark surfaces, clearer typography,
consistent corners/control dimensions and restrained elevation. The configured brand palette still
controls header and actions; state semantics stay separate. Fleet/directory search reuses PickerSearch.
Cards retain explicit state/icons, a single authoritative gated availability result, neutral missing
readings and source freshness. No metadata/telemetry reads or subscriptions were added.

Analysis controls, table framing, asset widget surfaces, configuration tree/form separation and
sign-in use these same foundations. Existing Gridster geometry and default dashboards are untouched.

References for interaction patterns:
- MachineMetrics: https://docs.machinemetrics.com/docs/product-guides/dashboards/
- Tulip: https://support.tulip.co/docs/machine-monitoring

## Verification

- Production build passes; existing style-budget warnings and PDF/QR CommonJS warnings remain.
- Existing 303 contract/model tests pass.
- Live administrator review covered Monitor, Assets, automatic asset dashboard, asset configuration,
  Calendar and Analysis using existing real data. No asset, calendar, relation, role, KPI or dashboard
  configuration was written for this review.
- Both themes rendered on Shop floor. Search M10 filtered correctly; Escape cleared it. Location
  popup and pin/unpin were exercised; the content uses the remaining width when pinned.
- Narrow-screen Shop floor review found wrapping in the heading; corrected it. Header role label
  wrapping and a later stylesheet's missing active-tab presentation were also corrected.
- Final verification scope and any outstanding checks are recorded below.

## Limits

This is a coherent presentation redesign, not a claim of commercial feature parity, WCAG conformance,
or new server-integration acceptance. Restricted accounts, very large fleets, every saved custom
widget geometry and all responsive editor combinations require broader acceptance. Native auth,
permissions, source isolation, realtime, calendar semantics and server calculation gates are unchanged.

### Final live acceptance in this pass

After the final build, signed in again using the browser's existing filled account (no credential
storage/code changes). Confirmed the selected Overview tab has its accent background/underline and
the expanded location trigger retains readable header contrast. Rechecked 390px mobile Shop floor:
heading/actions fit, navigation menu exposes all destinations, and document scrollWidth equals
clientWidth (375px with browser scrollbar). Reset the viewport afterward. Returned the account's
original dark preference, unpinned the location tree, cleared the test search and left Shop floor
open. Preserved the original Large tile density. Saved local screenshots in
output/ux-redesign-2026-10-30/ for light, dark and location-popup presentation.

Native create/edit/delete transactions were not exercised during this appearance review. Calendar
setup checks remain visible, and Calendar still uses its saved schedule; no runtime behavior changed.

## Structural workflow follow-up

Implemented the subsequent approved review recommendations across Analysis and automatic asset
monitoring. Analysis now uses a report-title selector and one scope/action header. Downtime Summary
and Events & reasons reuse the existing routes with retained asset/seven-day context. The results
show timezone once for a single-zone set and expose coverage columns for missing/incomplete evidence;
all days retain exact coverage/no-data values in Details and export data remains unchanged. Current
state and source timestamp move into the automatic asset heading; the generated state-only canvas
row is omitted without changing custom saved layouts or the underlying model.

Production build passes. 304 tests pass, including generated-layout nonoverlap/no-mutation and
state-in-header coverage. Live administrator checks: automatic asset header updates on the existing
stream; timeline renders immediately below availability with no empty state row; report actions open
the selected asset; day details expose exact coverage/no-data; Availability → Downtime → Summary →
Availability retains M10/seven-day scope. No downtime generation or annotation was performed.
At 390px the report header reflows and only the results table scrolls horizontally: document
scrollWidth/clientWidth are both 375px. Viewport restored afterward. Screenshots: analysis-workflow.jpg
and asset-workflow.jpg in output/ux-redesign-2026-10-30/.

Live data in this selected range has complete coverage; incomplete/mixed-zone data presentation is
implemented but was not fabricated on the live server for visual acceptance. Restricted-account and
all saved custom-widget acceptance remain broader follow-up checks. No commercial parity or formal
accessibility conformance is claimed.

## Repeated workflow audit and corrections

Reviewed navigation, sign-in, new-asset recovery, identification, tree creation, measurement source
selection, automatic mobile monitoring and report detail interaction. Corrected ten concrete issues:
browser-filled login synchronization; report focus/semantics/current selection; clipped mobile
availability; crowded mobile asset heading; tree Add navigation; false source checkmarks and initial
focus; oversized identification; monitoring/engineering active navigation; duplicate required-name
toast and new-form spacing; outdated downtime empty-state instructions.

Live acceptance: one-click browser-filled sign-in succeeds. Empty sign-in focuses username and
shows validation. Empty Create asset focuses name with one inline message and no duplicate toast;
Cancel returns to the unchanged four-asset directory. Add measurement selects Measurements in URL,
breadcrumb and tree; Cancel retains that context. Search is initially focused, source checkmarks
appear only after selection, and M10 telemetry keys load; cancelled without adding a measurement.
At 390px automatic availability exposes all durations/footer without an inner scrollbar and heading
actions fit. Closing M10 daily details returns focus to its originating day button. Availability
menu item has aria-current=page; other report types do not. Desktop viewport restored.

Production build passes with existing budget/CommonJS warnings. All 305 tests pass, including
monitoring versus engineering navigation. Screenshots: analysis-final-audit.jpg and
mobile-asset-audit.jpg in output/ux-redesign-2026-10-30/. No operational configuration was saved,
asset created or deleted, downtime generated, permissions changed or credentials persisted.
This is a verified improvement pass, not proof of a 100% optimal UX, formal accessibility compliance
or commercial parity. Broader role, fleet-scale and all saved-layout acceptance remain outstanding.
