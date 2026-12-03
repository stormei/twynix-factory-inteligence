# Machine production calendar

## Implemented first milestone

`productionCalendar` is a structured SERVER_SCOPE attribute on each MACHINE. It stores calendar schema version 1 and up to 50 append-only schedule revisions. Each revision has a unique ID, local effective date, IANA timezone, weekly shifts and dated exceptions. All clock values are local HH:mm; 24:00 is accepted as an end time. Overnight shifts extend into the following day; exceptions replace the entire local calendar day, including overnight carryover. Excluded breaks are shaded in the calendar and subtracted from planned windows in the domain preview. Intervals are half-open, so adjacent shifts are allowed.

The Calendar workspace uses FullCalendar Standard 7.1 with its Angular integration. Week, day and month views support time selection, event selection, drag and resize. Selecting time opens the weekly shift modal; drag and resize open it with proposed times, and Cancel leaves the draft unchanged. Changes to a weekly shift apply to its selected weekdays, rather than one occurrence. Shifts and Exceptions lists remain available. FullCalendar Standard is MIT licensed; no Premium plugins or license key are required. New revision copies the latest weekly schedule and future exceptions. Saved revisions are read-only. Independent calendar writes send only this attribute through the existing authenticated TwynIX route and verify persistence by reading back the model. A pre-save comparison detects changes made since loading, although ThingsBoard attribute writes do not provide atomic compare-and-swap protection against simultaneous writers. Other machine writes do not rewrite the calendar attribute.

The weekly preview shows local wall-clock windows. It does not compute elapsed UTC duration, integrate state telemetry or publish KPI values. During daylight-saving transitions, four hours on this preview may represent three or five elapsed hours. Runtime calculation must resolve that distinction. Previous-day overnight tails use the revision effective on their start date; whole-day exceptions in the current revision override them.

## Generator availability prototype — 2026-09-30

The user approved a Generator-driven TBEL Rule Chain and reported ThingsBoard 4.4. The exact live build has not been independently established. This is a scoped exception to using Calculated Fields for all runtime calculations; state normalization still uses its existing Calculated Field.

Implementation: `tools/availability-rule-chain/build.mjs`, five TBEL scripts, and the generated `machine03.json` import artifact. The approved replacement has **nine nodes**, irrespective of history size:

```text
Generator → Calendar/checkpoint → Prepare → Calendar valid
    → State-history batch → Integrate → Result valid → Save
Failures → Log
```

Every 60 seconds, the Generator emits a MACHINE-originated tick. Originator attributes loads SERVER_SCOPE `productionCalendar` and latest `availabilitySummary`; Prepare resolves scheduled UTC intervals for the elapsed current local day. One Originator telemetry node reads at most 1000 raw `machineState` observations in ascending order. Integrate combines a frozen prefix with observations since its cursor and replays a five-minute open tail. The result and checkpoint are saved together as one `availabilitySummary` JSON telemetry value at the tick timestamp. An older retried tick cannot replace a newer timestamp as latest telemetry. No root-chain changes, browser calculator, or extra backend service are introduced.

Cold starts and calendar/sample-validity changes discard the prior checkpoint and catch up across ticks. `CATCHING_UP` means history remains unprocessed: `pendingSeconds` is distinct from `unknownSeconds`, and no availability percentage is published. Later ticks advance the checkpoint without adding graph nodes. Checkpoint reuse is guarded by calculation version, local day, exact calendar fingerprint and validity/replay policies. Frozen prefixes plus inclusive tail replay prevent duration duplication on retries.

RUNNING contributes uptime. IDLE, STOPPED, SETUP and FAULT contribute downtime within scheduled windows. Unknown states, missing observations and time beyond each observation's configured validity are unknown coverage, not downtime or OFFLINE. Default state validity is 300 seconds and is configurable from 1–3600 seconds when building the chain; choose it to match the actual source publication cadence. This prototype deliberately requires regularly refreshed state observations, rather than assuming that a last recorded state remains valid indefinitely. A complete report with positive scheduled time publishes availability as uptime / scheduled time. Other reports omit the percentage and set `availabilityValid=false`. The JSON snapshot includes coverage, state durations, reporting boundaries, calendar revision and calculation time; consumers must also reject stale snapshots after a calculation failure. An old retained percentage is not current just because it exists in latest telemetry.

