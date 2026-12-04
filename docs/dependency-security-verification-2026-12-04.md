# Dependency security remediation verification

Date: 2026-12-04 (Europe/Oslo). Branch: `chore/agentic-engineering-standard`.
The owner approved the [remediation plan](features/dependency-security-remediation.md), registry
data transfer, implementation, tests and independent review. Commit, push, PR creation and merge
remain prohibited and were not performed. This is local verification, not production acceptance.

## Implemented dependency updates

| Group                                                                   | Before                              | Installed                            |
| ----------------------------------------------------------------------- | ----------------------------------- | ------------------------------------ |
| Angular common/compiler/core/forms/platform-browser/router/compiler-cli | 22.2.0                              | 22.2.5, exact direct pins            |
| Angular CLI/build                                                       | 22.2.0                              | 22.2.5, exact direct pins            |
| Vitest and matching internal packages                                   | 4.0.18                              | 4.1.12, exact direct Vitest pin      |
| Vite                                                                    | 8.3.0 (builder), 7.3.8 (test chain) | 8.3.5, deduplicated compatible chain |
| MCP server/core                                                         | 2.0.0                               | 2.3.1                                |
| Zod                                                                     | 4.6.5                               | 4.6.6                                |
| ws                                                                      | 8.22.2                              | 8.23.1                               |
| source-map-js                                                           | 1.2.1                               | 1.3.0                                |
| fast-uri                                                                | 3.1.8                               | 3.1.9                                |

Material/CDK 22.2.0, FullCalendar 7.1.0 and its compatibility patch, PDF tooling, lint tools,
TypeScript and Node/npm declarations remain unchanged. No overrides, new direct dependencies,
security exclusions or forced/legacy peer flags were introduced. All existing native types,
permissions, telemetry/calculation placement, schemas, routes and application source are unchanged.

New/changed transitive packages have MIT, Apache-2.0 or BSD-3-Clause license declarations and no
new install-script flags. Existing hooks remain. New optional WASM metadata includes upstream-pinned
@emnapi 2.0.0-alpha.3 dependencies; these are not manual overrides. Actual cross-platform fallback
execution remains unverified. This license inventory is not a legal certification.

## Preservation and resolution procedure

The complete current tracked/untracked project state was copied to a disposable test directory,
excluding Git metadata, ignored credentials and generated/user output directories. Manifest copies
and hashes for all 839 included files were preserved. No baseline commit was created. A worktree
from HEAD alone would have omitted the existing uncommitted engineering upgrade.

