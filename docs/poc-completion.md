# POC completion checkpoint — 2026-10-02

## Delivered in this pass

- Machine model saves read back native identity and normalized attributes before success. Unknown readback retains a newly written machine with its ID for recovery.
- Measurement editor exposes inherited range/precision. Validation rejects inverted/equal ranges and precision outside integer 0–10.
- Setup verification recognizes the automatic dashboard and includes saved visual state-mapping verification.
- Machine actions save a native MACHINE_TEMPLATE or export a portable JSON preset. From template loads native templates or JSON, requires all measurement sources, rechecks authorized source keys and creates an independent machine. Native UsesTemplate provenance is written/read back; a provenance failure reports partial success.
- Templates preserve measurement metadata and compatible dashboard presets, not source bindings, serial/organization identity, state calculations, calendars or cameras.
- Overview/Machines save browser-local views scoped to account and connection. They are not security boundaries or tenant-shared groups.
- Daily live-test harness now supports TB_PROXY_URL consistently.

## Verification evidence

- Production build passed. Route-level loading reduced the initial bundle from 974.92 KB to 841.12 KB (estimated transfer 218.38 KB to 193.25 KB); existing PDF CommonJS/style/bundle warnings remain. Removed an unsupported FullCalendar buttonText option in favor of the installed v7 buttons API.
- 136 model/realtime/calculation tests passed, including template isolation, explicit binding requirements, portable round-trip and measurement defaults.
- Current-day generated TBEL fixtures passed on the deployed script-test API via the development proxy: complete/incomplete coverage, gaps, timezone/calendar boundaries, retry, bounded catch-up and late-tail correction.
- Daily generated TBEL fixtures passed: 75% controlled day, missing coverage, closure delay, deterministic timestamp, batch recovery, sequential missed days and first calendar day.
- Live template save/readback/list/load verified from Machine03. Saved starter: Machine monitoring starter. Existing machines/default dashboards remained unchanged.
- Saved-view save, persistence after a new sign-in and filter restoration were verified in the browser. Measurement range/precision fields and source preview rendered correctly.
- UI template creation disables creation until every measurement source is chosen. No additional MACHINE was created during this check. Actual creation/provenance and file-upload acceptance remain separate live checks; pure-model round-trip/binding tests pass.

## Ordered remaining gates

1. Complete machine creation from the new template against deliberately chosen pilot source signals, then verify UsesTemplate and independent edit/reopen. Test permission rejection and uncertain-write recovery.
2. Deploy the prepared downtime-review TwynIX extension, following docs/downtime-review.md, then verify live reason assignment, conflict/idempotent retry and audit history. No proxy source publication/deployment occurred in this pass.
3. Verify deployed alarm access, acknowledgement and notification policies before introducing alarm configuration or a combined event timeline.
4. Prove actual ThingsBoard process restart recovery and midnight finalization with controlled pilot data. Script-engine tests do not establish scheduled runtime recovery.
5. Define/provision shift-period reports and comparable historical period aggregation in ThingsBoard before exposing shift/week KPI comparisons.
6. Add reusable calendar presets while preserving effective revisions and machine-local ownership.
7. Run a 3–5 real-machine pilot and a larger fleet load/permissions/accessibility acceptance pass. Agree measurable business outcomes and capture feedback.
8. Verify exact deployed platform revisions, deployment/restore procedures and source retention. Connect authorized logical IoTDB history separately when long-range retention is required.

Do not label these remaining gates complete based on UI controls, passing compilation or fixture tests. Product positioning/IP handover remains a separate decision.

## Monitoring additions — 2026-10-03

Added shift report provisioning/validation/comparison, native MACHINE alarm inbox/ack readback, shared notes/handover with draft protection, connected downtime investigation/reason filters and improved template inventory/binding progress. Current app build and 151 tests pass. Prepared combined proxy patch against upstream `0c0633b89af559818b1a5fc8732287c81da31c76`; deployment and live acceptance remain open. Shift TBEL has structural/contract coverage, not deployed engine execution. Keep earlier gates 1–4 and the live/runtime portion of gate 5 open. See [monitoring-workflows.md](monitoring-workflows.md).
