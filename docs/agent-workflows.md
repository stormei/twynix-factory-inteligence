# Agent workflows

AGENTS.md is the instruction entry point; MASTER_PROMPT.md remains the architecture contract.
These procedures support Codex and Claude Code without external orchestration. Skills guide
judgment; deterministic scripts perform checks. Approval applies to scope, not merely a tool call.
The [solo workflow and active main protection](DEVELOPMENT.md#solo-workflow-and-main-protection)
is the shared publication policy: PR and both Actions checks are enforced; zero required GitHub
reviews does not waive independent review, qualified human review where needed or human merge
authorization. Keep the settings in that reference rather than duplicating them in skills.

## Native support

Project Codex entries are `.agents/skills/<name>/SKILL.md`; Claude entries are
`.claude/skills/<name>/SKILL.md` and reference the canonical Codex entry. Common procedures
live here. Use `$feature-planning` in Codex or `/feature-planning` in Claude, and similarly
for the other names below. Read the canonical entry and only the relevant procedure.
The repository validator checks metadata, local links and both entry points, not native
client discovery. Claude runtime discovery remains NOT VERIFIED until an installed client
loads these skills. Do not install clients or change personal settings to pass this check.

Formats: [OpenAI skills](https://developers.openai.com/plugins/build/skills),
[Claude Code skills](https://code.claude.com/docs/en/skills). Recheck native conventions when
upgrading clients. Tool-specific permission bypasses and runtime shell interpolation in skill
metadata are unnecessary here.

## Shared execution contract

Required inputs: task, approved scope when significant, target branch/ref, acceptance criteria,
relevant contract sections and current Git status. Missing essential evidence is an unresolved
question, not permission to invent requirements. Carry forward approvals already given.

1. Inspect existing implementation, relevant docs and tests; identify affected boundaries.
2. Plan proportionally; obtain approval only where scope or risk requires it. Work on an isolated
   branch, with separate worktrees for concurrent code changes.
3. Execute the applicable procedure below, retaining failures and uncertainty.
4. Validate observable behavior and relevant failure paths using TESTING.md. Capture actual
   command exit status, counts, skips and warnings; never imply live acceptance from fixtures.
5. Report the result, evidence, changed files, limitations and next required human action.

Stop dependent work for an unresolved contract conflict, missing necessary authorization,
uncertain destructive write or inaccessible evidence essential to the claim. Continue independent
authorized work. Never weaken tests/security checks to finish. No skill authorizes deployment,
credentials, remote settings, commit, push, PR creation or merge. Qualified human review is required
for security-critical code. See SECURITY.md and DEFINITION_OF_DONE.md.

## Feature planning

Use `feature-planning` for a significant feature or cross-boundary change. Inspect affected
readers/writers, grants, saved schemas and existing reusable infrastructure. Use
[feature-template.md](features/feature-template.md); distinguish verified requirements from
proposals, cover failure/migration/rollback, and split functional changes from infrastructure.
Output a bounded spec, acceptance criteria and sequenced plan. Validate every architectural
claim against code/contract. Stop implementation until the significant plan is approved.

## Feature implementation

Use `feature-implementation` with an approved spec/plan and acceptance criteria. Inspect the
baseline, isolate the branch/worktree, reuse existing components and make the smallest changes.
Write relevant behavioral regressions; preserve schemas, fixed bindings and native permissions.
Run applicable local checks, request independent review, resolve confirmed findings and update
docs. Output a reviewable diff and evidence. Stop for new architecture/security behavior or
functional scope beyond approval. Do not commit/push/PR/merge unless separately authorized.

## Critical code review

Use `critical-code-review` with a target ref, final diff, requirements and check evidence.
Review in a fresh agent context or separate session where supported; concurrent reviewers are
read-only. Inspect callers and failure paths, not just changed lines. Check correctness,
architecture, grants/input validation, races, cleanup, error disclosure, performance, duplication,
complexity, dependencies, missing tests and compatibility. Reproduce material suspicions when
safe; classify unproven concerns separately.

Output Critical/High/Medium/Low findings with file:line, evidence, impact and correction; report
no actionable findings when appropriate. Validate line references against the actual diff.
Critical/High findings block merge unless resolved or explicitly accepted by an authorized human.
Security-critical changes require qualified human review. Never treat an AI approval as a gate.

## Security review

Use `security-review` for an explicit audit or security-sensitive change. Trace entry points,
caller identity, tenant/source grants, input bounds, secrets, logs, error responses and network
exposure through real code. Inspect both proxy and frontend where applicable; frontend guards
alone do not prove authorization. Run offline signature checks and dependency audit as applicable.
Output evidence-backed risks and remediation, distinguishing source, fixtures and deployment.
Stop live probing or security changes without authorization; do not publish sensitive evidence.

## Test development

Use `test-development` with acceptance criteria and the relevant observable behavior. Choose
existing Node contracts or Angular HTTP/interaction tests. Cover the regression and realistic
failure/cancellation/denial cases. Prefer stable fixtures and real affected controllers; do not
assert implementation text merely to inflate counts. Run focused tests, then relevant aggregate
checks. Output tests and execution evidence. Stop if the expected behavior is an unresolved
product decision; a failing test is not authorization to alter production behavior.

## Regression testing

Use `regression-testing` with changed components and a known baseline. Map risks to existing
suites, run `npm run check`, compare warnings/failures and run target-ref formatting. Identify
simulator skips, prepared proxy fixtures and live-service gates separately. Output a PASS/FAIL/
NOT VERIFIED/NOT APPLICABLE matrix with commands and limits. Do not run live writers, simulator
publishing or native calculation provisioning without explicit authorization.

## Performance analysis

Use `performance-analysis` for a demonstrated performance question. Establish a repeatable
scenario and baseline, measure build budgets or bounded read/subscription/render behavior, and
compare equivalent conditions. Check cancellation, teardown, fanout and sample limits against
the contract. Output measurements, environment, limitations and proposed minimal remediation.
Do not infer fleet capacity from bundle sizes or run production load tests without approval.

## Architecture compliance

Use `architecture-compliance` with the proposed/final diff and affected contract sections.
Trace data ownership, source resolution, native grants/Contains, calculation placement,
historian boundaries and schema compatibility. Read current proxy source before proposing
extensions; do not equate old patch files with current upstream or running-service evidence.
Output a conformance matrix and specific conflicts. Stop conflicting implementation for human
decision; document approved revisions without silently rewriting architectural history.

## Dependency review

Use `dependency-review` for a manifest/lockfile change or explicit audit. Compare exact resolved
graphs, runtime vs development scope, supported Node/TypeScript peers, install hooks, licenses,
maintenance and advisories. Run `npm ci`, applicable tests/build and `npm run audit:dependencies`
when registry access is authorized. Output added/changed packages, advisory evidence and residual
risk. Do not use `npm audit fix --force`, major upgrades or new external services without approval.
Stop incompatible/unsupported changes; audit failure must remain visible until remediated or
explicitly accepted for merge by an authorized human.

## Documentation maintenance

Use `documentation-maintenance` when durable behavior, requirements or workflow evidence changes.
Read current source and the linked authority, update the owning document and its index, and retain
dated historical evidence. Label implemented, required, proposed and unverified statements. Run
repository/link validation and changed-file formatting. Output updated documents and evidence;
stop unsupported factual claims rather than converting assumptions into current architecture.

## Pull request preparation

Use `pull-request-preparation` with approved scope, target ref, final diff and check/review evidence.
Inspect Git status, reconcile acceptance criteria and fill `.github/pull_request_template.md` with
actual outcomes, risks and rollback. Output a proposed title/body locally. Stop external PR
creation, commit or push until authorized; request human acceptance of unresolved blocking findings.

## Release preparation

Use `release-preparation` with an explicitly identified candidate, acceptance criteria, deployment
evidence and rollback/recovery procedure. Review check/review status, known advisories, native
service versions, compatible readers and migration order. Verify operational gates (restart,
midnight, backups, source isolation) only with authorization and real evidence. Output a release
checklist and readiness decision, keeping unknown gates visible. Stop publication/deployment or
merge without approval; local green tests never establish production readiness.

## Daily development loop

Inspect status and the relevant contracts → agree criteria/plan for significant work → isolate a
branch → implement and test → run local checks → independent review → resolve findings → update
documentation → present evidence → obtain authorization for commit/push/PR → verify remote gates →
explicit human merge authorization → merge only when branch requirements are satisfied → safely
update local main if authorized → verify main's post-merge checks. Follow the current task's
limits; a task prohibiting publication ends with the reviewed diff uncommitted.
