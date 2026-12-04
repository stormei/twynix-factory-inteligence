# Decision records

Use an ADR for a durable architectural or engineering-process decision with meaningful alternatives. Do not create an ADR for every routine implementation detail. The [master contract](../../MASTER_PROMPT.md) remains authoritative; an ADR cannot silently override it.

Name records `NNNN-short-title.md`. Include date/status, context, decision, considered alternatives, consequences, compatibility/migration effects, approval and supporting evidence. Proposed decisions remain explicitly Proposed until an authorized human accepts them. Supersede prior records with links rather than deleting their history. Significant implementation still needs an approved [feature plan](../features/README.md).

- [0001 — Shared repository engineering guidance](0001-shared-engineering-guidance.md), accepted 2026-12-03 for the approved process upgrade.
- [0002 — Solo workflow and main protection](0002-solo-workflow-and-main-protection.md), accepted 2026-12-04 by the owner; mandatory PR/checks without a second reviewer requirement.
