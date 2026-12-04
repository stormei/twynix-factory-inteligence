# Agentic engineering standard

## Status and authorization

Approved by the repository owner in this Codex task on **2026-12-03**, after an initial read-only assessment and implementation plan. Implementation branch: `chore/agentic-engineering-standard`. The owner explicitly withheld authorization to commit, push, create a PR or merge. No deployment or remote security-setting changes are included. Implementation and final check results are tracked in [verification](../engineering-upgrade-verification.md).

## Objective and value

Make the existing monitoring project easier for a small team or individual to maintain with Codex and Claude Code. Keep shared instructions, requirements, validation evidence and review procedures in Git so work does not depend on historical conversations or proprietary memory.

## Scope and exclusions

Improve shared instructions, current handbook, specifications, review/approval procedures, native project skills, contributor/PR/issue guidance, deterministic checks and least-privilege CI. Add focused authentication regression coverage identified by assessment.

Preserve current application functionality, UX, native schemas/routes, saved data, permissions, ThingsBoard/TBEL calculations and TwynIX backend reuse. No application redesign/refactor, framework replacement, major dependency upgrade, production configuration change, equipment command, new backend/database or historian implementation is included. Any functional code fix discovered during the work requires separate identification and approval.

## Requirements and affected components

1. Keep existing valid AGENTS/master/UX instructions and dated evidence. `CLAUDE.md` references shared guidance rather than duplicating it.
2. Separate implemented source, verified requirements/checks, proposals, unresolved decisions and deployment limitations.
3. Provide twelve requested native workflow areas: planning, implementation, critical review, security, test development, regression, performance, architecture, dependencies, documentation, PR and release preparation. Share common procedures; do not add external orchestration.
4. Reuse `test/`, colocated Angular specs and supported tool suites. Baseline existing failures before requiring gates. Keep tests and scanner failures visible.
5. Add practical formatting/static/repository checks and CI with minimal justified development dependencies, pinned actions and least privilege. Do not change remote security settings or activate external services.
6. Require a separate critical review, evidence-based finding severity and human-controlled merge/publication. Security-critical changes require qualified human review.

Affected files are repository guidance/configuration, `.github/`, native skill directories, engineering tools and focused authentication spec files. Existing runtime application files are outside the intended diff.

## Acceptance criteria

| Criterion                                                                                                    | Validation                                                                                                |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Shared agent instructions and handbook link to authoritative contracts and current evidence                  | Repository validation plus independent review.                                                            |
| Native skill files have supported metadata, usable inputs/procedures/stop conditions and approval boundaries | Metadata/reference checks and realistic independent forward review; installed-client limits disclosed.    |
| Existing application behavior remains unchanged                                                              | Diff review and contract/UI/build baseline comparison.                                                    |
| New authentication tests exercise actual session/interceptor boundaries                                      | Angular behavior tests, including token/permission failure scenarios.                                     |
| Local/CI commands are reproducible and fail honestly                                                         | Execute applicable checks, test engineering-tool failure cases, inspect pinned least-privilege workflows. |
| Existing formatting/build/security debt is not concealed                                                     | Dated baseline and final results with warnings/skips/NOT VERIFIED items.                                  |
| No unauthorized publication/deployment occurs                                                                | Final Git status/history review and explicit owner handoff.                                               |

## Security and performance

No production credential, native grant or authentication behavior changes are authorized. The assessment found no demonstrated authorization bypass. Add regression protection around token routing and native-grant/session handling. Document the existing credential-bearing legacy WebSocket URL as requiring deployed TLS/log-redaction verification. CI must not require operational credentials or run live writes. Preserve existing resource bounds and build budgets; no fleet/performance readiness claim follows from this process upgrade.

## Baseline and testing strategy

The initial assessment passed 393 Node contract tests and 321 Angular tests, plus production/development builds. The simulator passed five tests and skipped one sandbox-restricted loopback case. A scoped full-tree formatting check found 59 files with drift. Existing production warnings included a 917.55 kB initial bundle, component-style budgets and CommonJS modules. Clean install, security scans, exact deployed versions and live acceptance were not established by that assessment.

Run the supported aggregate checks, changed-file formatting/repository checks and focused tooling/authentication tests. Run native skill validation where supported. Keep prepared proxy tests distinct from deployed acceptance. Record final commands/results rather than reuse baseline counts as current results.

## Implementation plan

1. Establish shared instructions and accurate link-first documentation.
2. Add lightweight specification, ADR and review procedures.
3. Create native Codex/Claude skills with shared procedures and explicit approval boundaries.
4. Add local gates, relevant suite orchestration and focused authentication regressions.
5. Add least-privilege CI plus issue/PR templates and manual GitHub setup guidance.
6. Execute checks, obtain independent critical review, resolve confirmed findings and deliver the uncommitted reviewed diff with evidence.

## Compatibility, rollback and risks

No asset/native-data migration is needed. Reverting the process/tooling files does not require changing operational data. Dependency changes are development-tool additions only and must preserve the application lockfile compatibility. Existing compatibility hooks and PDF worker pairing remain in place.

Risks include unmeasured lint debt, registry/network limits, sandbox-only skips, excessive process overhead, duplicate documentation and unsupported client assumptions. Keep the initial lint rules small and documented; do not weaken actual checks to hide findings. Claude Code was not found on PATH during assessment, so local Claude discovery/execution must be marked NOT VERIFIED unless separately demonstrated. Checked-in CI does not establish executed GitHub checks or configured branch protection.

See [roadmap](../ROADMAP.md) for deployment acceptance and separately scoped debt. The [verification report](../engineering-upgrade-verification.md) supplies final check evidence and independent-review resolutions.
