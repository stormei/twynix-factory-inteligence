# 0002 — Solo workflow and main protection

Date: 2026-12-04. Status: Accepted by the repository owner through explicit approval of the
solo policy and its activation. This record extends [ADR 0001](0001-shared-engineering-guidance.md)
for publication governance; it does not change the application architecture contract.

## Context

The owner works alone. A mandatory approving review from another GitHub account would block
PRs authored by the only collaborator. The owner still wants PR-based traceability, deterministic
quality/security gates, independent agent review and personal control over merge decisions.

## Decision and evidence

Require a PR and both app-bound Actions contexts on main, with zero required approving GitHub
reviews. Preserve explicit human merge authorization as workflow policy. Agent review and green
CI do not constitute that authorization. Qualified human review for security-critical changes
remains required. The owner explicitly authorized activation; API readback confirmed protection.

The complete active settings and dated evidence are maintained in one place:
[Development — Solo workflow and main protection](../DEVELOPMENT.md#solo-workflow-and-main-protection).
Recheck remote state on later publication; repository prose is not enforcement by itself.

## Alternatives and consequences

One mandatory reviewer cannot support this solo setup without another qualified account/person.
Administrator bypass as the normal route would weaken the PR/check guarantees. The chosen policy
allows the owner to merge a reviewed PR when the required checks/base/conversations permit it,
without self-approval or automatic merge. Explicit owner approval remains a process requirement,
not a GitHub second-person approval gate. A failing required check is still a merge blocker.

No operational permissions, native asset schemas, industrial calculations or production settings
change. Modifying protection later requires separate owner authorization. The current documentation
task authorizes no commit, push, PR creation or merge.
