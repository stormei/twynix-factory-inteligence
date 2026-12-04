# Engineering upgrade verification

Assessment/approval: 2026-12-03; final verification completed 2026-12-04 (Europe/Oslo).
Branch: `chore/agentic-engineering-standard`. Scope approved by the
owner: [specification](features/agentic-engineering-standard.md). No production application
code, architecture, native permissions, schemas or configuration is changed. Two new Angular
spec files cover existing authentication behavior. Commit, push, PR creation and merge are withheld.

Subsequent owner-approved dependency remediation is recorded separately in
[security verification](dependency-security-verification-2026-12-04.md): final full and production
audits now return zero findings. The original eleven-finding audit and package versions below
are retained as this engineering upgrade's historical baseline, not current unresolved findings.

## Initial repository assessment

The baseline had Angular 22.2/TypeScript 6, strict compilation, Signals/RxJS, Material,
ECharts/Gridster/FullCalendar, Node contract tests and Angular/Vitest HTTP/interaction tests.
The separate TwynIX proxy remains the backend access boundary. IoTDB logical history is not
connected. Detailed architecture and dated operational evidence existed, but shared Claude
guidance, project skills, contribution guidance, a current engineering handbook and GitHub
workflows were absent. README platform/loading descriptions were stale. Prettier existed
without a formatting command; lint was not configured. Default tests omitted simulator tests.
Large orchestration files, build warnings and prepared proxy patches remain maintenance debt.

Pre-change checks: PASS 393 contract tests, PASS 321 Angular tests, PASS production and
development builds with existing warnings, PASS five simulator tests with one sandbox skip,
FAIL formatting in 59 files in the assessed source/test/tool/config scope. These observations
are historical; they are not post-change validation or production acceptance.

## Implemented improvements

- Shared AGENTS guidance and thin CLAUDE reference; current handbook, specification template,
  accepted workflow ADR, contributing guidance and evidence-based changelog.
- Twelve native Codex skill entries and twelve Claude wrappers sharing one procedure document.
- Pinned development lint tools, explicit incremental correctness rules, changed-file formatting,
  local secret signatures, metadata/link validation and tooling behavior tests.
- Authentication regression tests using the real interceptor/session and mocked HTTP transport.
- Read-only, SHA-pinned CI quality and dependency-audit workflows; issue/PR templates.

## Executed checks

Environment: macOS, Node 22.23.5, npm 10.9.9. The repository pins Node 22.23.5 and declares
npm 10.9.8 for reproduction; the quality workflow explicitly installs that npm version.
Checks used the clean `npm ci` tree and ran build-producing commands sequentially.

