# Factory Intelligence

Standalone Angular application for factory monitoring, built around the model in [MASTER_PROMPT.md](MASTER_PROMPT.md). The confirmed platform targets are ThingsBoard CE 4.3.1.5 and Apache IoTDB 2.x, accessed through the existing TwynIX proxy.

## Current state

The project includes a responsive sign-in and application shell with Factory routes, Angular Material controls, and TwynIX Studio design tokens adapted locally. It includes Factory model validation, caller-token ThingsBoard reads, machine list/detail/create/edit pages, a read-only telemetry browser at `/telemetry-browser`, and a logical-telemetry subscription planner. The machine editor creates ThingsBoard `MACHINE` assets, writes the five Factory model SERVER_SCOPE attributes, and provides a visual raw-state mapper. That mapper generates and tests a fixed ThingsBoard Calculated Field that emits `machineState` and `machineActive` (true only for `RUNNING`) on the MACHINE asset; users do not write TBEL. The machine list performs a one-shot ThingsBoard Entity Data query filtered to `ASSET` entities with Factory `type=MACHINE`. The overview uses one Entity Data `ENTITY_DATA` subscription for that same set, initially loading the first 100 machines and incrementally updating the derived `machineActive` and `machineState` values. Machine detail loads its model and latest configured ActivityMonitoring value before subscribing to that signal’s ThingsBoard source. Realtime views preserve source timestamps and close view-owned subscriptions. Calculated Field, Entity Data, and WebSocket integration still require live verification against the installed ThingsBoard CE 4.3.1.5 and TwynIX proxy. IoTDB history and the authorized logical-history endpoint are not connected yet. See [docs/twynix-reuse.md](docs/twynix-reuse.md) for infrastructure and integration notes.

## Development

Node.js 22.22.3 or newer in the Node 22 line is needed for Angular 22.2. `npm start` serves the app at `http://localhost:4200` and proxies `/api`, `/twynix`, and `/telemetry` traffic to `http://192.168.1.155:8787` for local development. The generic IoTDB `/query` route is deliberately not exposed through the app dev proxy.

Sign in uses ThingsBoard `/api/auth/login` through TwynIX. The access token stays in memory for the current browser session and is attached as `X-Authorization` on same-origin API requests. A page refresh requires signing in again. The development proxy is not a production deployment configuration.

```sh
npm ci
npm start
npm run build
```

## Project layout

- `src/app/core/`: platform adapters and shared application services.
- `src/app/factory/`: overview, machines, analytics, reports, insights, and configuration features.
- `src/app/factory/model/factory-model.ts`: Factory Contract v1 types.
- `src/app/core/realtime/telemetry-subscriptions.ts`: pure subscription planning from logical telemetry definitions.
- `docs/implementation-plan.md`: sequenced implementation gates and v1 scope.
- `docs/twynix-reuse.md`: verified TwynIX reuse points and integration gaps.

The subscription planner is infrastructure only. The Angular app does not derive machine state or calculate activity time. Use ThingsBoard Calculated Fields/TBEL for runtime industrial calculations. The visual state mapper is constrained to the approved machine-state and active-time outputs.

## Application settings

Configuration has Connection, Appearance and Branding sections with independent save/discard actions. Settings are versioned browser-local preferences; they are not shared tenant settings. They survive reloads on the same browser origin. Access tokens remain in memory.

The default connection uses the existing app/development proxy. Custom TwynIX origins route both HTTP and WebSocket traffic to the selected server. Saving a changed connection clears the session and requires a fresh sign-in. The proxy must permit the app's origin for CORS and WebSocket access, and HTTPS-hosted apps need HTTPS endpoints. Connection testing sends no access token and checks for an unauthenticated endpoint response; it does not certify realtime or historian compatibility. Connection settings are also available from sign-in to recover an incorrect address.

Appearance supports three accent/header themes and custom colors with contrast validation. Branding supports organization name, application name, monogram and an optional uploaded PNG/JPEG/WebP logo up to 256 KB. No remote logo requests, logo service or tenant configuration backend is added.

### Equipment organization

Optional Enterprise, Site, Area, Work centre and Equipment role ID fields are available in Machine details, along with external ERP/MES references scoped separately to equipment roles or physical assets. Machines and Overview share organization filters. Metadata uses the existing ThingsBoard identity attribute. See [ISA-95 alignment](docs/isa95-alignment.md) for the limited profile, identifier rules and integration scope.

### State changes widget

The dashboard widget library includes **State changes** for machines with configured StateMonitoring. It displays current ThingsBoard `machineState`, one segmented state timeline and recent transitions from bounded ThingsBoard time-series reads (5 or 15 minutes; 1, 8 or 24 hours; newest 5,000 samples; no state aggregation). Zoom in/out/reset controls and clicking a band change the visible window without a new query. Missing sample intervals are marked `No data` rather than assigned an industrial state. Timestamps are original source timestamps. Historical loading is independent of current state and realtime. ThingsBoard retention limits the available range; IoTDB and its authorized logical-history API remain planned for long-range history.
