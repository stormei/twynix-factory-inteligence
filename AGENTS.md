# Project development instructions

Read `MASTER_PROMPT.md` in full before planning, implementing, or reviewing project changes. It is the project's master implementation prompt and architecture contract for the white-labelable machine-monitoring application, currently branded for Brunvoll. Apply its requirements to all development in this repository. The approved 2026-10-06 focused direction are in `docs/twynix-monitoring-concept.md`.

Read `UX_DESIGN_AUTHORITY.md` in full before designing, implementing, or reviewing UX/UI changes. It is the project’s master UX instruction. Apply it alongside `MASTER_PROMPT.md` and the shared design rules in `docs/product-design.md`; retain the architecture, permissions, and operational constraints defined by the master contract.

Preserve the existing ThingsBoard and TwynIX architecture. Inspect existing code and reuse working infrastructure before introducing implementations. Keep scope focused on machine availability for small machining workshops. TwynIX Studio remains separate; pause new SVG/HMI migration, generic twin-platform expansion and new presentation database work. Use native FACTORY/AREA/MACHINE assets and Contains relations for the approved optional Site → nested Areas → Machines hierarchy. Preserve existing native types, schemas, routes and saved data until a versioned migration is tested. Do not introduce equipment commands/RPC, a parallel twin/runtime model, full OEE, performance or quality calculations. Keep branding configurable and separate from feature behavior.

The current user-selected targets are ThingsBoard 4.4 (exact deployed patch/build unverified) and Apache IoTDB 2.x. Earlier compatibility evidence targets ThingsBoard CE 4.3.1.5. The approved availability exception uses a dedicated Generator/TBEL Rule Chain; state normalization remains in Calculated Fields. Use the existing Angular application in this repository (Angular 22.2) and reuse [stormei/twynix-proxy](https://github.com/stormei/twynix-proxy.git) for backend access. Do not introduce a parallel backend or infer industrial state in Angular.

For backend/proxy work, assess and reuse [stormei/twynix-proxy](https://github.com/stormei/twynix-proxy.git) where possible. Read `docs/twynix-reuse.md` for the inspected revision, reuse points, and remaining integration gaps. Inspect the current repository revision before implementing extensions; source inspection does not establish live-service compatibility.

If a requested change conflicts with the contract, identify the conflict explicitly rather than silently changing the architecture. Follow explicit user revisions and keep the master contract consistent with approved architectural changes.

## Engineering workflow

This file is the shared instruction entry point for Codex and Claude Code. `CLAUDE.md`
references it; tool-specific skills must not introduce a second architecture contract.
The latest explicitly approved revisions in the master contract govern conflicting historical
descriptions. Do not discard that history or document a proposal as implemented.

- Inspect `git status`, relevant implementations and tests before editing. Preserve unrelated
  changes. Use an isolated branch; concurrent code-writing tasks require separate worktrees.
- For significant features, use [the specification process](docs/features/README.md), establish
  acceptance criteria and obtain an approved plan. Trivial fixes need only a short plan.
  Existing approval covers its stated scope; do not repeatedly request routine permissions.
- Reuse standalone Angular components, Signals/RxJS, native ThingsBoard APIs and current typed
  model boundaries. Follow [STYLE_GUIDE](docs/STYLE_GUIDE.md) for naming, errors, logging and
  subscription cleanup. Do not hide failures, infer industrial results or weaken native grants.
- Avoid unrelated refactoring, speculative features, unnecessary dependencies and major upgrades.
  Lock dependency changes and review install hooks, licenses, advisories and compatibility.
  Preserve saved schemas/routes until a versioned migration is approved and tested.
- Keep credentials out of code, fixtures, browser storage and logs. Use sanitized diagnostics;
  retain source timestamps, bounded queries, cancellation and honest partial-write recovery.
  See [SECURITY](docs/SECURITY.md) and [ARCHITECTURE](docs/ARCHITECTURE.md).
- Add behavioral regression tests for meaningful risks. Never fabricate evidence, alter expected
  results merely to pass, disable checks, or conceal skipped/failing tests. Use
  [TESTING](docs/TESTING.md); run `npm run check` and `npm run format:check` for applicable work.
  In CI or before handoff of committed work, supply the target ref to formatting:
  `npm run format:check -- --base origin/main`. Record unavailable checks as NOT VERIFIED.
- Review the final diff against requirements in a separate agent context/session when available.
  Follow [review procedures](docs/agent-workflows.md#critical-code-review). Resolve Critical/High
  findings or obtain explicit authorized acceptance before merge; security-critical code also
  requires qualified human review. AI review never replaces deterministic checks.
- Follow the [solo workflow and active main protection](docs/DEVELOPMENT.md#solo-workflow-and-main-protection).
  A PR and both GitHub Actions checks are mandatory; zero required GitHub reviews permits solo
  work but does not authorize an agent to merge. Obtain explicit human merge authorization and
  verify current checks and branch protection; do not bypass failing checks or change protection
  without separate authorization.
- Keep repository knowledge current using [DEVELOPMENT](docs/DEVELOPMENT.md) and the
  [Definition of Done](docs/DEFINITION_OF_DONE.md). Report PASS, FAIL, NOT VERIFIED or
  NOT APPLICABLE with commands, results, warnings and practical limits.

Request human approval for significant architecture/permission/schema changes, destructive
operations, production configuration/deployment, remote security settings and merges. Do not
rewrite history, force-push, discard changes or delete branches without authorization. Commit,
push and PR creation require task authorization; never push directly to main without explicit
authorization, and explicit permission does not itself bypass active branch protection. Follow
the current task's publication limits; previous task approvals do not authorize new work. A skill
or plan cannot grant permission to perform external actions.

Native project skills live in `.agents/skills/`; `.claude/skills/` contains thin entry points to
the same procedures. See [agent workflows](docs/agent-workflows.md) for invocation and the
recommended daily loop. Keep deterministic checks in scripts, not duplicate agent checklists.
