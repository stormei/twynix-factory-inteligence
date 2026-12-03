# Daily availability reports

Implemented 2026-10-01. `/reports` selects an organization, machine and last 7/31 completed local days. Results show scheduled/running/downtime/unknown durations, coverage, and the authoritative percentage only when valid. Details retain state durations, reporting bounds, calendar revision and finalization evidence. CSV retains seconds and escapes spreadsheet formula prefixes in user-provided machine names.

## Runtime contract

A separate nine-node non-root chain reuses the exact current-day calendar resolver and duration integrator; checked generation fails if shared script anchors change. No Angular or proxy runtime calculator. `availabilityDailyCheckpoint` holds unfinished progress, while finalized `availabilityDailyReport` excludes checkpoint internals and is stored at `periodEnd - 1`. Save Timeseries uses the explicit timestamp. Each tick processes at most 1000 ascending samples. The five-minute closure delay permits late arrivals before processing. Completed days are not revisited silently. Cold activation starts yesterday, not an invented historical archive. Following downtime, an unfinished period resumes and missed days advance sequentially. Missing or expired observations remain unknown, even after finalization.

The UI's Enable daily reports action uses existing tenant-admin TwynIX provisioning and verifies node configuration/readback. Modified/root or duplicate chains are refused. Current-day availability is untouched. CLI equivalent: `node tools/availability-rule-chain/deploy.mjs MACHINE_UUID --daily`. Export both browser specs with `node tools/availability-rule-chain/export-browser.mjs`.

## Evidence

Live generated TBEL tests verify full-day 75% fixture, five-minute midnight delay, incomplete coverage, deterministic period timestamp, idempotent retry, completed-day skipping, checkpoint separation, bounded catch-up/recovery and sequential missed days. Run with environment-only TB_USERNAME/TB_PASSWORD: `python3 tools/availability-rule-chain/test-daily-live.py`. Existing current-day fixtures cover calendar breaks, overnight and DST semantics.

Installed Machine03 chain: `32419360-bdd8-11f1-85c9-edfb6732e4f4`. Actual scheduled execution produced finalized September 30: 27000 scheduled seconds, 10650.387 running, 10726.576 downtime, 5623.037 unknown, INCOMPLETE, no valid percentage. Catch-up was briefly accelerated for acceptance; all nine final configurations were read back and normal 60-second cadence restored using fresh ThingsBoard metadata versions. No tenant root or current-day chain was edited.

## Limits

Revision 1 is supported; deliberate corrections/backfill and older late arrivals need an audited revision mechanism. Shift reports, fleet totals, server process restart testing and fleet capacity are not implemented/verified. Retention follows ThingsBoard's POC policy; this does not establish long-term report storage. Calendar timezone revision changes are rejected. Unknown gaps are not downtime, and invalid reports are excluded visibly. There is no historical comparison KPI or frontend summation of cumulative snapshots.


## PDF export and presentation template

Reports → Export PDF downloads all validated finalized days currently displayed for the selected machine. Configuration → PDF reports customizes an A4 template with live PDF preview and a clearly marked downloadable sample. Controls cover title/subtitle, the saved brand logo, accent, orientation, optional state durations/calculation evidence, and footer. Daily results and coverage remain mandatory; incomplete days never expose an invalid percentage. No period aggregation or recalculation is introduced.

The versioned template is stored in this browser at `factory.pdf-report-template.v1`, independently of connection and branding preferences, with validation, unsaved-change protection and write/readback checks. It is not persisted to ThingsBoard or shared across browsers. Branding is inherited from saved application settings. Generation uses lazy-loaded pdfmake and embedded Roboto fonts. Preview uses PDF.js with a same-origin worker copied from the locked package by prestart/prebuild; the worker license is included in public. There is no external PDF service, CDN or remote logo fetch.

Validation: contract tests cover template bounds, mandatory coverage, optional sections and exact authoritative values. Browser checks cover actual PDF rendering, saving/reloading the template and export. Multi-page portrait/landscape fixtures are rendered with Poppler for visual inspection.
