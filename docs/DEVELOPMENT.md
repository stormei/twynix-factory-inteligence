# Development

Start with [AGENTS.md](../AGENTS.md), [contributing](../CONTRIBUTING.md) and the [architecture](ARCHITECTURE.md). Use an isolated feature branch and separate worktrees for concurrent code changes. Inspect and preserve existing uncommitted work.

## Environment

The application is Angular 22.2 with TypeScript 6, npm and a committed lockfile. The existing documented Node requirement is Node 22.22.3 or later in the Node 22 line. The initial engineering assessment ran on Node 22.23.5 and npm 10.9.9; the manifest records `npm@10.9.8`. The new `.nvmrc` pins Node 22.23.5; respect that runtime and the manifest package-manager version when reproducing CI.

```sh
npm ci
npm start
```

`npm ci` replaces the dependency tree and runs the repository postinstall hook. It requires access to the configured package registry; use approved registry/network arrangements for private or on-premises environments. Do not substitute a fresh `npm install` to conceal lockfile problems.

The dev server normally listens at localhost:4200. [proxy.conf.json](../proxy.conf.json) routes `/api`, `/twynix`, `/telemetry` and WebSocket upgrades to its configured LAN TwynIX origin. It is not a production configuration. Do not expose generic IoTDB SQL or embed credentials. Custom connection preferences use the existing application settings and require a fresh sign-in when saved.

## Verification commands

| Command                    | Purpose                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `npm run check`            | Aggregate local checks; see [Testing](TESTING.md) for suite scope.                    |
| `npm run typecheck`        | Existing Angular development compilation, including application templates.            |
| `npm run build`            | Production compilation with existing bundle/style budgets.                            |
| `npm test`                 | Node contracts followed by Angular/Vitest behavior tests.                             |
| `npm run test:simulator`   | Local simulator unit and loopback integration tests.                                  |
| `npm run test:tooling`     | Engineering verification-tool behavior tests.                                         |
| `npm run check:repository` | Repository instruction/skill/document metadata consistency.                           |
| `npm run lint`             | Configured static checks; scope and limitations are in [Style guide](STYLE_GUIDE.md). |
| `npm run format:check`     | Check changed files; use the documented `--base` option in CI.                        |

For a branch/PR comparison, run `npm run format:check -- --base origin/main` (substitute the actual target ref). The default covers tracked working changes plus untracked supported files; the base option also includes branch commits. Generated/media/legacy mockup paths follow `.prettierignore`.

Run build-producing commands sequentially: the contract compiler and Angular builds write beneath `dist/`. Do not run them concurrently against the same output tree. Use separate checkout output trees when parallel validation is needed.

## Solo workflow and main protection

The owner approved the solo policy and activated classic branch protection for **main** on
2026-12-04. This section is the maintained reference for the active GitHub settings; other
instructions link here. The application architecture and native ThingsBoard permissions are
unaffected. See [ADR 0002](adr/0002-solo-workflow-and-main-protection.md) for the decision.

| Setting                                  | Verified value on 2026-12-04                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| Protected branch                         | Exact branch `main`, protection active                                          |
| Pull request required                    | Yes; direct branch updates must satisfy the PR requirement                      |
| Required approving GitHub reviews        | **0**                                                                           |
| Code Owner / most recent push approval   | Neither required                                                                |
| Dismiss stale approvals                  | Off; no approving review is required                                            |
| Required check contexts                  | **`Offline checks`** (Quality) and **`Dependency audit`** (Dependency security) |
| Expected check source                    | **GitHub Actions**, app ID **15368**, for both contexts                         |
| Up-to-date branch                        | Required (`strict: true`)                                                       |
| Conversation resolution                  | Required                                                                        |
| Administrator enforcement                | On; no explicit PR bypass allowances                                            |
| Force pushes / deletion of main          | Both blocked                                                                    |
| Branch lock / linear-history requirement | Both off; main is not frozen and existing merge methods remain usable           |
| Auto-merge                               | Off                                                                             |