Late samples inside the five-minute open tail correct its durations. Earlier late arrivals require an explicit checkpoint reset or future backfill procedure; they are not silently corrected. The retained last observation expires using its original source timestamp. The replay window must contain fewer than 1000 source observations to guarantee steady-state catch-up; high-frequency sources need a separately designed capacity policy. Overnight tails use the revision on their start date; whole-day exceptions override tails. Timezone changes between revisions are rejected until a reporting-boundary migration policy is defined. Reports identify the current revision; overnight tails may additionally use its predecessor. This prototype does not finalize yesterday, backfill past days, compute shift-specific reports or provide full OEE. Those are separate milestones.

### Individual KPI telemetry

The same TBEL result now emits `availabilitySummary` plus scalar keys in one timestamped telemetry envelope. The JSON retains its checkpoint. Every scalar uses the same tick timestamp and derives directly from the summary; there is no second calculation.

| Keys | Meaning |
| --- | --- |
| `scheduledSeconds`, `uptimeSeconds`, `downtimeSeconds` | Elapsed planned time and covered state durations |
| `unknownSeconds`, `pendingSeconds` | Missing coverage versus history still being processed |
| `runningSeconds`, `idleSeconds`, `stoppedSeconds`, `setupSeconds`, `faultSeconds` | Canonical state durations within scheduled time |
| `coveragePercent` | Known duration / elapsed scheduled time; omitted when no time is scheduled |
| `availabilityPercent` | Uptime / scheduled time; emitted only for a valid complete report |
| `availabilityValid`, `availabilityStatus` | Percentage validity and processing/coverage status |
| `calculatedAt`, `computedThrough` | Tick timestamp and history processing boundary |
| `availabilityPeriodId`, `availabilityPeriodStart`, `availabilityPeriodEnd` | Local reporting day and UTC reporting bounds |
| `availabilityCalendarRevision`, `availabilityTimezone` | Calendar context |

Latest telemetry may retain an earlier `availabilityPercent` when a later invalid tick omits it. Consumers must require `availabilityValid=true`, matching source timestamps and the selected reporting period before displaying a percentage. Check freshness even for valid reports. These are cumulative daily snapshots; never sum snapshots through a day, average their percentages, or treat arbitrary time boundaries as finalized daily reports. Historical finalization remains pending. All existing live integration fixtures also assert scalar/summary parity, shared timestamp, optional percentage omission and checkpoint retention. Live Machine03 readback at `1790801386822` confirmed all 20 applicable scalar keys matched the JSON and shared its source timestamp. The existing checkpoint advanced to batch 28, the report remained correctly `INCOMPLETE`, and the nine-node flow retained its one-minute cadence. All 83 application/graph tests and 17 live TBEL checks passed after this update.

### Verified script-engine tests

Seventeen checks ran successfully through `/api/calculatedField/testScript` on the live proxy on 2026-09-30, executing the exact generated TBEL bodies with a JSON argument harness. They verify the TBEL engine and calculation semantics, not the running Rule Chain node lifecycle.

| Check | Result |
| --- | --- |
| 7.5 scheduled hours, 6 RUNNING hours, 1.5 STOPPED hours | 80%; repeat identical |
| Only one RUNNING observation, validity 300 seconds | 300 seconds uptime, 26,700 seconds unknown; no percentage |
| Shutdown exception | Zero scheduled time |
| Current day before shift end | Only elapsed scheduled time |
| Overnight shift with after-midnight break | 5.5 hours on the following day |
| Spring / autumn DST, 00:00–04:00 Europe/Oslo | 3 / 5 elapsed hours |
| 1,200 observations over successive ticks | Continuous coverage; retry does not double-count |
| Unknown state | Unknown duration; zero inferred downtime |
| Out-of-order history | Error; no KPI saved |
| Effective revision boundary and whole-day override | Overnight tail preserved, then excluded by exception |
| 24:00 end | Correct elapsed-day clipping |
| Generator script | Timestamped availability tick |
| Calendar/history switch scripts | Typed routing lists for query, error and save |
| Late transition in open tail | Corrects uptime/downtime |
| Checkpoint carrier without fresh telemetry | Expires; uncovered time remains unknown |

