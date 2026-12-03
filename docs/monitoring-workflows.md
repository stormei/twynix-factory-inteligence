# Monitoring workflows — 2026-10-03

Six requested additions build on the existing monitoring architecture:

1. **Downtime review:** server-generated intervals, reason assignment/history, unassigned filter and CSV already existed. Added direct timeline investigation and explicit read-only/unavailable reasons. The guarded proxy extension is included in this deployment package.
2. **Shift reports:** Reports → Shift availability. Enable separately for each commissioned machine. The nine-node Generator uses the existing v2 duration integrator, named shift bounds, breaks and whole-day exceptions, 1000-row batches and five-minute closure grace. Results use `availabilityShiftReport` at shift end minus one millisecond, checkpoint separately; current-day and daily telemetry are unchanged. Incomplete coverage is not a valid percentage. Comparisons use the previous occurrence of the same shift only when both results are valid and have an identical calculation/calendar basis. Cold start yesterday, no automatic arbitrary backfill. Up to 400 results per bounded request with visible truncation warning. Exception production outside a named shift is a daily-report concern. A nominal shift crossing the autumn DST transition can span 25 real hours; investigation opens its first 24 hours because the existing timeline has a 24-hour query limit.
3. **Alarms:** utility bell and machine-local Alarms. Native MACHINE-originated ThingsBoard alarms, active/unacknowledged/all filtering, 50-row pagination, native acknowledgement followed by readback, and timeline investigation. Shared device alarms are not automatically attributed to every machine using that device. Rules, propagation, notification delivery and alarm lanes on the chart are not yet provisioned.
4. **Insights:** reason ranking opens filtered downtime review; interval investigation opens the machine timeline. Selected machine/report period/view persist in the URL. These are measured historical losses, not invented AI recommendations.
5. **Commissioning templates:** existing native/imported presets now use paginated inventory and visible N/M measurement binding progress. Existing source revalidation, independent creation and UsesTemplate provenance remain. State/calendar/cameras still require explicit machine commissioning.
6. **Notes & handover:** machine workspace Notes view, append-only plain-text notes, handover filter and resolution, trusted author/time, version conflicts, readback and retry safety. Unsaved drafts block accidental navigation. TENANT_ADMIN writes initially; authorized customer viewers remain read-only. Limits: 200 notes, 400 operations and 180000 serialized bytes. No silent audit eviction.

## Proxy update

Inspected current upstream HEAD `0c0633b89af559818b1a5fc8732287c81da31c76` at https://github.com/stormei/twynix-proxy. Its native alarm acknowledgement policy already exists. The combined patch is `tools/monitoring-operations/twynix-proxy.patch`, including the previously pending downtime extension and new notes routes. It replaces the old standalone downtime patch for a fresh deployment; do not apply both. For an already locally modified proxy, review conflicts instead of overwriting changes.

```sh
git apply --check /path/to/factory-inteligence/tools/monitoring-operations/twynix-proxy.patch
git apply /path/to/factory-inteligence/tools/monitoring-operations/twynix-proxy.patch
npm test
```

Update the existing proxy using its normal deployment procedure. No new service, scheduler or database is required. Dedicated routes forward only the caller's ThingsBoard token. One process owns per-machine locks; native attributes have no multi-process compare-and-swap. Direct privileged ThingsBoard writes can bypass these proxy controls; this journal is not a compliance ledger.

After deployment: refresh downtime review and notes, save a pilot note/handover, resolve it and reopen; assign/correct a pilot reason and verify revision history. Test viewer rejection and stale revision recovery. Alarm read/acknowledgement and the new shift TBEL need live acceptance on the exact installed build. New Generator provisioning is explicit from Reports; enabling is not proof of successful runtime execution.

## Verification evidence and open gates

Production build and 151 app tests pass. 70 proxy tests pass and cover native existing policies plus audit protection, note authorization, caller-token use, persistence/readback, trusted authorship, idempotence, optimistic conflicts, malformed journals and storage exhaustion. Shift tests validate the report contract, comparison exclusion and bounded graph. They do **not** execute the new TBEL on a deployed engine. Browser control timed out on the active Reports tab during this pass. No proxy publication/deployment, live note/reason write, live shift provisioning or native alarm acknowledgement was performed.

Run the environment-credential-only `tools/availability-rule-chain/test-shift-live.py` against the authorized proxy (TB_PROXY_URL, TB_USERNAME, TB_PASSWORD). It executes generated script bodies through the existing test API without provisioning chains or writing telemetry. It has been prepared but not run in this pass. Then complete real Generator/restart acceptance with known production calendar fixtures: daytime shift/break, overnight with next-day exception, Sunday ISO weekday 7, both DST transitions, incomplete telemetry, >1000 rows, duplicate tick retry and restart recovery. Also complete template instantiation/provenance and permission acceptance against deliberately chosen pilot data. Keep these gates open until verified.

## Proxy publication — 2026-10-03

User authorized commit and push to main. Published commit `270cb2a` ([GitHub commit](https://github.com/stormei/twynix-proxy/commit/270cb2a)) includes audited downtime review and shared notes/handover; 70 proxy tests passed. The code is now on upstream main, so pull main and use the existing manual deployment/restart procedure instead of applying the historical patch. Running-service deployment and live acceptance remain unverified.


## Investigation workflow review — 2026-10-05

Implemented all-completed-day reason drill-down, period-preserving event rows, distinct detail/assignment counts, query-persisted filters, bounded timeline investigation and return context, and read-only reason audit inspection. Empty organization filters are hidden and Reports shows the reporting timezone. Downtime writes remain tenant-admin-only in presentation and existing proxy authorization. Build passed; 174 tests passed including a multi-day review queue regression. Live Insights loaded two finalized daily reports for M10, but the running endpoint returned the existing updated-proxy-required notice and no stored downtime detail. Therefore live generation, annotation persistence and multi-day event UI acceptance remain unverified until the deployed proxy exposes the already-published downtime extension. Timeline return navigation was verified independently with bounded query context; no live annotations or reports were written.

## Updated proxy live acceptance — 2026-10-05

After the user reported deployment, the live Factory app through `192.168.1.155:8787` successfully reached the dedicated downtime and notes endpoints. Administrator downtime controls are enabled without the missing-extension notice. M10's completed October 3 and 4 reports generated READY detail; both had no scheduled downtime, correctly producing zero intervals without assigning invented reasons.

M11 preparation reached the existing 180,000-byte downtime journal guard and returned `Downtime review storage is full. Archive it before adding more records.` Its review remains incomplete; no Pareto or event-assignment acceptance is claimed. Preparation persisted bounded progress before the rejected write. No finalized availability telemetry, calendars, notes or reason annotations were changed or deleted. Before expanding this feature, inspect the stored event/checkpoint size and design bounded per-period retention/archival that preserves event identities, reason audit history, report fingerprints and retry/recovery semantics. Do not silently evict history or remove the guard.

Native Notes loads show administrator note/handover controls and operator read-only access on its single assigned M10 asset, with no missing-extension notice. No sample notes/handovers or reason classifications were written into production. Persisted note/reason writes, stale conflicts, direct unauthorized-write rejection and classified Pareto acceptance remain open gates.
