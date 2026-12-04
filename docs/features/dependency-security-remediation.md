# Dependency security remediation

Status: **Approved and implemented; locally verified 2026-12-04** (Europe/Oslo).
The owner approved implementation, tests, both npm audits and independent review after approving
the registry data transfer. Commit, push, PR creation and merge remain prohibited.
See [final verification](../dependency-security-verification-2026-12-04.md) for the installed
versions, zero-finding audit results, resolver workaround and acceptance limits. The assessment
and failed baseline scans below are preserved as historical evidence, not current findings.

## Objective, value and boundaries

Remove the identified vulnerable dependency versions through small compatible updates while
preserving the ThingsBoard/TwynIX architecture, Angular 22.2, TypeScript 6, native authorization,
saved data, dashboards, reports and operational calculations. Protect developer/CI environments
as well as the shipped browser application. No framework replacement, major upgrade of a direct dependency, application
refactor, new service, production configuration change or live-service write is proposed.

The [master contract](../../MASTER_PROMPT.md), [dependency procedure](../agent-workflows.md#dependency-review)
and [security procedure](../agent-workflows.md#security-review) remain authoritative.

## Pre-remediation assessment and limitations

- Starting branch: `chore/agentic-engineering-standard`, with the engineering upgrade still
  uncommitted. Preserve that entire working state, including new files and authentication tests.
- Baseline package-lock SHA-256 before remediation: `551ca9458320224197126dc50ab6db0354b8b0e4c4d0ebe1898c01cc62bdf4bc`.
- The fresh full audit on 2026-12-04 confirms eleven flagged package entries:
  one critical, seven high, two moderate, one low. These are package entries, not eleven unique
  independent attack paths; CLI/build inherit findings from their transitive dependencies.
- PASS: `npm ls` and local manifest/lockfile inspection confirmed the installed versions and
  all eleven report node paths still match. `npm ls` does not contact an advisory service.
- PASS: public `npm view` queries verified candidate versions, dependency pins and peer/Node
  requirements. Those requests contained only named public packages, not the project graph.
- Public security notices were checked on 2026-12-04. They support applicability/fix boundaries;
  they are not a new complete scan of the project or a proof of exploitability.
- PASS (execution): the owner explicitly approved sending dependency names/versions to the npm
  registry on 2026-12-04. The effective registry was verified as `https://registry.npmjs.org/`;
  both authorized audit commands pinned that destination. The earlier automatic approval rejection
  was resolved by this explicit approval; no workaround was used. Both scans completed and failed
  their vulnerability threshold as detailed below. Transfer approval does not authorize updates.
- At assessment time candidate resolution/tests/builds were NOT VERIFIED; the final report now
  records their executed results. Deployment exposure and vulnerabilities outside returned npm
  advisory data remain NOT VERIFIED.

The preceding [upgrade evidence](../engineering-upgrade-verification.md) records the executed
baseline (393 contracts, 348 Angular tests, five tooling tests, partial simulator verification
and successful builds). Those suites were not rerun for this documentation-only investigation.

## Pre-remediation full dependency audit

Executed 2026-12-04 against the unchanged dependency graph:

```sh
npm audit --registry=https://registry.npmjs.org/ --json --audit-level=high --fetch-retries=0 --fetch-timeout=20000
```

Status: **FAIL**, exit code **1**, because reported vulnerabilities exceed the high-severity
threshold. The request completed successfully; this was not a registry/network error.

| Critical | High | Moderate | Low | Flagged package entries |
| -------- | ---- | -------- | --- | ----------------------- |
| 1        | 7    | 2        | 1   | 11                      |

The package names, severities, affected ranges, installed node paths and returned advisory
URL/range/severity signatures match the preceding stored full audit. No added/removed package
findings were returned. This confirms the existing remediation targets; it does not validate
the proposed candidate versions or mean that the application is exploitable in every listed mode.

Local raw evidence: `/private/tmp/twynix-audit-full-2026-12-04.json`. The durable findings and
limits are retained in this document rather than depending on that temporary file.

## Pre-remediation production-subset audit

```sh
npm audit --registry=https://registry.npmjs.org/ --omit=dev --json --audit-level=high --fetch-retries=0 --fetch-timeout=20000
```

Status: **FAIL**, exit code **1**, because two high-severity package entries remain. The request
completed successfully. No critical, moderate or low findings were returned for this subset.

| Package                  | Severity | Interpretation for this repository                                                                                                                                                                                         |
| ------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@angular/router` 22.2.0 | High     | Both returned notices require SSR. No SSR server is configured in the inspected browser application; this remains a vulnerable package entry without a demonstrated applicable SSR deployment.                             |
| `zod` 4.6.5              | High     | Confirms production-dependency classification through Angular Forms. Actual bundling, vulnerable schema use and exposure to attacker-controlled input remain NOT VERIFIED. Ensure every affected resolved copy is updated. |

Vitest, mocker, CLI, build, MCP server, Vite, ws, source-map-js and fast-uri are absent from this
subset's vulnerability entries. This is not a waiver of development/build/CI risk. The JSON
metadata still reports counts for the complete lockfile graph; those dependency counts are not
the number of packages actually shipped to the browser.

Local raw evidence: `/private/tmp/twynix-audit-production-2026-12-04.json`. This baseline scan
preceded dependency implementation and did not itself modify the manifest or lockfile.

## Findings, applicability and candidate fixes

This table records the pre-remediation versions and the approved candidate choices. The final
installed versions, including later compatible leaf patches, are recorded in final verification.

| Package and installed version        | Report severity | Actual dependency path / applicability                                                                                                                                                                                                                                                                                             | Proposed candidate                                                                                                                            |
| ------------------------------------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `vitest` 4.0.18                      | Critical        | Direct development dependency used by Angular's Node/jsdom tests. Critical advisory requires exposed UI/API or Windows UI/browser conditions; project scripts use `ng test --watch=false`, with no configured UI/browser target. A deployed application exploit is not demonstrated.                                               | 4.1.12, bringing the matching internal Vitest packages. 4.1.0 alone fixes the critical issue but misses later mocker fixes.                   |
| `@vitest/mocker` 4.0.18              | Moderate        | Through Vitest. A reachable dev-server mock interceptor can permit file access or module-source injection. No project use of browser mode or direct interceptor plugins was found.                                                                                                                                                 | Matching 4.1.12 via Vitest; avoid separately upgrading mismatched internal packages.                                                          |
| `@angular/router` 22.2.0             | High            | Runtime package. Both reported DoS issues require Node SSR; this repository bootstraps a browser app and has no configured SSR server. These SSR vulnerabilities do not apply to that inspected browser-only configuration. Deployment architecture itself is not verified.                                                        | Align the Angular framework/compiler packages at 22.2.5. Both listed router issues were patched at 22.2.1.                                    |
| `@angular/cli` 22.2.0                | High            | Development dependency; aggregate finding through pinned MCP/Zod dependencies, not evidence of another independent application vulnerability.                                                                                                                                                                                      | 22.2.5 pins MCP server 2.3.1 and Zod 4.6.6.                                                                                                   |
| `@modelcontextprotocol/server` 2.0.0 | High            | Via Angular CLI. Reported issues concern HTTP transport/session isolation, token audience, request bounds and resource exhaustion. Installed Angular CLI MCP entry uses `serveStdio`; the cross-client HTTP issue does not apply to stdio. Do not generalize that exclusion to every resource/input issue.                         | Prefer CLI's supported 2.3.1 pin rather than a forced MCP-only override. All four stored advisory ranges end before 2.3.0.                    |
| `zod` 4.6.5                          | High            | Via CLI/MCP and also declared by runtime `@angular/forms` (`^4.0.10`). No direct application Zod import or installed Forms JavaScript import was found; actual production bundle inclusion/affected validation path is unproven. Do not classify it as development-only.                                                           | At least 4.6.6 in every resolved location. CLI 22.2.5 pins that version; verify the Forms path does not retain an older duplicate.            |
| `@angular/build` 22.2.0              | Low             | Development dependency. This package entry inherits the report's Vite finding; the actual Vite leaf has high-severity notices. Do not use the parent's low label to dismiss the leaf.                                                                                                                                              | 22.2.5 pins Vite 8.3.5 instead of 8.3.0.                                                                                                      |
| `vite` 8.3.0                         | High            | Angular builder's nested Vite. Multiple dev-server/file/editor issues; some require Windows, others affect non-Windows network-exposed development servers. Installed defaults use localhost; actual exposure is not verified. Separate Vite 7.3.8 is present through Vitest/SSL plugin and was not flagged by this stored report. | Builder-supported 8.3.5; inspect every Vite instance after resolution. No global override forcing Vite 8 onto consumers that only accept 6/7. |
| `ws` 8.22.2                          | High            | Through jsdom. Automatic Pong buffering can exhaust memory when connected to a malicious peer. This Node dependency is distinct from the browser's native WebSocket used for monitoring. Current test inputs are fixtures; no malicious-peer exposure is established.                                                              | Refresh within jsdom's `^8.18.3` range to 8.23.0 or a later verified safe 8.x patch. No jsdom major upgrade needed for this fix.              |
| `source-map-js` 1.2.1                | High            | Through PostCSS/Sass/jsdom CSS parsing. Malicious indexed source-map offsets can exhaust the event loop. Developer/build input processing still matters even without a deployed server.                                                                                                                                            | 1.2.2 within existing PostCSS/Sass ranges; inspect all copies.                                                                                |
| `fast-uri` 3.1.8                     | Moderate        | Angular CLI/devkit → Ajv. URI normalization/equivalence flaws matter when parsed output affects security decisions; no direct application use was found.                                                                                                                                                                           | 3.1.9 within Ajv's `^3.0.1` range. Avoid a major jump to 4.x.                                                                                 |

Sources for those boundaries: [Vitest critical](https://github.com/advisories/GHSA-5xrq-8626-4rwp),
[mocker path traversal](https://github.com/advisories/GHSA-82fw-gwwq-j7x9),
[mocker injection](https://github.com/advisories/GHSA-qxg6-89mg-rqv8),
[router outlet DoS](https://github.com/advisories/GHSA-62vg-58rm-qff7),
[router query retention](https://github.com/advisories/GHSA-57xq-rjx2-v5xh),
[MCP client isolation](https://github.com/advisories/GHSA-jm63-cq47-j5jp),
[MCP validation](https://github.com/advisories/GHSA-46jr-4wx8-v453),
[MCP token audience](https://github.com/advisories/GHSA-rvq5-wwqv-78pq),
[MCP request bounds](https://github.com/advisories/GHSA-f897-62hf-6gxq),
[Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5),
[Vite non-Windows file access](https://github.com/advisories/GHSA-rq7h-c2jc-7f22),
[ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr),
[source-map-js](https://github.com/advisories/GHSA-68fv-2mgg-jv7q),
[fast-uri](https://github.com/advisories/GHSA-w74x-v6f9-j3xg).
The stored audit also lists Vite/editor notices and additional fast-uri variants; final scanning
must cover the full report, not only these example links.

## Approved implementation plan

1. **Approve implementation scope.** Scan data transfer to `https://registry.npmjs.org/` was
   explicitly approved and both baseline audits are complete. The owner subsequently approved
   implementation; publication remains separate. Continue verifying the effective registry;
   npmjs.org approval must not silently authorize another endpoint or source/data upload.
2. **Preserve and isolate the actual baseline.** Record current diff/new files and manifest/lock
   checksums. Validate from a disposable copy of the current working tree, including the uncommitted
   engineering upgrade; a worktree made only from HEAD would omit it. Exclude credentials,
   customer data, node_modules and generated outputs. Concurrent code changes require separate
   worktrees. Do not stage/commit existing work merely to create a baseline without authorization.
3. **Update the test chain first.** Pin Vitest 4.1.12 for the candidate, keeping its internal
   packages aligned. Angular builder accepts `^4.0.8` and candidate Vitest supports current Node,
   jsdom and Vite families. Run focused auth tests, then the entire Angular suite. Review changed
   transitive packages, licenses and hooks. Stop on actual runner/mock regressions; do not change
   expected results or upgrade to Vitest 5 as a shortcut.
   Candidate metadata introduces transitive major-version ranges (including es-module-lexer 2.x
   and std-env 4.x/prerelease range) and permits Vite 8. Inspect actual resolved versions and their
   compatibility; this is not a claim that every transitive package remains on its current major.
4. **Apply the Angular patch group.** Align common/compiler/core/forms/platform-browser/router
   and compiler-cli to 22.2.5; update CLI/build to 22.2.5. Inspect resulting devkit/schematics peers.
   Keep CDK/Material 22.2.0 if their verified peers permit it; do not update unrelated packages.
   This is a patch within Angular 22.2, not a platform migration. Metadata confirms Node 22.23.5
   and TypeScript 6.0.x fit the candidate builder requirements.
5. **Refresh remaining vulnerable leaves selectively.** Resolve ws 8.23.0, source-map-js 1.2.2,
   fast-uri 3.1.9 and Zod 4.6.6 or verified later safe compatible patches through the existing
   parent ranges. Check all nested copies. Prefer supported parent updates and targeted lockfile
   resolution; introduce an override only if necessary, with a separate justification, tests and
   removal condition. Never use a blanket `npm update`, delete the lockfile, or run
   `npm audit fix --force`. Do not infer zero findings from candidate metadata alone.
6. **Verify each group and the final combined candidate.** Use clean `npm ci`, checks below,
   independent review and bounded functional smoke checks. Keep manifests/lock together. Preserve
   FullCalendar 7.1.0 and its version-checked preparation hook, PDF.js/worker pairing, existing
   history/subscription limits and all native contracts. No backend or deployment change is needed.

## Acceptance and validation strategy

| Check                            | Required evidence after implementation                                                                                                                                                                                 |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependency graph/peers           | `npm ls --all`, no invalid peers; enumerate every affected package instance and compare against all applicable fixed ranges. Inspect new licenses/hooks and unrelated lockfile churn.                                  |
| Full dependency audit            | `npm run audit:dependencies`, only after transfer approval. No unresolved High/Critical findings unless explicitly accepted by an authorized human; report lower findings too.                                         |
| Production subset audit          | `npm audit --omit=dev --audit-level=high`, only after transfer approval. This classification does not itself prove production reachability, especially for Zod.                                                        |
| Clean install and offline checks | `npm ci`, then sequential `npm run check`; retain actual counts, failures, skips and unchanged build warnings.                                                                                                         |
| Formatting                       | `npm run format:check -- --base origin/main`; no blanket reformatting.                                                                                                                                                 |
| Focused behavior                 | New auth/session tests plus existing route/default-dashboard, source/grant denial, draft recovery, calendar, reporting/export and realtime teardown cases.                                                             |
| Browser smoke                    | Authorized sign-in, navigation/asset/dashboard/report rendering, Material dialogs, calendar patch behavior and local PDF preview. Native writes/telemetry publication are outside scope. If unavailable, NOT VERIFIED. |
| Independent review               | Separate context reviews final manifest/lock diff, install hooks, package support and functional evidence. Qualified human review for any newly necessary security-sensitive application fix.                          |

No tests need to be weakened or removed. If a real functional fix, major upgrade, permission change
or migration becomes necessary, stop that dependent step and request a revised approved scope.
Keep the security workflow failing visibly for unresolved findings rather than excluding packages.

## Interim precautions, migration and rollback

Retain local-only development access and do not enable/expose
Vitest UI/browser/API servers or HTTP MCP endpoints. These are proposed operating precautions;
this review did not change network settings or running services. Actual exposure needs owner checks.
Do not ship development/test tools as the production server. Keep untrusted PR jobs free of
operational secrets and deployment rights as already configured.

No native schema/data migration is involved. Roll back only the dependency manifest/lock changes
from a failed candidate to the preserved pre-remediation copies, then reinstall that exact lock.
Do not reset the entire branch or discard the uncommitted engineering upgrade. A rollback also
restores the known vulnerabilities, so it is not an acceptable release fix by itself.

## Unresolved decisions and completion status

- Local compatibility checks, clean installation, independent review and both final audits passed;
  full and production-subset scans returned zero findings at all severities. This is a dated npm
  result, not a claim that every vulnerability or deployed exposure has been eliminated.
- Deployment/source-isolation acceptance, authenticated browser workflows, cross-platform native
  fallback behavior and hosted CI remain NOT VERIFIED by this change.
- npm graph submission and implementation are approved. Publication remains prohibited.
- Only dependency manifests/lock and supporting documentation changed. Application runtime source,
  tests, CI checks, saved data and production configuration were preserved. No commit, push,
  PR or merge was performed.

## Review validation

Planning-stage PASS: changed-file formatting, repository reference/metadata checks, local destinations in this
plan and `git diff --check`. Manifest/lock dependencies were not changed; the lock checksum still
matches the baseline above. An independent read-only reviewer checked the proposal against the
local graph and stored audit and reported no actionable findings. After the authorized scans,
an independent read-only check also verified both fresh raw reports, counts, approval status
and unchanged manifest/lock checksums against the updated plan, with no actionable findings.
That planning review validated evidence/constraints only. A separate implementation review and
executed candidate/project validation are now recorded in the final verification report.