The approving-review count is deliberately zero because the owner is the sole collaborator and
cannot approve their own PR. GitHub enforces the PR/check requirements; **human authorization to
merge is a workflow requirement**, not a second account's mandatory GitHub Approve review.
The owner may authorize the agent to merge a specific reviewed PR in chat. Record that decision
with the PR handoff; green checks, AI review or an earlier task approval do not grant it.
Qualified human review for security-critical changes and explicit acceptance of unresolved
Critical/High findings still apply. Risk acceptance cannot override a failing required check.

Use this publication sequence when authorized:

1. Implement on a separate branch, run applicable local checks, complete independent review and
   resolve confirmed findings. Keep unrelated files, including local `output/` and `tmp/`, out of
   the commit unless explicitly in scope. A task may stop here with an uncommitted reviewed diff.
2. Obtain authorization for commit/push/PR, then publish the scoped changes. Keep main as the PR
   target for this workflow; do not push directly to main.
3. Verify `Offline checks` and `Dependency audit` on the current PR revision. Check current base
   freshness and resolve review conversations. If the branch or base changes, verify the relevant
   checks again. Fix failing CI in the PR and rerun it; do not disable checks to obtain green status.
4. Present results/limits and obtain explicit human authorization for merge. No other reviewer
   account is required for ordinary solo work. Do not enable auto-merge or alter protection as an
   incidental workaround; remote-setting changes need separate explicit authorization.
5. Merge the approved PR only after GitHub's requirements are satisfied. If authorized to update
   local main, inspect status, fetch and fast-forward without discarding work. Preserve unrelated
   untracked files and verify their contents where preservation was explicitly requested.
6. Check both push-triggered Actions runs on the merge commit and report actual results. A
   passing PR run alone does not establish the result of the subsequent main run.

Verification evidence: separate read-only GETs of
[main branch protection](https://api.github.com/repos/stormei/twynix-factory-inteligence/branches/main/protection)
and repository settings confirmed the table on 2026-12-04, including `protected: true` and
`allow_auto_merge: false`. The check names/source were also read from actual check runs.
[PR #2](https://github.com/stormei/twynix-factory-inteligence/pull/2) was merged after owner approval
at `c24369e4aa8079cb1eb45988db6a0b75bf641bad`; its main
[Quality](https://github.com/stormei/twynix-factory-inteligence/actions/runs/47360389223) and
[Dependency security](https://github.com/stormei/twynix-factory-inteligence/actions/runs/47360389294)
runs both passed. These are dated observations, not guarantees for future changes.

The documentation update does not mutate GitHub settings or perform a negative push/merge probe.
Re-read remote configuration before relying on these settings for a later publication. Workflow
renames must keep required context names aligned through an explicitly authorized settings change.
Do not silently require a nonexistent check or accept results from any source.

## Generated dependencies and local tools

`prepare:calendar` applies the existing version-checked FullCalendar 7.1.0 ResizeObserver compatibility patch during install and before start/build/UI tests. A changed upstream implementation intentionally fails preparation. Inspect [the existing evidence](angular-cleanup-2026-11-11.md) before upgrading/removing the patch; do not suppress the failure or browser warnings.

The existing prestart/prebuild helper copies the locked PDF.js worker/license into public assets. Keep worker and library versions paired. A development `typecheck` build alone does not run every production prebuild step.

The [machine simulator](../tools/machine-simulator/README.md) is a separate local raw-telemetry tool. Running its test suite uses local fixtures. Starting publication against real ThingsBoard writes telemetry and requires a separately authorized test target and credentials. Never infer permission to publish from permission to run tests.

Prepared proxy patches and live TBEL helpers under `tools/` have their own prerequisites. Inspect the current upstream proxy revision before extending or applying them. See [reuse](twynix-reuse.md), [Testing](TESTING.md) and [release operations](../tools/monitoring-release/README.md).

## Handoff

Record scope, files, acceptance evidence, unresolved risks and the next authorized action. Shared project knowledge belongs in Git; chat context is supplementary. Do not store credentials, industrial customer data or agent-private memory in the repository. Follow [Definition of Done](DEFINITION_OF_DONE.md) before requesting review or publication.