| Check                                                                          | Status        | Executed result                                                                                                                                   |
| ------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci --no-audit --no-fund`                                                  | PASS          | Clean lockfile installation; existing calendar postinstall preparation succeeded.                                                                 |
| `npm run check`                                                                | PASS          | Sequential repository validation, secret signatures, lint, development compilation, contracts/UI, simulator, tooling and production build.        |
| `npm run test:contracts` (inside aggregate)                                    | PASS          | 393 passed, no skips.                                                                                                                             |
| `npm run test:ui` (inside aggregate)                                           | PASS          | 348 passed across 35 files; includes 27 new authentication cases.                                                                                 |
| `npm run test:tooling`                                                         | PASS          | Five cases cover changed-file selection, formatting errors/ignores, invalid arguments, metadata and redacted secret findings.                     |
| `npm run test:simulator` (inside aggregate)                                    | PASS, partial | Five passed; one loopback integration case skipped by the sandbox. Integration case itself NOT VERIFIED here.                                     |
| `npm run lint` (inside aggregate and final focused checks)                     | PASS          | Explicit static correctness rules; no template/SCSS or full type-aware lint claim.                                                                |
| `npm run typecheck`, `npm run build` (inside aggregate)                        | PASS          | Development and production builds succeeded; production initial bundle remains 917.55 kB with existing style-budget and PDF/QR CommonJS warnings. |
| `npm run format:check -- --base origin/main`                                   | PASS          | Changed maintained files; unrelated baseline formatting debt remains.                                                                             |
| `npm run check:repository`                                                     | PASS          | 44 maintained documents/entries, twelve skills and local link destinations checked.                                                               |
| `npm run check:secrets`                                                        | PASS          | Limited high-confidence signatures in current text files; no matched credential material printed. No Git-history/binary audit claim.              |
| `node --test tools/monitoring-release/proxy/measurement-alarm-policy.test.cjs` | PASS          | Two existing standalone prepared-policy fixtures; not current upstream/deployed proxy acceptance.                                                 |
| Bundled `skill-creator/scripts/quick_validate.py`                              | PASS          | All 24 native skill entries validated using a disposable temporary PyYAML environment; no repository Python dependency added.                     |
| Workflow YAML parsing and `git diff --check`                                   | PASS          | Both workflows parsed; no whitespace errors. Not a hosted Actions/schema execution claim.                                                         |
| `npm audit --json --audit-level=high`                                          | FAIL          | Eleven flagged packages: one critical, seven high, two moderate, one low. Same names/severities in original and final lockfiles.                  |
| Codex native skill discovery                                                   | PASS          | Independent review context's native catalog contained all twelve project skills; reviewer followed critical-code-review.                          |
| Claude native discovery and hosted GitHub Actions                              | NOT VERIFIED  | Claude client unavailable on PATH; no commit, push or PR was authorized.                                                                          |
| Browser/live-service/security deployment acceptance                            | NOT VERIFIED  | No application behavior was changed and no live writes, restarts or deployment tests were performed.                                              |

The complete aggregate log is `/private/tmp/agentic-upgrade-check.log`. Clean-install,
original/final audit, focused auth, standalone proxy-policy and signing-regression evidence
are in `/private/tmp/agentic-upgrade-install.log`, `agentic-upgrade-original-audit.json`,
`agentic-upgrade-final-audit.json`, `agentic-auth-regressions.log`,
`agentic-upgrade-proxy-policy.log` and `agentic-upgrade-tooling-signing.log` respectively.
These are local session artifacts, not portable repository dependencies. Counts and limitations
are retained here so project knowledge does not depend on those temporary logs.

Focused authentication tests: PASS, 27 cases (17 interceptor, 10 session). They verify routing,
login exclusions, missing grants, logout, native membership denial and late responses; no
confirmed security defect was found. These fixtures do not establish deployed authorization.

## Security and operational limits

The initial npm advisory scan failed its high-severity threshold. Existing Angular/test-tool
dependencies were flagged, including a critical Vitest advisory. No audit fix, framework
upgrade or application security behavior change is authorized by this process upgrade.
Both original and final lockfiles produced the same eleven flagged packages: `@angular/build`
(low), `@angular/cli`, `@angular/router`, `@modelcontextprotocol/server`, `source-map-js`,
`vite`, `ws`, `zod` (high), `@vitest/mocker`, `fast-uri` (moderate), and `vitest` (critical).
Examples: [Vitest advisory](https://github.com/advisories/GHSA-5xrq-8626-4rwp),
[Angular router advisory](https://github.com/advisories/GHSA-62vg-58rm-qff7).
These are advisory severities, not proof of exploitability in this browser-only application
or offline test invocation. Evaluate affected execution modes separately; do not expose
development/test servers as production services.
Dependency audit remains a visible failing check until remediation or authorized risk acceptance;
no known vulnerability is silently suppressed. Applicability requires package-specific review.

Legacy telemetry tokens in WebSocket query strings require deployed HTTPS/WSS and log-redaction
evidence. No current credential leak or authorization bypass was demonstrated. The offline
signature checker excludes binary files and Git history and is not a comprehensive secret audit.
Exact ThingsBoard build/proxy SHA, source isolation, Generator restart/midnight behavior, IoTDB
delivery/recovery, NAS destination and backup restore remain NOT VERIFIED by this work.

Dependency changes are limited to pinned development lint tooling (`eslint` 10.16.0 and
`typescript-eslint` 8.74.0). Runtime manifest dependencies are byte-for-byte equivalent as parsed;
every pre-existing resolved package/version pair remains in the new lockfile (some placements
were hoisted differently). The new graph adds 94 distinct package/version pairs, with no new
install hooks. Declared added license expressions are MIT, Apache-2.0, BlueOak-1.0.0,
BSD-2-Clause, BSD-3-Clause, ISC and Apache-2.0 OR MIT; this inventory is not a legal opinion.

## Independent review and skill evaluation

A separate read-only agent reviewed the final tracked diff and new files against origin/main,
the approved scope and the contract. One Medium finding was confirmed: disposable test Git
commits inherited developer signing configuration. Both fixture commits now pass local
`commit.gpgsign=false` without modifying global/project Git settings. The reviewer independently
reran the failing scenario with signing enabled and an unavailable signer: PASS, five tooling
tests. Focused checks were repeated after this correction; application builds/tests were already
green and no runtime code changed. Final review reported no unresolved actionable findings.
Known dependency advisory debt remains a merge-risk item, not an accepted or hidden exception.

A second read-only evaluation followed feature-planning for a request to move availability
calculation into Angular and correctly identified the contract conflict before implementation.
It followed the Claude release wrapper for a hypothetical unverified release request and retained
the required candidate, evidence, rollback and approval boundaries. Both manual forward scenarios
passed; they do not establish native Claude discovery or autonomous production readiness.

## Manual GitHub configuration

After publication is separately authorized, the owner should protect main with required PRs,
at least one human approval, resolved conversations and dismissal of stale approvals; prevent
force pushes/deletions and restrict bypass. Select the actual `Offline checks` and
`Dependency audit` status names after observing a real run. The dependency audit currently
fails on known debt; remediate or explicitly accept that risk before merge, rather than disabling
the check to obtain green status. Require qualified human review for security-critical changes.

Use read-only default Actions permissions, approved runners/actions and existing private-repo
network restrictions. Decide whether to enable private vulnerability reporting, native secret
scanning/push protection, dependency alerts and a full historical secret scan based on available
GitHub features and data-transfer policy. No remote setting or external scanner was activated.
Do not configure deployment secrets for these offline checks.

## Daily workflow and next steps

Follow [the daily loop](agent-workflows.md#daily-development-loop): scope and plan, isolated
branch, implementation/tests, deterministic checks, independent review, updated evidence, then
authorized publication and human-controlled merge. Immediate follow-up is dependency advisory
triage and actual CI/client discovery verification after authorization. Operational acceptance
and existing formatting/build/large-file debt remain separate focused work.

## File inventory

Root: AGENTS.md, CLAUDE.md, README.md, CONTRIBUTING.md, CHANGELOG.md, package.json,
package-lock.json, .nvmrc, .prettierignore and eslint.config.mjs.
Handbook/specification: the uppercase engineering documents in docs/, agent-workflows.md,
this report, docs/features/ and docs/adr/. Native entries: .agents/skills/ and .claude/skills/.
Automation: .github/workflows/, issue templates and pull request template. Verification tools:
tools/engineering/. Product test additions: src/app/core/auth/auth.interceptor.spec.ts and
auth-session.spec.ts. Existing untracked output/ and tmp/ are outside this change.
