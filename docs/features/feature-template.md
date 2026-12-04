# Feature specification template

Use the following fields when creating a significant feature specification. Replace the instructional text in the new specification with concrete evidence; omit genuinely irrelevant detail with a reason.

## Status and authorization

Record Proposed / Approved / Implemented status, owner, date, approving human, target branch and related issue. State publication/deployment authorization separately.

## Objective and user value

Describe the concrete problem, affected user and observable benefit. Link verified requirements and relevant architecture decisions.

## Scope and exclusions

List the intended behavior and out-of-scope work. Preserve existing functionality unless explicitly revised.

## Requirements and affected components

Separate functional requirements from technical constraints. Identify existing modules/services to reuse, trust boundaries, native schemas/routes and external dependencies. Label assumptions and unresolved decisions.

## Acceptance criteria

State observable success and failure scenarios, including unavailable/denied data, compatibility and recovery where applicable. Map each criterion to a validation method.

## Security and performance

Describe affected permissions, credentials, data handling, audit/validation needs, read bounds, subscription lifecycle, resource use and expected load. State what requires qualified human review or deployment evidence.

## Testing strategy

Identify relevant unit/integration/UI/native-contract/regression/functional tests, fixtures and environment. Distinguish offline mocks from live acceptance; record the baseline and known failures before adding mandatory gates.

## Migration, compatibility and rollback

State effects on saved data, native types, routes, readers, API versions and deployments. Explain compatible rollout/rollback or why no migration is needed.

## Implementation plan and risks

Sequence focused changes, dependencies and approval points. Record known risks, unresolved decisions and stop conditions. Avoid unrelated refactoring or speculative infrastructure.

## Verification and review

Link executed commands/evidence, independent findings and resolutions. Use PASS / FAIL / NOT VERIFIED / NOT APPLICABLE. Identify remaining manual acceptance and owner actions without claiming production readiness.
