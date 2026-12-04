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

## Generated dependencies and local tools

`prepare:calendar` applies the existing version-checked FullCalendar 7.1.0 ResizeObserver compatibility patch during install and before start/build/UI tests. A changed upstream implementation intentionally fails preparation. Inspect [the existing evidence](angular-cleanup-2026-11-11.md) before upgrading/removing the patch; do not suppress the failure or browser warnings.

The existing prestart/prebuild helper copies the locked PDF.js worker/license into public assets. Keep worker and library versions paired. A development `typecheck` build alone does not run every production prebuild step.

The [machine simulator](../tools/machine-simulator/README.md) is a separate local raw-telemetry tool. Running its test suite uses local fixtures. Starting publication against real ThingsBoard writes telemetry and requires a separately authorized test target and credentials. Never infer permission to publish from permission to run tests.

Prepared proxy patches and live TBEL helpers under `tools/` have their own prerequisites. Inspect the current upstream proxy revision before extending or applying them. See [reuse](twynix-reuse.md), [Testing](TESTING.md) and [release operations](../tools/monitoring-release/README.md).

## Handoff

Record scope, files, acceptance evidence, unresolved risks and the next authorized action. Shared project knowledge belongs in Git; chat context is supplementary. Do not store credentials, industrial customer data or agent-private memory in the repository. Follow [Definition of Done](DEFINITION_OF_DONE.md) before requesting review or publication.