Vitest-only update attempts failed inside npm 10.9.9 and declared npm 10.9.8 with an Arborist
`edgesOut` null dereference. Lock-only retry did not fix it. Angular-first and combined updates
then encountered stale locked peer-set ERESOLVE failures; prefer-dedupe did not resolve those.
The actual peer declarations did not demonstrate an incompatible approved version set.
[Upstream npm issue](https://github.com/npm/cli/issues/9787) documents a similar optional-peer
failure; it is supporting evidence, not proof of the exact cause here.

Recovery stayed inside the disposable candidate: preserve the whole lockfile, remove only 23
outdated resolution records for the targeted Angular/Vitest group, and let normal npm resolution
regenerate their metadata/integrities. A temporary npm 11.21.1 resolver was used for this operation.
It emitted an **EBADENGINE warning** because the project declares npm <11; that declaration was
not changed. Global npm was not replaced. No `--force`, `--legacy-peer-deps`, omitted-peer workaround,
full lockfile deletion or hand-authored package integrity was used.

The resulting Angular/Vitest graph clean-installed with the declared npm 10.9.8 and passed 27
focused auth tests and all 348 Angular tests. The remaining ws/fast-uri leaves were then refreshed
selectively with npm 10.9.8; source-map-js and Zod had already been upgraded through their parents.
The complete candidate passed another npm 10.9.8 clean install, peer inventory and both audits.
Only then were its two manifest files transferred to the original project after checksum guards.
The original project also passed npm 10.9.8 clean installation and the full checks below.

Scripts, engine ranges and `packageManager: npm@10.9.8` are unchanged. This procedure proves locked
installation under supported npm 10.9.8, not that future dependency resolution avoids the npm 10 bug.

## Full npm audit

Command: `npm audit --registry=https://registry.npmjs.org/ --json --audit-level=high --fetch-retries=0 --fetch-timeout=20000`.

**PASS**, exit 0. Critical 0, high 0, moderate 0, low 0, info 0. Baseline: eleven package entries
(one critical, seven high, two moderate, one low). No findings were suppressed or accepted away.
Executed on both candidate and final installed project. Local final raw evidence:
`/private/tmp/twynix-security-final-audit-full.json`.

## Production-subset npm audit

Command: `npm audit --registry=https://registry.npmjs.org/ --omit=dev --json --audit-level=high --fetch-retries=0 --fetch-timeout=20000`.

**PASS**, exit 0. Zero findings at all severities. Baseline: two high package entries,
Angular Router and Zod. Executed on both candidate and final installed project. Local evidence:
`/private/tmp/twynix-security-final-audit-production.json`.

These results describe npm's returned advisory data for the dated graph. They do not prove the
absence of unknown vulnerabilities, deployment errors or issues in the separate TwynIX service.

## Tests and local checks

Environment: Node 22.23.5, declared npm 10.9.8 for clean installation; host npm 10.9.9 runs scripts.
Build-producing commands ran sequentially. No test expectations or check thresholds were changed.

| Check                                        | Status        | Actual result                                                                                                                                                                                                        |
| -------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci` via temporary npm 10.9.8 CLI        | PASS          | Clean installation in candidate and original; FullCalendar postinstall patch succeeded.                                                                                                                              |
| `npm ls --all`                               | PASS          | Final candidate/project inventories have no invalid/extraneous peer errors.                                                                                                                                          |
| Focused Angular auth tests                   | PASS          | 27 passed on updated candidate. An earlier 27-pass run was on the old baseline and was not used to claim candidate success.                                                                                          |
| `npm run check`                              | PASS          | Repository metadata/links, limited secret signatures, lint, development compilation, contracts/UI, simulator, tooling and production build.                                                                          |
| Contract tests                               | PASS          | 393 passed, zero skips.                                                                                                                                                                                              |
| Angular tests                                | PASS          | 348 passed across 35 files, including auth/navigation/calendar/report/draft/realtime-related regressions.                                                                                                            |
| Engineering tooling                          | PASS          | Five passed.                                                                                                                                                                                                         |
| Simulator                                    | PASS, partial | Five passed; one loopback integration case skipped because of sandbox restrictions. That case remains NOT VERIFIED here.                                                                                             |
| Standalone prepared proxy policy fixtures    | PASS          | Two passed; not deployed proxy acceptance.                                                                                                                                                                           |
| Production/development builds                | PASS          | Production initial bundle 918.85 kB vs baseline 917.55 kB (+1.30 kB); estimated transfer 206.96 vs 206.89 kB. Existing warning categories remain: initial/style budgets and PDF/QR CommonJS. No budget was loosened. |
| Changed-file formatting and repository links | PASS          | Checks executed for the maintained changes; historical formatting debt remains.                                                                                                                                      |

Complete aggregate evidence: `/private/tmp/twynix-security-final-check.log`; install/peer evidence:
`/private/tmp/twynix-security-final-install.log` and `twynix-security-final-peers.log`.
Temporary logs are session artifacts; durable results/limits are retained here.

## Browser smoke check

**PASS, limited:** served the actual updated production bundle using a temporary static server
bound only to 127.0.0.1. In the in-app browser, verified boot/redirect to sign-in, branded login
form, client-side navigation to Connection settings, Material Routing popup open/Escape dismissal,
unchanged default selection and disabled Save with No changes. Captured error/warning console list
was empty. No credential was entered, no Test connection/Save action was invoked, and no native
service request/write was deliberately initiated. The tab and local server were closed afterwards.

**NOT VERIFIED:** authenticated ThingsBoard sign-in, live dashboards/reports, calendar UI and PDF
preview in an authenticated browser, native source/grant enforcement, restart/finalization and fleet
acceptance. Automated HTTP/rendering regressions and builds cover affected code locally but do
not replace those deployed checks. No production-readiness claim follows from this update.

## Independent review and remaining limits

A separate read-only reviewer compared the final manifests/lockfile with the saved uncommitted
baseline, checked exact peers, registry/integrity preservation, licenses, scripts, optional native
metadata and candidate audit evidence. **No actionable findings.** The reviewer required disclosure
of temporary npm 11 warning and targeted regeneration; both are recorded above. Current manifests
match the tested candidate. No production application source changed.

The closing independent documentation review also checked the final project audit files and
aggregate log, exact bundle/test counts, manifest hashes and all 664 preserved source/test/tool
files against the baseline; it reported no actionable findings. Final transitive inventory adds
58 distinct package/version pairs and removes 77 old pairs; no new install-script flag was found.

Hosted GitHub execution and branch protection, cross-platform native fallback behavior and
deployment acceptance remain NOT VERIFIED. Native scans/controls were not weakened. Retain the
audit workflow as a real failing gate if new advisories appear; run remote checks when publication
is separately authorized. No commit, push, PR, merge, deployment or production configuration change.
