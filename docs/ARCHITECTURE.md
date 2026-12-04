# Architecture

This is a current orientation, not a replacement for [MASTER_PROMPT.md](../MASTER_PROMPT.md). Read the full contract before project changes. Its dated approved revisions resolve historical product direction; [focused monitoring](twynix-monitoring-concept.md) and [2026-12-01 navigation](navigation-model-2026-12-01.md) are the relevant current direction.

## Ownership and boundaries

| Component             | Responsibility                                                                            | Boundary                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| ThingsBoard           | Native assets, Contains relations, permissions, telemetry, alarms, Calculated Fields/TBEL | System of record for operational model and results.                                                |
| Angular application   | Authorized configuration, monitoring, bounded history presentation, exports               | Never derive industrial state, availability or full OEE.                                           |
| Existing TwynIX proxy | Authentication/authorization, controlled transport, validation and provisioning           | Reuse the separate proxy repository; no runtime industrial calculator or parallel backend.         |
| Apache IoTDB          | Intended long-term historian                                                              | Authorized logical-signal API and ingestion/recovery are not completed by this repository upgrade. |

State normalization stays in Calculated Fields. Availability uses the approved dedicated Generator/TBEL Rule Chains. Configuration-time script generation and testing are separate from runtime evaluation. Short-term POC history reads ThingsBoard using explicit bounds and limits. The target versions are ThingsBoard 4.4 (exact deployed patch/build unverified) and IoTDB 2.x (exact release unconfirmed); earlier evidence against CE 4.3.1.5 is not proof for every target API.

## Source organization

- `src/app/core/auth/`: in-memory session, native-grant presentation policy, guards and authenticated request routing.
- `src/app/core/api/`: ThingsBoard/TwynIX adapters, persistence preflight/readback and bounded reads.
- `src/app/core/realtime/`: source resolution and view-owned grouped subscriptions with reconnect/cleanup.
- `src/app/core/config/`: browser-local presentation/connection preferences, separate from asset data.
- `src/app/factory/model/`: native-compatible model types, validation, evidence readers and presentation helpers.
- `src/app/factory/`: feature workspaces, including monitoring, asset configuration, dashboards and reports.
- `src/app/shared/`, `src/styles/`: reusable controls, charts, media and styling. Keep presentation primitives independent of data access and grants.
- `tools/`: generated native TBEL, deployment/acceptance helpers, prepared upstream patches and local simulator. Prepared patches are not a second running backend.

Preserve existing native `FACTORY`, `AREA`, `MACHINE`, `MACHINE_TEMPLATE`, schemas, IDs, routes and saved data. Sites and optional nested Areas use native Contains. Equipment classification and external identifiers are descriptive metadata, not authorization or industrial logic. Measurement-only equipment currently uses native MACHINE; AREA itself is a location container.

## Operational invariants

Native server authorization protects every operation; browser guards, viewer assignments and location selection never grant source access. Source timestamp and freshness remain distinct from reported state. Missing/unknown observations are not downtime. Current-day, daily and shift percentages come from validated server results with the relevant reporting basis; never average asset percentages or sum cumulative snapshots.

Use grouped inventory reads and only visible telemetry subscriptions. History must not block current state. Bound page sizes, history samples, concurrency, memory and exported media. Cancel subscriptions, reads, timers and object URLs with their owner. Existing optimistic saves and single-process proxy locks have documented concurrency limits; do not claim atomic distributed transactions.

## Detailed contracts and evidence

- [TwynIX reuse](twynix-reuse.md): inspected revisions, transport decisions and live integration gaps.
- [Production calendar](production-calendar.md), [daily reports](daily-availability-reports.md), [downtime review](downtime-review.md).
- [ISA-95 profile](isa95-alignment.md), [Site dashboards](site-dashboards.md), [floor layout](floor-layout.md), [viewer workspace](viewer-workspace.md).
- [Security](SECURITY.md), [testing](TESTING.md), [requirements](REQUIREMENTS.md) and [decision records](adr/README.md).

No equipment commands/RPC, generic twin runtime, HMI migration, new presentation database, full OEE/performance/quality calculations or major infrastructure expansion is authorized by engineering-process work. TwynIX Studio/HMI remains separate.
