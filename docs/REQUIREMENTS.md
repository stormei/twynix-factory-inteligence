# Requirements and evidence status

The authoritative product requirements are in [MASTER_PROMPT.md](../MASTER_PROMPT.md), with current focused scope in [twynix-monitoring-concept.md](twynix-monitoring-concept.md). This index separates requirements from implementation and deployed acceptance. It does not replace the contract or turn dated observations into current guarantees.

| Requirement                                                      | Source implementation/evidence                                                            | Status boundary                                                                                                 |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Native assets, optional Sites/nested Areas and Contains          | Factory models, hierarchy adapters and [ISA-95 profile](isa95-alignment.md)               | Implemented; native permissions and live create/move/failure acceptance must be verified on the deployed build. |
| Authorized grouped monitoring and registered measurement sources | Core API/realtime services and [reuse evidence](twynix-reuse.md)                          | Implemented; source grants, fleet capacity and deployed protocol compatibility remain deployment gates.         |
| Server-owned state and calendar availability                     | Generated TBEL, readers and [production-calendar evidence](production-calendar.md)        | Implemented source and dated native fixtures; scheduled restart/finalization/fleet acceptance are separate.     |
| Dashboards, fixed bindings and compatible launch behavior        | Asset/Site readers and [navigation contract](navigation-model-2026-12-01.md)              | Preserve saved IDs, defaults, schemas and source permissions.                                                   |
| Measurement-only equipment                                       | Native MACHINE compatibility profile and monitoring-purpose metadata                      | No inferred state/availability; direct AREA measurement editing is not claimed.                                 |
| Alarms, notes and downtime evidence                              | Native readers, guarded TwynIX routes and [monitoring workflows](monitoring-workflows.md) | Proxy source preparation and local tests do not establish current deployment or delegated write acceptance.     |
| Long-term historian and recovery                                 | Contract plus [reuse gaps](twynix-reuse.md)                                               | Intended architecture; authorized logical-history integration and recovery acceptance remain incomplete.        |
| Engineering standards                                            | [Approved upgrade specification](features/agentic-engineering-standard.md)                | Implementation/check results are recorded in [upgrade verification](engineering-upgrade-verification.md).       |

## Evidence language

For each change, identify the approved requirement, observable acceptance criterion, affected components and validation method. Use **PASS**, **FAIL**, **NOT VERIFIED** or **NOT APPLICABLE** for executed-check reporting. A required but unavailable check is NOT VERIFIED, not NOT APPLICABLE. Record environment, command, date, outcome and material warnings/skips.

Describe source presence as implemented, a tested contract as locally verified, dated native-service results as evidence for that date/build, and unapproved ideas as proposed. Exact deployed ThingsBoard patch/build, IoTDB release, proxy SHA, external service behavior and recovery guarantees remain unverified until supported by direct evidence.

Significant work uses [feature specifications](features/README.md). New architecture decisions use [ADRs](adr/README.md). Explicit user revisions must remain consistent with the master contract; surface conflicts before implementing them.
