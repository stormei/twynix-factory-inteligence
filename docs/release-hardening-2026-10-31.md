# Release hardening checkpoint — 2026-10-31

## Priority status

| Priority | Implemented | Outstanding |
|---|---|---|
| Availability/downtime reliability | On-demand persisted evidence, capacity and access checks; controlled native script fixtures with retry; wrapper for existing broader fixture suites | Actual Generator restart/midnight recovery, live annotated reason save/conflict acceptance |
| Measurement alarms | Numeric Device/Asset source configuration; native trigger/clear/duration/severity; script test before save; conflict/version/readback safeguards | Deploy exact proxy policy, validate real pilot create/clear/delay behavior; no test alarm activated |
| Engineering diagnostics | Dedicated authorized selected-asset workspace and asset shortcut; snapshot export | Broader role/fleet acceptance |
| Retention/recovery | SHA-256 asset configuration + complete loaded review archive, bounded file verification; mounted-NAS exclusive storage/readback/receipt tooling | User's NAS mount is not ready. No purge/restore API or database recovery drill; originals retained |
| Notifications/scheduled delivery | Native rule inventory, public console-origin preference and native recipient/template/rule setup links; native reporting workflow | Separate native-console sign-in, SMTP/recipients, native report template compatibility and scheduled delivery test; app PDFs are not auto-converted |

## Verification

Production build passes with existing bundle/style/CommonJS warnings. 325 app/model tests pass,
including new numeric alarm validation/binding/hysteresis, recovery integrity/tampering, diagnostics
freshness and NAS no-fallback/idempotent/readback/tamper protections. Two focused proxy policy tests
pass. Applied patch in an isolated ca0dfb1 checkout and passed eighteen upstream persistence/management/entity-query
tests, including missing-token, native authority and middleware audit behavior for the added route.

Live administrator: M10/M11 diagnostics loaded saved models, current reports, source freshness,
calculation metadata and review journals. Complete-day (80%), missing-data and holiday fixtures
passed on ThingsBoard's native script engine with identical repeated outputs. No chain or telemetry
was written. M11's numeric alarm dialog loaded native inventory, showed rev/min, rejected clearing
30 against above-20 trigger before a rule write, and protected dismissal of that draft. Discarded it;
measurement remained unchanged. Native notification inventory reports ten rules; no recipient/rule
was changed and nothing was sent. Saved only the public native console URL in browser preferences.

Real M10 archive preparation completed and passed in-memory package integrity validation. The in-app
browser did not expose a saved file in the inspected Downloads location; do not claim physical file
or NAS persistence from that preparation. Recovery page at 390px had scrollWidth/clientWidth 390px.
Viewport restored. Temporary native-console tab closed; the prior supplied test password was rejected.

NAS tests use disposable local temporary directories; they do not prove an actual NAS mount, remote
fsync durability, offsite backup or database restore. The user confirmed NAS is preferred but not yet
ready. Retention cleanup therefore stays unavailable. No records were deleted, operational mapping,
calendar, rule or dashboard saved, test alarm activated, service restarted or permissions expanded.

Screenshots: output/release-hardening-2026-10-31/. Deployment/runbook:
[monitoring release](../tools/monitoring-release/README.md).

## Final live finding and coordinated correction

Resumed only M11's unfinished 2026-10-30 day. The deployed proxy returned the explicit accumulated
2,000-event limit; it did not produce READY detail and the UI retained saved progress. No reasons
were invented, current/daily availability telemetry changed or calendar rewritten. This identified
a concrete correctness/capacity gate rather than treating a valid availability percentage as proof
of a complete review.

Prepared the matching frontend/proxy 10,000-event support and reversible schema-v3 storage codec.
Both byte guards and all report/state-total checks remain. Legacy gzip remains preferred when it
fits; tuple encoding is used only when needed. Native event IDs, key order, audit references and
full public journal round-trip exactly. Controlled 10,000-event fixture: 1,329,135 expanded bytes,
66,430 stored bytes. Four codec tests cover dense data, legacy identities/key order, unchanged
expanded bound and corrupt tuples. Dense-day frontend validation adds a regression at the new cap.

Final verification: 325 app tests pass; production build passes with existing warnings. Eighteen
proxy tests pass in an isolated upstream checkout with the combined patch, including guarded
localhost route persistence/retry/auth checks; two focused policy tests also pass. The patch was
not pushed or deployed. Actual M11 completion remains blocked by the running old proxy until the
manual deployment. Old envelope-v3-unaware readers cannot be used after packed storage is written.

Preferred durable archive destination remains a NAS path, confirmed by the user but not ready.
No NAS path was invented, no cleanup/restore enabled and no source records were removed. Scheduled
report delivery remains a native setup handoff; it is not an implemented app-PDF scheduler.