TBEL required explicit date conversion, comparison helpers rather than ambiguous numeric Math overloads, supported message-based error routing rather than `throw`, and assigning optional percentage properties outside object-literal ternaries. These corrections are covered by live fixtures. Node configuration was checked against official versioned source and the live root's telemetry-save settings; live root metadata was read without modification.

### Deployment status and next gate

**Replacement installed on Machine03.** Compact non-root chain `2f47c320-bd0e-11f1-85c9-edfb6732e4f4` is saved and its nine-node configuration verified by readback. The former 306-node chain `6d471cf0-bd01-11f1-85c9-edfb6732e4f4` was confirmed absent (HTTP 404). The root chain remains separate and untouched. Live output has `calculationVersion=2` and a persisted checkpoint. Initial catch-up completed across ticks; the Generator has been restored to its final 60-second cadence. No temporary tracing was enabled.

The former implementation expanded pagination into 100 history/integration/routing stages because ThingsBoard rejects circular graph connections. That design is superseded. The replacement resumes through a durable checkpoint on the next Generator tick. Explicit routing lists avoid TBEL array-literal ternary parsing issues, and inclusive history starts support replay rather than duplicating durations.

The prepared `tools/availability-rule-chain/twynix-policy.patch` adds only `POST /api/ruleChain` and `POST /api/ruleChain/metadata` to TwynIX's shared proxy/management policy, each requiring TENANT_ADMIN. It is based on inspected upstream commit `4210381faacaa7f7df0131bfcd812fa3082a3dd2`; `test-policy.cjs` verifies exact routes, shared management guards and rejection of nearby writes. The running proxy's deployed revision is not established. Apply the patch to the proxy deployment repository only after checking its revision; no remote proxy files have been changed here.

The proxy source change is now committed and pushed to `stormei/twynix-proxy` main as `22133f9` (`Allow guarded Rule Chain provisioning for Factory availability`). Its existing tests were extended for the new routes, shared authorization/audit middleware, denied nearby routes and disallowed roles; all 47 tests passed. The user will manually pull/update and restart their proxy from this commit. Do not reapply the patch on the updated main branch; it is already included. The user subsequently updated the deployed proxy; successful creation and metadata saves verified the two live routes.

For another older deployment checkout, the patch remains available: check its revision, use `git apply --check` before applying, run its existing tests and use its normal deployment procedure. Do not globally enable arbitrary proxy writes.

After the proxy update, use the administration CLI in this repository:

```sh
# Supply TB_USERNAME and TB_PASSWORD through the environment; never commit them.
node tools/availability-rule-chain/deploy.mjs 2c898710-bb59-11f1-85c9-edfb6732e4f4
```

The CLI validates the MACHINE and saved calendar, refuses duplicate or altered chains, provisions only this dedicated chain and verifies node configuration by readback. If creation succeeds but metadata fails, it reports the created chain ID for inspection/removal; it does not modify the tenant root or automatically retry into duplicate chains. No tokens are saved. Alternatively the generated `machine03.json` is intended for the ThingsBoard single-rule-chain import UI, whose import compatibility has not yet been exercised on this instance.

The deployment CLI verified node configurations, first-node selection and all connections by readback. All 83 application/graph checks and 17 live TBEL checks pass. Actual Generator output demonstrated checkpoint read/write and advancement across 16 batches, followed by `INCOMPLETE` with zero pending time. The completed totals match the previous full-history calculation: 27,000 scheduled seconds, 10,650.387 uptime seconds, 10,726.576 downtime seconds and 5,623.037 unknown seconds. Source timestamp equals `calculatedAt`; no percentage is published because source coverage is incomplete. A newer automatic snapshot was observed at `calculatedAt=1790800726822`, advancing the checkpoint to `1790800426822` (batch 17) while retaining identical completed-day totals. Readback confirmed the final 60-second cadence, disabled tracing, only one availability chain, the old chain returning HTTP 404, and the untouched tenant root at version 25.

Remaining acceptance gates: exercise controlled states on a disposable MACHINE with a known calendar, and test late arrivals and failures during actual Rule Chain execution, process restart recovery and fleet concurrency. Bounded batches, retries, late-tail correction and sample expiry already have live script-engine fixtures. Read-only script fixtures do not establish these behaviors. Only then connect a frontend KPI widget to the verified ThingsBoard output; never calculate it in Angular.

To regenerate another machine's artifact or run live read-only script tests:

