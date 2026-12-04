# Testing and verification

Tests should protect observable behavior and failure cases, especially native grants, source isolation, saved data, bounded history, reporting validity and draft recovery. Coverage totals alone are not acceptance. Keep the existing test locations; no parallel empty `tests/` tree is needed.

## Local commands and scope

| Command                      | What it verifies                                                                             | Limits                                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:contracts`     | Strict compilation of selected model/core modules and Node tests in `test/`                  | Mixes behavioral contracts and some source/structure assertions; not a deployed API contract test. Writes compiled modules to `dist/`. |
| `npm run test:ui`            | Angular CLI/Vitest/jsdom component, routing, HTTP and interaction tests                      | Fixtures and HTTP mocks do not prove native server authorization or visual browser behavior. Runs the calendar preparation hook.       |
| `npm test`                   | Contract suite followed by UI suite                                                          | Does not include every separate tool or live-service suite.                                                                            |
| `npm run test:simulator`     | Simulator unit tests and local mock ThingsBoard integration                                  | Loopback listener restrictions can skip the integration case; report the skip. Never publishes to real equipment/services.             |
| `npm run test:tooling`       | Engineering-check tool behavior                                                              | Tests tooling decisions, not product runtime.                                                                                          |
| `npm run check:secrets`      | Offline high-confidence private-key/GitHub-token/AWS-key-ID signatures in current text files | Not a full secret scanner; no Git history or binary content scan. Never prints matched secret values.                                  |
| `npm run audit:dependencies` | npm registry vulnerability audit with high-severity failure threshold                        | Network-dependent; evaluate findings and unavailable registry access explicitly.                                                       |
| `npm run check:repository`   | Shared instruction, documentation and native skill metadata/reference checks                 | Does not establish agent reasoning quality or Claude runtime compatibility.                                                            |
| `npm run typecheck`          | Angular development compilation                                                              | Existing script is a build, not a standalone no-output TypeScript command.                                                             |
| `npm run build`              | Production build and configured budgets                                                      | Existing warnings remain visible. Does not establish production readiness.                                                             |
| `npm run lint`               | Configured static checks                                                                     | Coverage is defined by the committed config; compilation, review and tests remain required.                                            |
| `npm run format:check`       | Changed-file formatting                                                                      | Existing full-tree drift is recorded separately; CI supplies the PR base.                                                              |
| `npm run check`              | Aggregate supported offline checks                                                           | Run changed-file formatting separately as documented; live tests require explicit scope and prerequisites.                             |

For PR formatting, use `npm run format:check -- --base origin/main`, replacing the target ref as appropriate. An invalid/missing base must fail rather than silently check no files. The default includes working-tree changes and untracked supported files; generated/media paths are excluded by `.prettierignore`.

Run build-producing commands sequentially within a checkout. They share output directories. Use `npm ci` and the committed lockfile to reproduce the environment; a pass using existing `node_modules` does not prove a clean install.

## Baseline and status reporting

The pre-change assessment on 2026-12-03 found **393 contract tests** and **321 UI tests** passing. Production and development builds passed; the initial production bundle was 917.55 kB with existing bundle/style/CommonJS warnings. Simulator tests passed five cases with one sandbox loopback skip. Formatting the checked source/test/tool/config scope failed for 59 files. These are historical baseline observations, not the post-change totals.

The latest executed results, commands, evidence and known failures are maintained in [engineering-upgrade-verification.md](engineering-upgrade-verification.md). Use PASS, FAIL, NOT VERIFIED and NOT APPLICABLE. Include skips, warnings, environment restrictions and exact tested scope. Do not change expectations or disable tests to achieve a pass.

## Choosing meaningful coverage

For a bug, first reproduce its observable failure where practical, then cover the corrected path and relevant boundary/failure cases. For significant features, derive cases from the approved specification. Test the real transport/controller boundary where it matters rather than replacing the code under review with a mock. Avoid tests that merely echo implementation text or inflate coverage.

Prioritize token routing/session changes, denied native grants, inaccessible explicit assets/sources, saved-data preservation, stale/out-of-order observations, truncation, partial/uncertain writes, retry conflicts and teardown. Keep production telemetry and credentials out of fixtures. Use fixed or intentionally controlled clocks/timezones where needed; do not alter the host clock.

## Separate acceptance suites

- **Prepared proxy fixtures:** inspect the package/module prerequisites and exact upstream baseline before running tests under `tools/operator-reasons/proxy/`, `tools/viewer-workspace/proxy/` or `tools/monitoring-release/proxy/`. They test prepared extensions, not deployed service behavior. The release policy fixture can be run as documented in [release operations](../tools/monitoring-release/README.md).
- **Native script-engine fixtures:** existing availability/downtime helpers call the configured ThingsBoard service and require separately authorized target credentials. A successful fixed TBEL test does not prove scheduled Generator execution, process restart, finalization or delivery.
- **Browser/E2E and visual acceptance:** no dedicated browser E2E/visual-regression runner was established by the initial assessment. Validate affected workflows in an authorized browser session where needed, including keyboard/focus, responsive layouts, themes and error recovery. Record unavailable access as NOT VERIFIED.
- **Performance/resource acceptance:** existing history/concurrency limits and build budgets provide guardrails, not fleet/load or memory-leak benchmarks. Significant affected work needs a bounded reproducible scenario and before/after evidence. Avoid production load tests without approval.
- **Deployment/recovery:** verify actual native allow/deny behavior, exact deployed versions, TLS/log redaction, process restart, historian outage catch-up and backup restore separately. See [roadmap](ROADMAP.md).

No mandatory live-data test belongs in the ordinary offline CI gate. Keep remote writes and controlled service restarts explicitly authorized and isolated from operational monitoring.
