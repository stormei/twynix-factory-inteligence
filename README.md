# TwynIX Monitoring / Factory Intelligence

White-labelable monitoring for small machining workshops, currently branded for Brunvoll. The application presents registered measurements, reported machine states, availability, alarms, downtime evidence and dashboards. Measurement-only equipment uses the existing native MACHINE compatibility profile.

## Start here

- [AGENTS.md](AGENTS.md): shared instructions for Codex, Claude Code and human contributors.
- [MASTER_PROMPT.md](MASTER_PROMPT.md): architecture contract and approved product revisions.
- [Architecture](docs/ARCHITECTURE.md) and [requirements](docs/REQUIREMENTS.md): current boundaries and evidence status.
- [Development](docs/DEVELOPMENT.md), [testing](docs/TESTING.md) and [contributing](CONTRIBUTING.md): daily workflow and commands.
- [Solo workflow and protected main](docs/DEVELOPMENT.md#solo-workflow-and-main-protection): mandatory PR and both Actions checks, zero required GitHub reviews, and explicit human merge authorization.
- [Security](docs/SECURITY.md), [Definition of Done](docs/DEFINITION_OF_DONE.md) and [roadmap](docs/ROADMAP.md).
- [Engineering upgrade verification](docs/engineering-upgrade-verification.md): dated check results and remaining limitations.

## Run locally

Use the Node/npm versions described in [Development](docs/DEVELOPMENT.md) and the committed package lock.

```sh
npm ci
npm start
```

The development server uses [proxy.conf.json](proxy.conf.json) for `/api`, `/twynix` and `/telemetry`; its configured LAN address is a development convenience, not production configuration. The generic IoTDB `/query` route is not exposed by this dev proxy. Sign in with an authorized ThingsBoard account through TwynIX; credentials are not supplied in this repository.

```sh
npm run check
npm run format:check
```

See [Testing](docs/TESTING.md) for individual suites, formatting scope and checks that require a deployed service.

## Current implementation and limits

| Area                    | Implemented in source                                                                                                                                | Acceptance boundary                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Application             | Angular 22.2 standalone components, Signals/RxJS, Material, ECharts, Gridster, FullCalendar, local PDF/QR exports                                    | Automated tests do not replace browser and deployed-service acceptance.                                                          |
| Monitoring              | Grouped authorized inventory/realtime, bounded state/numeric history, Trends/Replay, alarms, notes, reports, asset/Site dashboards and floor layouts | Preserve source timestamps, missing data and report validity; no frontend industrial calculations.                               |
| Configuration           | Native assets and optional Site → nested Areas → Machines, registered measurements/cameras, typed capabilities and versioned presentation            | Native access remains authoritative; optimistic preflight/readback is not atomic multi-editor concurrency.                       |
| Connection and branding | Browser-local connection, theme and branding preferences; independent section saves                                                                  | Access tokens remain in memory; changing connection requires a fresh sign-in. Branding is separate from feature behavior.        |
| Platform targets        | ThingsBoard 4.4; Apache IoTDB 2.x                                                                                                                    | Exact deployed ThingsBoard patch/build and IoTDB minor/patch are unverified. Earlier compatibility evidence includes CE 4.3.1.5. |
| Historian               | Bounded ThingsBoard history for the POC                                                                                                              | Authorized logical-history API, long-term IoTDB pipeline and recovery acceptance remain unfinished.                              |

The [2026-12-01 navigation contract](docs/navigation-model-2026-12-01.md) defines Monitor, Dashboards and Reports, with Configure as a guarded engineering utility. Existing routes, saved dashboards/defaults, native grants and bindings remain compatible.

## Repository map

- `src/app/core/`: authentication, API adapters, realtime transport, settings and shell.
- `src/app/factory/`: monitoring/configuration/reporting features and pure model contracts.
- `src/app/shared/` and `src/styles/`: reusable presentation, chart/image utilities and design rules.
- `test/` and colocated `*.spec.ts`: Node contract and Angular behavior tests.
- `tools/`: existing TBEL generators, prepared proxy patches, simulator and engineering checks.
- `docs/`: maintained handbook, approved feature specifications and dated evidence.

ThingsBoard owns operational assets, permissions, telemetry, alarms and runtime calculations. Reuse [stormei/twynix-proxy](https://github.com/stormei/twynix-proxy) for backend access; it is a separate repository. This project does not introduce a Factory database, parallel backend or equipment commands. See [TwynIX reuse evidence](docs/twynix-reuse.md) before backend work.