```sh
node tools/availability-rule-chain/build.mjs MACHINE_UUID output.json 300
# Requires TB_USERNAME / TB_PASSWORD in the environment:
python3 tools/availability-rule-chain/test-live.py
```

## Later milestones

1. Verified ThingsBoard availability calculation and known-result integration tests.
2. Availability widget and planned-window overlay, then reporting summaries.
3. Shared schedules with machine overrides.
4. CSV import preview; ICS and enterprise integrations only after a confirmed workflow.


## Today dashboard presentation — 2026-10-01

The Availability widget uses the MACHINE's `availabilitySummary` and the existing grouped realtime connection. It is available in the dashboard palette for machines with configured StateMonitoring; the fallback machine view also shows the panel. Users may save it into any machine dashboard. The visible KPI is today's elapsed scheduled time, with uptime/downtime, a proportional time bar, coverage, reporting timezone and source update time. Previous-day and malformed snapshots have no current report; stale or timestamp-mismatched snapshots suppress the percentage and display Outdated data. Incomplete coverage, catch-up and zero scheduled time have explicit labels. The frontend formats server values only; it never calculates an industrial KPI. Three-minute freshness gating updates even without incoming messages. Preview mode displays placeholders and requests no telemetry. Six focused tests cover valid reports, invalid coverage, freshness/source timestamp, timezone/day rollover, malformed values and zero planned time.

Live browser verification: added and saved Availability to Machine03’s default Overview dashboard, then reopened it. It displayed today’s server report (elapsed scheduled time, uptime/downtime, unknown coverage, timezone and calculation time) with Incomplete data and no fabricated percentage. Other saved widgets were preserved. The widget participates in the existing machine realtime connection; build and all 89 tests passed.

## Machine editor availability setup — 2026-10-01

Calendar includes Availability calculation, with status, Refresh and Enable availability / Finish setup. The action checks the saved productionCalendar and enabled normalized machine-local machineState definition, then provisions through the existing tenant-admin TwynIX Rule Chain routes. It uses `public/availability-rule-chain-v2.json`, generated by `node tools/availability-rule-chain/export-browser.mjs` from the same CLI builder and TBEL scripts; a parity test rejects stale exports. Matching installations are reused; duplicate, root or edited chains are never overwritten. Only an empty generated shell may be completed after partial failure. Writes have no automatic retries; unknown outcomes require a refreshed inspection. Readback verifies all node configurations and connections before reporting enabled. No browser calculation or root change is introduced. Configured means provisioning verified, not that the Generator has produced a fresh or complete report.

Validation: 95 contract checks and development build pass; the live machine002 editor displayed saved-calendar readiness, Not configured and the enabled action. No new chain was activated during that UI review.

## Calendar removal UX — 2026-10-07

The header exposes Edit schedule and Remove calendar for the latest nonempty saved schedule.
Removal opens a date/confirmation modal and saves an empty append-only revision through
existing preflight/readback. It defaults to tomorrow in the calendar timezone (or after
the latest future revision). It retains reporting history; no attribute or Rule Chain is
deleted. A whole-day shutdown exception on the removal date also suppresses overnight
carryover from the preceding revision. Set up calendar can resume scheduling with a later
revision. Cancel, Escape and backdrop dismissal perform no write. Existing draft shift
and exception removal remains local until Save calendar.

Scheduled periods open their shift/exception form on click. Existing entries expose Delete
period with an inline confirmation; weekly deletion affects the recurring shift, while
exception deletion restores that day's weekly schedule. Both remain draft changes until
Save calendar. Clicking a saved period first asks for the new schedule's effective date,
then opens its copied entry. Entries absent from that new schedule are reported explicitly;
saved historical definitions are never mutated.

### Selected schedule consistency — 2026-10-07

The editor calendar, Shifts and Exceptions tabs now share one selected revision. Calendar
projection filters shifts, date exceptions and break shading by that revision ID, excluding
other revisions in the visible week. An empty future revision therefore shows no older
weekly shifts. Initial selection is the effective current schedule, with Current/Scheduled/
Previous labels in the selector. Selecting a saved historical schedule is read-only;
editing copies its definitions into a new append-only revision. Operational calendar
projection and TBEL/report behavior remain unchanged.

### Replacement from today — 2026-10-07

