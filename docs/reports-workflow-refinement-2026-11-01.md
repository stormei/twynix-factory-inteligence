# Reports workflow refinement

## Scope

Presentation and selection workflow only. Retain ThingsBoard calculations, existing 7/31-day
historical reads, comparison bounds/concurrency, report validity gates, native permissions,
viewer assignments, exports and saved data. No native writes or report generation were submitted.

## Changes

- One labelled selection row: Report type, Asset(s), completed period/day.
- Reuse the same report-type template and shared control styles in comparison.
- Replace the hidden title menu with an explicit report-type selector.
- Single-asset and comparison selection share a Material modal and PickerSearch.
- Search is scoped to the existing authorized, location/identifier-filtered directory; callers
  revalidate chosen IDs before loading. Comparison retains its twenty-asset limit.
- Cancel retains the original selection; Apply changes the comparison's shareable URL.
- Comparison sort and presentation controls sit beside results rather than among scope fields.
- Retain timezone/coverage, outside-location and unavailable-asset messages.
- Shift Refresh invokes the existing shift loader; remove its duplicate content-level button.

## Validation

Production build and 349 tests passed. Browser checks covered:

- Administrator selecting M11, changing 7 to 31 days and switching Availability/Shifts/Downtime/
  Compare while retaining the asset and period in the existing URLs.
- Current asset marking, initial search focus, no-match state, Escape-to-clear and Enter selection.
- Cancelling a cleared comparison draft retains all three assets and restores trigger focus.
- Applying a two-asset choice changes URL and results to those two assets only.
- Native M10 Operator account sees only assigned M10 in the shared picker and comparison.
- Daily and comparison selectors wrap at 390px; temporary viewport override reset afterwards.

No calculation outputs were recomputed in the frontend. No annotation, provisioning, retention,
configuration, assignment or permission writes were exercised. Existing model/contract tests cover
report validity and authorized comparison selection; these tests do not prove all server deployment
or delivery behavior.
