# Coherent navigation study

Run from the repository root:

```sh
node mockups/coherent-navigation/serve.mjs
```

Open http://127.0.0.1:4307/. No sign-in or live connection is required.

The main model is in `docs/navigation-model-2026-12-01.md`; this refinement and acceptance limits are
in `docs/navigation-refinement-2026-12-01.md`. This is an isolated candidate, not the Angular app.
It never reads/writes ThingsBoard, TwynIX, credentials, native assignments or saved dashboards.

## Connected journeys

1. Monitor → M10 → choose Workshop overview from the dashboard title. The asset context stays M10;
   the dashboard keeps its three fixed sources. The asset's saved opening choice is unchanged.
2. M10 → Trends → switch M11 through the asset name. Trends stays selected. Registered signal
   selection and synthetic replay use the existing local Apache ECharts package.
3. Reports → Downtime / M11 / Last 31 completed days → Investigate → Alarms → Back to report.
   Asset, period and report type return exactly. Export downloads the same explicitly marked sample
   rows; Print / Save PDF uses browser printing.
4. Configure asset → change name/measurement → Cancel → Keep editing → Cancel/Discard. Browser
   Back/Forward uses the same protection. Done returns to the exact opening page.
5. Dashboards → Edit → widget cog. Change title/source, reorder using arrows, then close properties.
   Canvas width does not change. Remove requires confirmation. Cancel/Discard preserves the original.
6. New dashboard → name and source assets → Continue. It is a draft until Save dashboard.
   Cancel/Discard leaves the catalogue unchanged. Room-only sources offer no state/availability.
7. Monitor → Location → Utilities filters Monitor only. Dashboards remains the full permitted
   catalogue. Searches persist independently; Escape clears an active picker query before closing.
8. Preview as Viewer: only M10/M11 and their dashboards; no editing. Management is read-only.
   Engineer has asset/dashboard editing but no App settings/Sites & areas. Administrator has both.

Study roles, fixture values and the bottom preview controls are not production authorization.
Names, descriptions, launch choices and widget changes persist in memory only. Reload/Reset clears
records. State/calendar and app-settings sections illustrate navigation and retain abbreviated
saved-configuration previews. Production must reuse the existing complete Angular editors.
Synthetic chart/replay data is not real telemetry or a new industrial-state engine.

## Verification and structure

```sh
node --test mockups/coherent-navigation/*.test.mjs
```

26 tests cover navigation context, fixed sources, sample scope, permissions, transactions, rendered
readers and CSV consistency. Desktop/mobile, keyboard picker dismissal/focus, guarded history,
creation/cancellation, source configuration and sample CSV were checked in-browser. Native pointer
reordering and printed PDF still need separate acceptance; there is no claim of formal accessibility
conformance or independent usability validation.

The coordinator (`app.js`) uses dedicated model, draft, navigation, actions, dialog, chart, editor,
report and reader modules. Existing dependencies only. `style.css` imports ordered small stylesheet
sections. No production routes, source models, grants, calculation code or app budgets changed.

Evidence is in `output/coherent-navigation-refined-2026-12-01/`. Reset preview returns Engineer /
Monitor / Tiles / no filters / light, with original fixtures.