New editing drafts default to today in the saved calendar timezone. Replacement no longer
waits until after the latest pending revision: it preserves revisions before its start date
and replaces pending definitions on/after that date. Save confirms this supersession and,
for today, its whole-day availability basis. Past dates and timezone changes are rejected;
existing optimistic preflight/readback remains. The strict append rule above continues to
describe historical immutability, but is superseded for this approved pending-plan workflow.

## Direct editing workflow — 2026-10-07

Calendar is the primary surface. Select empty time to add; click a today/future period to
open its shift/exception form directly, with confirmed Delete period. Weekly changes affect
the recurring pattern from the clicked date until the next saved plan; the form states this
scope. Optional Weekly patterns / Date overrides tabs retain definition editing metadata,
without counts that could be mistaken for occurrences in the visible week. Completed dates
remain read-only pending the user's decision about historical corrections.

A direct edit inserts one new dated revision or replaces a matching upcoming boundary,
retaining all later pending plans. Save uses the existing conflict preflight and readback.
Cancel on the initial period form clears its auto-created unchanged draft; Discard reverts
all local edits. Today changes still confirm the whole-day availability basis. This supersedes
the selected-only main calendar and intermediate start-editing-modal workflows above.

Historical editing decision: the user confirmed completed days remain read-only. Today and
future period edits are authorized. Future periods can resize or change time within their
originating day directly; weekday changes use the period form so recurring scope stays
explicit. Clipped overnight periods remain non-draggable.

### Weekly recurrence correction — 2026-10-07

Weekly pattern edits now use the continuous replacement workflow. Older pending revisions,
especially empty ones created during prior edits, previously stopped repetition after the
first day. The form shows the number of upcoming plans that will be superseded; Save confirms
the replacement before persistence. Date overrides retain targeted future-plan preservation.
Regression coverage reproduces five empty pending boundaries and verifies Tuesday–Sunday
recurrence across them, Monday exclusion and unchanged historical configuration.

## Holiday / shutdown ranges (2026-10-07)

Use **Holiday / shutdown** in the calendar header. Enter a name and inclusive dates,
then **Add holiday** to preview and **Save calendar** to persist. The range replaces
production on its days, including custom date windows and overnight carryover. It expands
into schema-v1 empty-window exceptions across date-effective pending plans, keeping weekly
shifts and completed reporting definitions intact. After the range, the applicable weekly
schedule resumes. Maximum 100 days per action; the existing 100-exception/50-revision limits
still apply and fail visibly rather than dropping data. Saved closures remain individually
editable through their all-day calendar entries; removing a date override restores its
underlying schedule.

Availability continues through the existing ThingsBoard resolver/integrator. Closed days
have zero scheduled time and NO_PLANNED_TIME, never a fabricated zero or perfect percentage.
No rule-chain redeployment is needed for this schema-compatible calendar configuration.

Validation: production build passed; 258 model tests passed, including inclusive ranges,
closures across pending revisions, unchanged source/history/shifts, overnight suppression,
automatic schedule resumption, invalid/past/oversized dates and capacity errors. Browser
verification on M10 showed Oct 8–11 closures in an unsaved draft; Discard restored the saved
schedule. No live calendar was written during verification; native persistence/readback uses
the existing calendar-only API path and has not been newly exercised for this range action.

## Click-to-edit day schedule (2026-10-08)

Click a date heading or empty calendar cell to open **Day schedule** without leaving the
calendar. Existing effective production windows populate the form, split around breaks;
source timezone dates are retained. Change custom hours, add/remove windows, or select
**No production / holiday**. Existing overrides offer **Use weekly schedule**, with removal
confirmation. A dragged time selection proposes hours for that one date. Existing shift
blocks still open the recurring weekly editor. Apply changes updates the calendar draft;
Save calendar persists through the existing readback-confirmed API. Historical days remain
read-only and cancellation/Discard preserve saved data.

Production build and 261 app tests passed. M10 browser checks verified Friday Oct 9 opens
Oct 9 (including a corrected UTC-header date issue), existing hours/breaks are populated,
a one-day closure appears only on Friday, reopening/restoring the weekly definition works,
and Oct 7 is rejected as completed. Test draft was discarded; no native calendar was saved.
Screenshot: output/calendar-direct-day-editor.png. Live persistence uses the unchanged
calendar API and was not newly exercised by this UI verification.
