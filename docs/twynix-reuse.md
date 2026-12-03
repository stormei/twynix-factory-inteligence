# TwynIX reuse assessment

Inspected on 2026-09-25: [stormei/twynix-proxy](https://github.com/stormei/twynix-proxy), commit `4210381faacaa7f7df0131bfcd812fa3082a3dd2`.

The Factory workspace initially contained only the master prompt and project instructions. The proxy is a separate Express/CommonJS repository; no Angular frontend or QUDT implementation was found in that repository. It was inspected in a temporary checkout; upstream code and running services have not been modified.

## Reuse and required extensions

### Target versions and compatibility

The initial inspected targets were ThingsBoard CE `4.3.1.5` and Apache IoTDB `2.x` (exact IoTDB release pending). The current user-selected ThingsBoard target is `4.4`; see the dated compatibility comparison below. The official [release table](https://thingsboard.io/docs/releases/releases-table/) lists `4.3.1.5`, and the inspected TwynIX README documents that same version. No running services have been upgraded or changed.

ThingsBoard documents [Calculated Fields as available since 4.0](https://thingsboard.io/docs/user-guide/calculated-fields/). The confirmed target resolves the version conflict with the master's Calculated Fields requirement. Exact provisioning APIs and realtime behavior still require integration validation against CE `4.3.1.5`.

IoTDB `2.x` is the target family; the exact release remains unconfirmed. The official [release history](https://iotdb.apache.org/UserGuide/latest/IoTDB-Introduction/Release-history_apache.html) describes both tree and table models. The existing TwynIX query code uses tree paths and REST v2; use that as the initial reuse candidate and validate it against the selected release before implementing ingestion or promising compatibility. The REST endpoint version alone does not establish database-version compatibility.

| Area | Verified implementation | Factory decision |
| --- | --- | --- |
| Authentication | `app.js`: `assertTokenValid` calls ThingsBoard `/api/auth/user` and caches validation for at most 60 seconds, bounded by JWT expiry. | Reuse caller-token authentication; keep service credentials server-side. |
| ThingsBoard reads | `src/security-policy.js`: GET/HEAD pass through with authentication; ThingsBoard enforces access. | Reuse for assets, SERVER_SCOPE attributes, relations, latest values, and calculated-field reads. Inventory and constrain the Factory-facing route surface before deployment; existing reads are broader than a narrow Factory allowlist. |
| Provisioning | `app.js`: `MGMT_POLICIES` covers asset creation, SERVER_SCOPE writes, and relations. Calculated-field creation/test routes additionally require TENANT_ADMIN. | Reuse these policies and API transport. Add Factory schema validation and copy-on-instantiation orchestration within the existing backend when needed. |
| Entity Data Query | The default POST policy does not include `/api/entitiesQuery/find`. | Add a narrow authenticated read-query rule, with policy tests, after checking the installed ThingsBoard API. Do not treat this read-only POST as a management write. |
| Realtime | `app.js`: `tbWsProxy` forwards upgrades with paths starting `/api/ws` to ThingsBoard. | Reuse transport; verify exact paths, origin/authentication behavior, reconnects, and grouped subscription protocol against the installed version. Backend remains a transport, not an operational-state cache. |
| Historian | `src/iotdb-trend-query.js`: bounded queries, device grouping, downsampling, IoTDB REST v2 transport. | Reuse suitable query/transport helpers inside TwynIX. Add an asset-authorized logical-signal API rather than exposing storage paths to Factory. |
| Deployment | Existing Dockerfile, compose configuration, secret-file support, health/status endpoints. | Extend existing deployment; do not add another backend service or Factory database. |

## Historian gaps that affect implementation

The existing `/api/iotdb/trend/query` validates a user token and accepts client-supplied IoTDB paths. Its handler does not resolve Factory signals or check access to a corresponding MACHINE asset. Factory needs to read that asset with the caller's token, resolve signals from its validated model, and enforce authorization before issuing a query using server-side IoTDB credentials. Raw-source references also require an explicit authorization policy; access to a model must not silently grant access to otherwise restricted source entities.

The current response normalization coerces values to numbers. It cannot be used unchanged for boolean and string Factory telemetry. The supported aggregation set also differs from the master contract: `sum` is absent, and automatic numeric aggregation is unsuitable for boolean state timelines. Preserve state transitions and source timestamps; never average machine-state values to derive an industrial state.

The generic `/query` route is disabled by default. Keep it unavailable to the normal Factory frontend. The schema endpoint discovers storage metadata globally using configured IoTDB credentials; Factory does not need this route.

The existing SQLite alarm-shelving store belongs to TwynIX. It is not a Factory model store and should not be repurposed as one.

## Initial local implementation

### TwynIX Studio design reuse

The Angular visual language was adapted from the local `twynix-studio` project: semantic color/spacing tokens, compact buttons and form primitives, simple cards/empty states, and the side-navigation pattern are copied into this repository under `src/styles/`. Factory-specific screens consume those local styles; no Studio application modules, services, or runtime dependency were imported. This keeps the Factory UI independently buildable while following the existing TwynIX product conventions.

The TypeScript model follows the master contract without persisting duplicate asset names in identity. `presentation` is reserved as an empty object until UI requirements define its fields. The historian envelope is a draft transport contract, not a claim that the IoTDB MQTT endpoint accepts that JSON directly. Values from different source timestamps must be delivered in separate envelopes. MQTT encoding, schema mapping, duplicate delivery behavior, and queue retry configuration still need integration validation.

The pure subscription planner resolves omitted `entityId` to the current MACHINE asset. Explicit IDs require resolved ThingsBoard entity metadata; it does not guess that every external UUID is a DEVICE. It groups keys within a machine view and avoids requesting invisible signals. It does not open sockets or implement cross-view reference counting; Machine detail's view-owned realtime client handles its current single-signal subscription, reconnect, and cleanup. The overview now uses one ThingsBoard WebSocket `ENTITY_DATA` subscription to query the first 100 MACHINE assets and receive their `machineActive` / `machineState` updates together. This follows the documented API and avoids per-machine latest-value requests or sockets. It opens `/api/ws` through the existing TwynIX WebSocket upgrade transport and uses ThingsBoard's grouped entity-data protocol; exact CE 4.3.1.5 and proxy compatibility remains to be live-verified.

Machine detail now uses `ThingsBoardRealtime` to subscribe only to its configured ActivityMonitoring signal after the model and initial latest value load. It resolves the source as an ASSET or DEVICE, preserves the source timestamp, closes the view-owned socket on teardown, and reconnects with bounded backoff. This uses ThingsBoard's legacy telemetry WebSocket route through the existing `/api/ws` TwynIX proxy path. It is an implementation assumption based on the TwynIX Studio client pattern; socket authentication, proxy upgrade behavior, reconnects, and telemetry delivery have not yet been live-verified against CE `4.3.1.5`.

The machine list now uses a one-shot Entity Data query over ThingsBoard's grouped WebSocket protocol instead of the `/api/user/assets` REST request that returned HTTP 400 in the running app. It queries `ASSET` entities with a `type=MACHINE` key filter and closes the socket after the initial response. The overview keeps the same query as a view-owned live subscription and requests only derived machine-level activity keys. Machine detail still loads the model and latest configured ActivityMonitoring value through REST, then subscribes to that signal. These paths use the caller's ThingsBoard token through TwynIX. The WebSocket Entity Data protocol works in the preview, but the previous asset-profile filter returned no Factory machines; the corrected `type` key filter now needs verification against the live Factory asset data and CE `4.3.1.5` instance.

The telemetry browser's original `/api/user/devices` request returned HTTP 400 in the live app. It now loads source entities with one-shot grouped Entity Data queries for `ASSET` and `DEVICE`, preserving source type metadata without adding a proxy/backend route. The machine editor reuses its telemetry picker in the visual machine-state mapper. Users map source raw values to the fixed `RUNNING`, `IDLE`, `STOPPED`, `SETUP`, and `FAULT` states; the app generates a ThingsBoard Calculated Field that emits `machineState` and `machineActive` (`true` only for `RUNNING`) on the MACHINE asset. The generated field is tested through `/api/calculatedField/testScript` before save, and its mapping metadata is retained in the generated script so the editor can reopen it. No free-form TBEL editor or general Calculated Field builder is exposed. The code path uses the existing proxy's calculated-field route policies described above; test and save permissions plus generated field behavior still require live verification against the deployed CE 4.3.1.5 and TwynIX revision. A previous live check loaded 124 entity rows; selecting `Pump-P501` exposed three keys and fetched latest `flowM3h` (`23.16`) with its original source timestamp. That old sample confirms source/key lookup only, not current machine state. Entity pagination beyond the current per-entity page size is not yet implemented.

The machine editor creates native ThingsBoard `MACHINE` assets, writes `schemaVersion`, `identity`, `telemetry`, `capabilities`, and `presentation` as SERVER_SCOPE attributes, and updates both native asset fields and the Factory model on edit. It uses the existing TwynIX asset and SERVER_SCOPE write policies with the signed-in caller's token. If the model write fails during creation, it attempts to remove the newly created incomplete asset. The form creates or updates the fixed `Factory machine state` Calculated Field using `configuration.expression` on CE 4.3.1.5. For this target version the expression must be a TBEL body (`if (...) { return { ... }; } return {};`), not a `function calculate(...)` declaration: the latter evaluates to `function_prototype:calculate`. Save reads the field back and verifies the mapping before reporting success. This path has now been live-tested: the source device's `statusCode` updates produced `machineState=STOPPED` and `machineActive=false` on Machine03, visible in the Factory Overview and activity view. Compatibility with other ThingsBoard versions still needs separate verification.

## Next implementation sequence

Use [docs/implementation-plan.md](implementation-plan.md) as the ordered roadmap and acceptance gates. The immediate goal is a verified end-to-end MACHINE asset and realtime ActivityMonitoring workflow against the running CE `4.3.1.5` and proxy. Historian API, IoTDB ingestion/recovery, and backup/restore follow that gate. Source inspection is not a substitute for live verification.

No live-service compatibility, production readiness, queue delivery guarantees, or backup behavior has been verified by this source inspection.

## Equipment organization extension — 2026-09-29

The ISA-95-inspired organization profile reuses the existing asset/identity SERVER_SCOPE persistence and grouped Entity Data query paths. No proxy extensions or additional backend service were introduced. Live save/reopen of temporary organization and role/physical-asset reference metadata succeeded through the configured proxy; grouped `SERVER_ATTRIBUTE` identity reads populated directory and Overview filters while state telemetry updated. Temporary metadata was restored to the original empty values after verification. Native Contains relations, hierarchy provisioning and ERP/MES connectivity were not exercised by this feature. See `docs/isa95-alignment.md` for scope and evidence.

## Live State changes dashboard widget — 2026-09-29

The widget uses the existing machine-detail latest-value and ThingsBoard WebSocket subscription through TwynIX. Under the temporary historian decision, it also calls ThingsBoard's time-series endpoint for normalized `machineState` on the MACHINE asset with a bounded range, `agg=NONE`, newest-first limit, and source timestamps. ECharts renders a single segmented state bar; intervals without sufficiently close source samples appear as `No data`, and the transition list skips such gaps. On 2026-09-29, Machine03's default dashboard loaded stored state observations and the chart through the running `192.168.1.155:8787` proxy; the current state continued updating independently. This verifies the short-term read path for that machine, not retention guarantees or long-range completeness. It does not use the path-taking `/api/iotdb/trend/query` route. IoTDB long-range history still needs an authorized logical-history API and historian pipeline.

## Availability Generator provisioning — 2026-09-30

The user selected ThingsBoard 4.4 and approved a dedicated Generator/TBEL Rule Chain for calendar-based availability. The exact deployed ThingsBoard patch remains unverified. Upstream TwynIX `main` still resolved to `4210381faacaa7f7df0131bfcd812fa3082a3dd2`; its security-policy file matched the prepared patch baseline. The running proxy permits authenticated Rule Chain GETs and calculated-field script tests but rejected `POST /api/ruleChain` with HTTP 403. No chain or root metadata was changed. `tools/availability-rule-chain/twynix-policy.patch` adds the two exact save endpoints to the shared proxy and management policies with TENANT_ADMIN required. Local policy checks passed; remote deployment and runtime behavior remain pending. See [production-calendar.md](production-calendar.md) for script-test evidence and acceptance gates. This remains a TwynIX extension, not a parallel Factory backend.

### Proxy source update committed to main

On the user's instruction, cloned `stormei/twynix-proxy`, applied the two narrow Rule Chain save routes, extended the existing route and middleware tests, and updated its README. All 47 proxy tests passed. Commit `22133f9` (`Allow guarded Rule Chain provisioning for Factory availability`) was pushed directly to `main`. The user will update/restart the deployed proxy manually; the live service has not been changed or retested. After that update, continue the Generator provisioning and end-to-end verification gate.

### Live Generator flow verified

After the user updated the proxy, Rule Chain create and metadata save succeeded through TwynIX. The former chain `6d471cf0-bd01-11f1-85c9-edfb6732e4f4` initially ran for Machine03 with a 60-second Generator; it has now been deleted and superseded by the compact replacement below. Live traces verified SERVER_SCOPE calendar enrichment, ascending raw state-history reads and output persistence. The initial circular-pagination proposal failed ThingsBoard graph validation; the generator now creates a bounded acyclic page ladder. Live enrichment proved inclusive start timestamps, now advanced by one millisecond between pages. TBEL routing now uses explicit list returns, avoiding ternaries inside array literals. All 15 live TBEL checks and 83 app/graph tests passed. A saved report processed 15 history pages and marked today's missing coverage as INCOMPLETE, omitting an availability percentage. A newer automatic report was observed after restoring the final one-minute period and disabling temporary tracing. The root chain remained at version 25; no root edits were made. Full details and remaining controlled-data/restart/fleet gates are in `docs/production-calendar.md`.


### Compact replacement — approved 2026-09-30

The 306-node availability chain is superseded and confirmed deleted. Its replacement `2f47c320-bd0e-11f1-85c9-edfb6732e4f4` uses a fixed nine-node Generator flow with one 1000-observation batch per tick, a checkpoint persisted with the result, and five-minute tail replay. It is installed through the same TwynIX save routes; no new backend or root-chain changes. Seventeen live TBEL fixtures pass, including retry, catch-up, late-tail correction and sample expiry. Live catch-up completed with matching duration totals, and a newer automatic one-minute snapshot proved checkpoint reuse. All 83 app/graph tests pass. Final configuration, root version 25 and old-chain HTTP 404 were verified; details are recorded in `production-calendar.md`. Historical finalization, older late-data backfill, process restart and fleet capacity remain separate gates.

## Downtime review extension — 2026-10-01

Reinspected upstream HEAD at `22133f9e18a9a0883ae9b5ff7480916a3d65898e`. The prepared dedicated MACHINE downtime routes reuse `requireValidUser`, caller-token ThingsBoard transport, SERVER_SCOPE persistence and the existing calculated-field test endpoint. Fixed generated TBEL owns event integration; TwynIX only orchestrates batches, validates/fingerprints results and appends trusted annotation revisions. See [downtime-review.md](downtime-review.md) for deployment, bounds and the single-process concurrency limitation. No SQLite/Factory database, runtime telemetry cache, root-chain edit or parallel app backend was added. The upstream update is pending authorization/deployment; current read-only review uses the existing attribute API. Live TBEL and the actual route-module acceptance harness verified Machine03's READY interval detail.

## Camera viewer reuse — 2026-10-01

Adapted the local Studio camera snapshot/fit/enlargement workflow to a standalone Factory Angular widget. Reuse the deployed `/api/cameras` list and `/api/cameras/:id/snapshot` routes with the existing auth interceptor. No proxy extension is required for this feature. Live list returned three authorized cameras; Hikvision snapshot returned JPEG successfully (with a charset MIME parameter), while both Shinobi cameras returned 502. Machine camera registrations store camera asset IDs/settings in `capabilities.cameraMonitoring.cameras`; widgets reference only registered `cameraSourceId` values and the automatic overview generates viewers from saved registrations. Provider credentials/URLs remain server-side. Streaming/PTZ/playback and camera provisioning remain in TwynIX. See `docs/camera-viewer.md`.

## POC templates and verification — 2026-10-02

No proxy extensions were added for templates. Reuse existing asset, structured SERVER_SCOPE and relation APIs; template inventory uses the grouped Entity Data query with MACHINE_TEMPLATE filtering. Live native template save/readback/list/load succeeded. Machine writes now verify persisted native identity and normalized model before confirming success. Current-day/daily TBEL fixtures were rerun successfully through the existing development proxy. Direct LAN access from the acceptance process was unavailable; using the existing same-origin proxy resolved it without altering deployment or security policies. Actual template instantiation/provenance and written-but-unverified recovery remain explicit live acceptance gates.


## ThingsBoard 4.4 compatibility comparison — 2026-10-03

Compared local Studio HEAD `7a11ee6` plus its uncommitted API changes, especially `src/thingsboard.service.ts` and `src/thingsboard-asset-query.spec.ts`. Studio replaced tenant/customer asset collection routes with paginated, caller-authorized Entity Data queries. Factory already uses grouped ENTITY_DATA queries for inventory/realtime; retain this working transport rather than introduce a REST replacement. `/api/assets?assetIds=...` and `/api/devices?deviceIds=...` are native identity lookups, not the collection endpoints replaced in Studio.

Aligned Factory calculated-field reads with Studio's `/api/calculatedField/ASSET/{id}` endpoint and read all pages. Fall back to the legacy alias only on endpoint-not-found/method-not-supported, never on authorization/server failures or a known missing-asset response. Keep save/test POST payloads and readback verification unchanged. Source: [ThingsBoard CalculatedFieldController](https://github.com/thingsboard/thingsboard/blob/master/application/src/main/java/org/thingsboard/server/controller/CalculatedFieldController.java); upstream source is supporting evidence, not an installed-build guarantee.

Live read-only checks through the existing localhost development proxy succeeded: caller-authorized POST `/api/entitiesQuery/find` returned one current MACHINE; its modern calculated-field endpoint returned HTTP 200, `hasNext=false`, and zero Script fields. The earlier three POC machine IDs were not found on this current backend (native ID lookup returned an empty list); no migration or machine/calculation provisioning was performed. The app-generated TBEL body passed all five canonical state inputs plus an unmapped input through `/api/calculatedField/testScript`, with matching `machineActive` outputs and no telemetry/field writes. Exact running ThingsBoard patch and state-field save/runtime behavior on this current machine remain unverified. Build and compatibility regression tests pass.


### Entity loading recovery verified — 2026-10-03

A read-only `/api/ws` probe through the local development proxy returned a DEVICE page with five rows. Browser verification loaded two MACHINE assets and twelve ASSET/DEVICE sources; selecting `maskin001` loaded seven telemetry keys. One-shot directories now reuse the authorized REST Entity Data query confirmed above rather than waiting for a WebSocket reply. Live overview retains its grouped WebSocket transport with an eight-second connection/query watchdog, bounded REST snapshot recovery, backoff reconnect and cleanup. Authentication acknowledgements no longer mark an unanswered query connected. Regression tests cover a silent socket, failed handshake, REST directory loading and teardown; all 145 tests and the build pass. DevTools Pending by itself is expected for an open WebSocket; a returned query snapshot is the loading success criterion. This evidence does not establish why the user's earlier connection stalled, nor guarantee LAN/proxy uptime.

## Monitoring workflows — 2026-10-03

Reinspected upstream HEAD `0c0633b89af559818b1a5fc8732287c81da31c76` in a fresh temporary checkout. Reused its guarded native alarm acknowledgement and authenticated native alarm reads. Applied the pending downtime extension cleanly against this revision and added caller-authorized append-only machine notes/handovers. Combined patch: `tools/monitoring-operations/twynix-proxy.patch`; this supersedes the original standalone downtime patch for fresh deployment. Shared audit attributes are protected from generic SERVER_SCOPE replacement. No service/admin credential fallback or permanent backend was introduced. Source/tests establish the prepared implementation, not the running LAN deployment. See [monitoring-workflows.md](monitoring-workflows.md) for deployment and remaining live acceptance.

## Proxy publication — 2026-10-03

User authorized commit and push to main. Published commit `270cb2a` ([GitHub commit](https://github.com/stormei/twynix-proxy/commit/270cb2a)) includes audited downtime review and shared notes/handover; 70 proxy tests passed. The code is now on upstream main, so pull main and use the existing manual deployment/restart procedure instead of applying the historical patch. Running-service deployment and live acceptance remain unverified.

### Live extension availability — 2026-10-05

After the reported manual deployment, Factory's dedicated downtime/notes requests succeed through the existing LAN proxy. M10's two completed no-downtime days generated READY detail. M11's processing hits the existing 180,000-byte shared downtime journal guard; its classified interval workflow is not yet accepted. Notes correctly presents administrator creation and operator read-only access. This verifies route availability and the observed bounded generation/read behavior, not full write/conflict/fleet acceptance or the exact deployed Git SHA.

## Studio UI reuse — 2026-10-05

Reused current local Studio standalone tree-row and dialog shells plus shared control, tree, list, dialog and editor patterns. Matched the compact navy/orange header and added a Studio appearance preset. Factory remains on Angular 22.2 with existing authorization, telemetry, Gridster and calculations. No proxy extension was needed. Source provenance, adapters and browser/build evidence are in [TwynIX Studio design](twynix-studio-design.md).

### Editor presentation reuse — 2026-10-05

Factory now shares a Studio-adapted toolbar component across the dashboard and SVG floor editors, a twin-shell asset workspace with collapsible navigation, and Studio's native SVG ruler utility through a viewBox adapter. No backend/proxy extension or Studio AAS/HMI runtime is involved. The Factory asset contract and per-section saves remain authoritative. See [TwynIX Studio design](twynix-studio-design.md) for boundaries and verification.

## Hierarchy API reuse — 2026-10-06

Inspected local proxy source at `/Users/eivindstormyr/twynix/twynix-proxy`, revision `0c0633b89af559818b1a5fc8732287c81da31c76`. Existing security policies expose GET `/api/relations`, POST `/api/relation` and DELETE `/api/relation`, plus native asset and SERVER_SCOPE attribute operations. The hierarchy implementation reuses these APIs and existing caller-token authorization; no proxy modification or second backend was introduced. This source revision does not establish the deployed revision or successful live create/move access. Proxy sign-in timed out during this check, leaving live hierarchy write/denial verification pending.

### Viewer presentation profile patch (2026-10-07)

`tools/viewer-workspace/twynix-proxy.patch` adds verified-caller profile reads and native
administrator profile saves using existing TwynIX authentication. The source patch passes
`git apply --check` against `0c0633b89af559818b1a5fc8732287c81da31c76`; five isolated
router tests pass. This does not establish deployed endpoint compatibility. The running
proxy still requires deployment of this extension. See `docs/viewer-workspace.md` for
security scope, single-process concurrency limits, and remaining live acceptance.

### Scoped operator reason extension — 2026-10-07

Fresh upstream inspection resolves to `270cb2a5107e8eea511778e28cfd92a4d5237ef5`, which
already includes the audited journal routes. The combined patch at
`tools/operator-reasons/twynix-proxy.patch` supersedes the earlier viewer-workspace patch
for this baseline. Reuse native caller authentication, authoritative report reads and
journal validation/audit. Add native grant checks and an explicit per-asset delegation;
the existing server credential performs only validated delegated reason persistence.
See `docs/operator-downtime-reasons.md` for the security exception and deployment gates.
The prepared source/tests are not evidence of LAN deployment or live operator approval.

### Downtime storage publication — 2026-10-08

User authorized commit/push to proxy main. Published `c703f52` (lossless bounded downtime
journal compression) on top of freshly fetched `270cb2a`; 73 proxy tests passed, with
260 Factory tests and a successful production build. Existing native caller authorization,
report checks, reason history and decoded readback remain intact. The user confirmed they
will deploy manually after the push. Running-service deployment is not yet verified.

### Measurement alarms and release operations — 2026-10-31

Verified remote proxy main equals inspected local revision
`ca0dfb1455f0f05f210551f01a9c8d1176545990`. Existing native reads, caller-token checks,
management middleware and native script-test routes are reused. The prepared patch in
`tools/monitoring-release/twynix-proxy.patch` adds exact POST `/api/alarm/rule` to the shared
TENANT_ADMIN policy and updates the matching management regression tests. Two focused policy tests
and six upstream management/entity-query tests pass in an isolated checkout with the patch applied.
The patch has not been committed, pushed or deployed by this task.

Live Factory app checks read M11's native alarm-rule inventory and found ten native notification
rules through the existing proxy. Three controlled current-day TBEL fixtures passed on the deployed
script engine, including deterministic retries; no returned telemetry request was forwarded.
These checks do not establish native alarm save/runtime behavior, delivery, Generator restart or
native Reporting compatibility. Direct shell access to ThingsBoard timed out, whereas the browser
through TwynIX succeeded. A separate native-console sign-in using the previously supplied test
password was rejected; no permission or credential changes were performed.

The same 2026-10-31 combined patch now also fixes accumulated dense-day review capacity (10,000
exact events) and adds bounded reversible envelope-v3 storage. Existing extraction/calculation and
report validation remain unchanged. Eighteen isolated upstream route/persistence/management tests
pass, in addition to two focused policy tests; live native M11 resume reproduced the old deployed
2,000-event guard. Source preparation is not deployment or successful live dense-day acceptance.
