# TwynIX Monitoring

## Master Implementation Prompt / Architecture Contract

You are acting as the lead software architect and senior Angular/TypeScript engineer for a production-oriented, white-labelable machine monitoring application; the current deployment is branded for Brunvoll.

## Master UX instruction

Read and apply [UX_DESIGN_AUTHORITY.md](UX_DESIGN_AUTHORITY.md) for all UX/UI design, implementation and reviews. It defines UX decision ownership, usability, accessibility, interaction patterns and design review. Apply it together with this architecture contract and the shared implementation conventions in `docs/product-design.md`.

## Product boundary reaffirmed 2026-12-02

Keep TwynIX HMI separate. Continue this application as a focused machine-monitoring solution.
Do not migrate an HMI editor/runtime or add equipment commands as part of UX/workflow refinements.
Preserve native data, calculations, grants and the accepted monitoring navigation.

## Navigation and workflow revision approved 2026-12-01

The user approved the connected navigation study for integration in this Angular application.
This section supersedes earlier contradictory navigation proposals, without changing architecture,
permissions, operational behavior or persistence contracts.

- Primary destinations are **Monitor**, **Dashboards**, **Reports**. Preserve the accepted horizontal
  header, configurable branding and compact industrial visual language.
- **Configure** is a separate labelled utility for the existing engineering/create/configuration
  grants. App settings stays in Account and retains the tenant-administrator guard.
- Monitor uses the existing authorized asset feed with Tiles, List and Floor layout presentation.
  Location is an optional local inventory filter; it must not hide assets in Configure, dashboards
  in the catalogue, or report selections. Sites/Areas/Contains remain native configuration.
- Asset viewing retains the asset identity and Dashboard, Timeline, Trends/Replay, Alarms and Notes.
  Keep Shift summary and Downtime reasons accessible as secondary sections. Switching assets keeps
  the viewing section and original report return context, not another asset's signal bindings.
- Opening dashboards retain existing explicit launch references, legacy saved custom defaults and
  explicit None. Selecting a related dashboard for viewing does not save a new default or retarget
  its sources. Linked Site/Machine views render using the existing readers inside the asset frame.
- The independent catalogue lists all native/assignment-permitted saved custom dashboards, with
  distinct Read/Edit destinations. The additive asset read alias is
  `/dashboards/assets/:assetId/:dashboardId`; preserve old read/editor bookmarks.
- Reuse the existing focused editors, independent saves, unsaved-change guards, backend readers,
  permission checks and fixed source bindings. Never migrate saved dashboards or calculate state,
  availability or other industrial results as part of navigation.

See `docs/navigation-model-2026-12-01.md` for the interaction contract and integration evidence.

## Product scope extension approved 2026-10-16 — measurement-only assets

Extend the workshop monitoring application to tanks, environmental monitoring points, meters and
other measurement-only equipment. This supersedes machine-only restrictions for this bounded
extension. Preserve machine availability and the native FACTORY / AREA / MACHINE / MACHINE_TEMPLATE
contract, routes, native grants and saved data. The current shared equipment model still uses
native MACHINE for monitored equipment/points; identity.equipmentType is descriptive. Native AREA
remains a location container: room/area conditions can be represented by an environmental monitoring
point placed beneath that AREA through existing Contains management. Direct AREA-owned measurement
editing is not implemented by this compatibility extension and must not be claimed. No migration
of existing native types, generic twin runtime, commands, energy calculators or new database.

New assets default to Measurements only, with starter presets for General asset, Tank, Room / area
monitoring, Electricity meter and Machine availability. Persist optional identity.monitoringPurpose
(measurements | machine) as setup intent, not industrial logic. Missing purpose retains the legacy
machine setup. State/activity capabilities and saved calendars always keep their configuration
visible; changing a descriptive type must never remove calculations, telemetry or historical data.
Measurements and dashboards are foundational and require no activity/state capability. Do not add
empty generic capability flags duplicating the telemetry array. Existing typed StateMonitoring,
ActivityMonitoring and CameraMonitoring remain optional and authoritative for their actual features.

Measurements-only commissioning checks configuration without calling state/calculation provisioning.
Its automatic dashboard uses registered metadata and existing gauges, values, trends and cameras;
no state, downtime or availability is fabricated. Grouped directory reads carry purpose/type from
identity without per-asset metadata fanout. Measurement-only tiles stay neutral and point to their
dashboard; missing machineState is not a missing-reading alarm for these assets. Keep per-measurement
source timestamps, missing data and freshness visible on actual widgets. Availability reports and
engineering actions stay machine-specific; custom measurement charts work for all monitored assets.

Add optional measurement presets for temperature, humidity, percentage level, pressure, power and
cumulative energy reading. Presets provide explicit QUDT unit/kind, display precision and physical
percentage ranges only. Require a numeric source and explicit confirmation of its existing unit.
No conversion, alarm threshold, source assignment or derived KPI is inferred. Save/readback and
permissions reuse current APIs. Copy-on-creation templates retain monitoring intent and measurement
metadata while stripping instance bindings/runtime features as before. Meter readings/trends are
not daily energy consumption or solar-management calculations.

## Product direction revision approved 2026-10-06 — focused monitoring

The latest approved direction is a standalone, white-labelable machine-monitoring product for small machining workshops. TwynIX Studio remains the separate broad engineering platform. This revision supersedes the earlier same-day multi-domain SVG/HMI migration direction. Pause new SVG/HMI migration, generic twin-platform expansion and a new presentation database. Preserve existing floor layouts, dashboards, asset features and Studio presentation adapters.

Add a lightweight ISA-95-inspired organization: Site → optional nested Areas → Machines. Keep native `FACTORY` for Sites, `AREA` for Areas, `MACHINE` for Machines and native `Contains` relations as the authoritative containment. Area purposes are Production, Warehouse, Utilities and Other, stored as SERVER_SCOPE `areaProfile` with schemaVersion 1. No fixed floor/production-area depth is required. Existing optional `identity.equipmentContext` identifiers remain external grouping metadata; do not silently rewrite them from native relations.

Use native caller authorization. Hierarchy creation and moves initially require tenant administrator access and the existing native write grants. Location membership never grants inherited permissions. Validate placement against self/ancestor cycles, inaccessible parents and changed assignments; confirm writes by readback. Relation moves use multiple native requests, not an atomic transaction: retain placement by adding before removal and surface partial failure honestly. Single-editor operation remains the POC limit.

Read hierarchy metadata on demand with bounded directory pages and limited concurrent relation reads. Keep Overview and Assets telemetry on existing grouped queries/subscriptions; selecting a location filters authorized machines and descendants. Do not infer state, create another realtime layer, or create hierarchy objects for every dashboard/screen. Sites and areas consume native asset quota; optional levels avoid unnecessary objects. This is a practical organization profile, not complete ISA-95 compliance.

Monitoring navigation uses the top menu and asset/dashboard selectors. The user removed
the global ISA-95-inspired left location tree on 2026-10-07. Overview, Assets and standalone
dashboards use the full content width, without hidden location selection or hierarchy
breadcrumbs. Preserve optional organization metadata and native containment; Sites & areas
management remains available from App settings. The local asset property tree remains in
configuration. Native containment never grants inherited permissions; native roles/groups
and separate source telemetry grants remain authoritative.

See `docs/twynix-monitoring-concept.md` and `docs/isa95-alignment.md`. Branding stays configurable; native schemas, routes and saved configurations remain compatible. No commands/RPC, full OEE, performance or quality calculations are authorized.

The application is built on an existing ThingsBoard CE installation and an existing TwynIX backend/reverse-proxy codebase.

This is not a greenfield generic IIoT platform.

Do not replace existing working infrastructure unless explicitly required.

Before writing code, inspect the existing repository, identify reusable services, authentication, ThingsBoard integrations, historian/query functionality, reverse-proxy/security mechanisms, Angular conventions, and deployment structure.

Prefer reuse and small extensions over parallel implementations.

## Target platform versions

- ThingsBoard: `4.4`, reported and selected by the user on 2026-09-30. Exact deployed patch/build remains to be independently verified; existing integration evidence was obtained against the earlier CE `4.3.1.5` target.
- Apache IoTDB: `2.x`; exact minor and patch release remain to be selected or confirmed.

Implement against these platform targets and validate version-dependent APIs and behavior during integration. Runtime industrial calculations remain in ThingsBoard/TBEL, with Calculated Fields for normalization and the approved Generator Rule Chain for availability, as specified below. See `docs/twynix-reuse.md` for the compatibility evidence.

---

# 1. Product Goal

Build a focused monitoring product for small machining workshops: configure machines and measurements once, then use automatic dashboards, state history, calendar-based availability, alarms and reports. Existing equipment classification supports CNC machines, mills, lathes, robots, assembly cells and test equipment.

The established factory solution supports machine availability monitoring. Its v1 normalized machine-state vocabulary is `RUNNING`, `IDLE`, `STOPPED`, `SETUP`, and `FAULT`, with a machine-specific boolean activity signal for active-time history. This vocabulary is not a universal state model for buildings, cabinets or solar assets. Define the planned-time basis before exposing an availability percentage; do not imply a percentage from state or active-time telemetry alone.

Do not introduce full OEE as the primary concept. Performance and quality calculations, total OEE, and OEE loss analysis are outside the current scope.

Availability remains the only OEE-related aspect in scope. Availability calculations remain in ThingsBoard/TBEL (including the approved Generator Rule Chain described in section 15).

## 1.1 White-label branding

Keep the application generic and customer-independent in its feature model and workflows. The current default brand is `Brunvoll Factory Intelligence`. Organization name, product name, monogram/logo, and theme tokens must be provided through one small brand configuration surface so a deployment can be rebranded without editing feature components. Keep branding separate from Factory assets and operational calculations. Do not build a full tenant branding administration UI until requested.

## 1.2 Frontend UX

Use the current local TwynIX Studio design system as the visual foundation, as requested on 2026-10-05: compact navy header, orange active-navigation marker, blue controls, Inter typography, flat white workspaces, thin dividers and small corner radii. Reuse standalone presentation components and shared UI patterns when they fit. Maintain semantic light/dark tokens and configurable branding. The Studio reference does not authorize importing AAS editor models, HMI commands, permissions or a parallel dashboard/data platform. Preserve Factory monitoring workflows, section-specific saves, existing Gridster layouts and ThingsBoard integrations. Reuse Studio screen/dashboard toolbar presentation, native SVG ruler utilities and the twin editor's collapsible workspace through typed Factory adapters. Keep the existing Factory property tree, asset contract and canvas persistence authoritative. See `docs/twynix-studio-design.md` for source provenance and adapters.

Use a compact top navigation bar for Overview, Assets, Reports, and Insights, with Configuration and account actions on the right. Collapse the main navigation into a menu on small screens. Keep breadcrumbs below the bar and retain the local machine property tree beside its workspace content, except while focused dashboard editing hides the tree to expand the canvas.

Use a shared Angular Material snackbar for confirmed create, save, update, and delete outcomes. Success messages dismiss automatically; warnings and failures remain dismissible. Keep actionable field errors inline, and distinguish partial saves from complete success. Draft edits are not confirmed persisted changes.

Overview keeps search and the Tiles / Floor layout switch visible. Organization filters open on demand; sorting, tile density, saved views, refresh and Operator display sit behind View options. Compact state-count buttons provide the single state-filter control. Preserve active-filter feedback, clear/reset actions, authorized result totals and existing machine-tile information.

Monitoring supports switching among authorized assets without introducing a telemetry cache or duplicate subscription layer. Use the existing route guard once for unsaved changes. Reports must never silently substitute another asset for an explicitly requested unavailable asset. Keep routine commissioning guidance compact, with the next action visible and detailed checks expandable. Dashboard properties present inherited measurement display metadata; editor sample values remain local, clearly marked and never published. See `docs/professional-ux-review-2026-10-05.md` for the current review evidence.

Use concise, task-focused industrial web UX. Keep the interface information-dense and quiet: prioritize machine data, status, controls, and the next useful action. Do not add explanatory paragraphs, architecture details, or redundant helper text to the GUI. Use short labels and messages; show guidance only when it helps the user complete a task or recover from an error. Avoid placeholder metrics that communicate no information. Empty states should state what is missing and offer a relevant next action when one exists.

The architecture must, however, allow future capabilities such as:

- downtime monitoring
- production monitoring
- alarm analysis
- energy monitoring
- condition monitoring

without redesigning the core asset model.

---

# 2. Core Architecture Principle

ThingsBoard is the operational IIoT platform and system of record for the Factory Asset Model.

Apache IoTDB is the long-term historian.

Angular is the Factory application.

The existing backend is a thin secure API/proxy and provisioning layer.

AI operates through controlled tools against the same model and data.

High-level architecture:

```text
PLC / CNC / Robot
        |
        v
     Kepware
        |
        v
ThingsBoard CE
+ PostgreSQL
        |
        |-- Asset / Factory Twin Model
        |-- Raw telemetry
        |-- Latest telemetry
        |-- Calculated Fields
        |-- TBEL
        |-- Derived telemetry
        |-- Alarms
        |-- Short retention
        |
        +--> Dedicated Historian Queue
                  |
                MQTT
                  |
                  v
            Apache IoTDB
            Long-term history

ThingsBoard + IoTDB
        |
        v
Existing TwynIX Backend
Thin API / Security / Provisioning
        |
        +------------------+
        |                  |
        v                  v
     Angular               AI
 Factory Intelligence
```

---

# 3. Architectural Non-Goals

Do NOT introduce any of the following unless a later explicit requirement requires it:

- AAS
- a generic Digital Twin framework
- a generic capability engine
- a behaviour DSL
- runtime template inheritance
- a Factory database
- a Factory Core service
- a MachineRepository abstraction backed by another database
- a custom telemetry calculation engine
- custom historian buffering
- Kafka
- NiFi
- TBMQ
- Cassandra
- Kubernetes
- microservices
- Redis
- NgRx
- arbitrary application builder beyond asset-bound dashboards and the approved SVG monitoring screens
- generic report builder
- OEE engine
- arbitrary AI-generated SQL
- AI machine control
- equipment commands, RPC, setpoints and writes to operational source telemetry

Do not add infrastructure because it is theoretically scalable.

Solve the current requirements with the smallest production-quality architecture.

---

# 4. Fundamental Factory Model Principle

A ThingsBoard Asset is the authoritative digital representation of an industrial resource.

The asset describes:

- what the resource is
- which telemetry is relevant
- what the telemetry means
- which capabilities the resource exposes
- presentation intent
- relationships to other assets

Runtime calculations are NOT stored as duplicate business rules in the asset model.

ThingsBoard Calculated Fields and TBEL are authoritative for runtime calculation and transformation.

The key principle is:

**Telemetry is data. The Asset is the model.**

---

# 5. ThingsBoard Asset Types

Factory Contract v1 defines four asset types:

```text
FACTORY
AREA
MACHINE
MACHINE_TEMPLATE
```

Hierarchy:

```text
FACTORY
   |
   | Contains
   v
 AREA
   |
   | Contains
   v
MACHINE
```

Template provenance:

```text
MACHINE
   |
   | UsesTemplate
   v
MACHINE_TEMPLATE
```

Templates use copy-on-instantiation.

There is NO runtime inheritance.

Changing a template must not automatically mutate existing machine instances in v1.

---

# 6. ThingsBoard Native Identity

Do not duplicate ThingsBoard's native identity fields.

Use:

```text
asset.name
```

as the stable technical name.

Use:

```text
asset.label
```

as the human-readable display name.

Use:

```text
asset.type
```

for:

```text
FACTORY
AREA
MACHINE
MACHINE_TEMPLATE
```

Do not store duplicate `name` or `displayName` fields inside Factory identity JSON.

---

# 7. Asset SERVER_SCOPE Structure

Use a small number of structured SERVER_SCOPE attributes.

Target structure:

```text
schemaVersion
identity
telemetry
capabilities
presentation
```

Do not create hundreds of individual ThingsBoard attributes.

Do not place the complete model in one giant unstructured JSON document either.

For the focused MACHINE dashboard feature, the MACHINE's existing Factory model may store multiple named, versioned dashboards under `presentation.dashboards`, plus a `defaultDashboardId`. The default dashboard opens when a MACHINE is selected; users may switch among the MACHINE's other dashboards. Standalone machine dashboards and focused dashboard editors fill the available viewport width with only 8–16 px outer gutters. The dashboard canvas uses Angular Gridster2 with a shared 24-column layout in read and edit modes with 44 px rows and 12 px gaps for fine positioning. Dashboard schema version 2 doubles legacy version 1 coordinates and sizes on load, preserving rendered geometry; save the migrated version so layouts are never scaled twice. Store each widget’s integer `layout: { x, y, cols, rows }` in its presentation configuration; validate bounds and nonoverlap, and migrate legacy standard/wide widgets deterministically without changing signal bindings. Dragging and resizing are enabled only while editing. Dragging may start from the widget body or title as well as its drag handle; configuration and removal controls must remain interactive without starting a drag. Each widget references a telemetry definition already configured on that MACHINE and may store presentation settings such as title, width, appearance, and numeric gauge range. This is UI configuration only: it must not copy telemetry, cache realtime values, or calculate industrial state. ThingsBoard remains authoritative for latest and realtime values; bounded short-term historical widgets may read ThingsBoard time series under the temporary historian decision below. A legacy single `presentation.dashboard` layout is migrated as that MACHINE's default dashboard. Selecting a dashboard in the machine editor tree opens its live read view beside the persistent tree. An explicit Edit dashboard action enters focused editing: hide the machine property tree and expand the builder across the available workspace width, keeping global navigation and breadcrumbs visible. Preserve the mounted tree and its selected dashboard while hidden. Saving successfully or confirming Cancel returns to the dashboard read view and restores the tree with the same selection; failed saves keep the builder open. Removing a dashboard widget requires a confirmation modal naming the widget; Cancel, Escape, and backdrop dismissal preserve it. Removal only changes the draft until the dashboard is saved. In the builder, the widget palette collapses to the left. Widget properties open only from that widget's configuration control, overlay the canvas without resizing it, and have a close control. A compact command toolbar above the canvas provides widget-library visibility, dashboard naming, save status, Cancel, and Save only in edit mode.

---

# 8. Identity Contract

Example:

```json
{
  "description": "5-axis machining centre",
  "category": "CNC",
  "manufacturer": "DMG MORI",
  "model": "DMU 50",
  "serialNumber": "..."
}
```

Initial TypeScript contract:

```typescript
export interface AssetIdentity {
  description?: string;
  category?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
}
```

The machine editor may add up to 50 static custom attributes under `identity.attributes`, a map of keys to string, finite number, or boolean values. Keys start with a letter and contain up to 64 letters, digits, underscores, or hyphens. Keep them in the structured `identity` SERVER_SCOPE attribute; do not create an individual ThingsBoard attribute per property. These are descriptive metadata, never telemetry values or runtime rules. The editor tree provides navigation and add actions for attributes, measurements, and dashboards. Each measurement opens its own editor beside the tree, with individual save and discard actions; do not show all measurements in a configuration table. Saving one measurement must preserve unsaved drafts for other measurements. The measurement workspace shows its selected ThingsBoard source, latest value and source timestamp beside the form on wide screens, and near the top on smaller screens. Subscribe only while its preview is visible. Keep QUDT technical IDs collapsed by default, show required-name errors beside the field, and place removal in the measurement actions menu. Protect unsaved editor changes on route exit and browser reload.

Keep identity boring.

Do not mix telemetry, UI configuration or calculations into identity.

---

# 9. Kepware Data Model

Current Kepware integration is represented in ThingsBoard primarily as one large ThingsBoard Device.

Treat this Device as a raw industrial tag database.

Example:

```text
DEVICE: Kepware Factory

Channel1.CNC07.Spindle.Speed
Channel1.CNC07.ProgramRunning
Channel1.CNC07.Alarm
Channel1.CNC08.Spindle.Speed
Robot01.CycleActive
...
```

Do not create one ThingsBoard Device per machine merely to make the model prettier.

Machines are ThingsBoard Assets.

The MACHINE asset describes and references the relevant telemetry.

---

# 10. Telemetry Definition Contract

A machine describes relevant telemetry through logical telemetry definitions.

Initial contract:

```typescript
export type TelemetryDataType = 'boolean' | 'integer' | 'number' | 'string';

export interface TelemetryQuantity {
  kind: string;
  unit: string;
}

export interface TelemetryRange {
  min?: number;
  max?: number;
}

export interface TelemetryDefinition {
  id: string;

  /**
   * Omitted when telemetry lives on the MACHINE asset itself.
   * Present when telemetry comes from another ThingsBoard entity,
   * such as the central Kepware Device.
   */
  entityId?: string;

  /**
   * Actual ThingsBoard telemetry key.
   */
  key: string;

  name: string;
  description?: string;

  semanticId?: string;

  dataType: TelemetryDataType;

  quantity?: TelemetryQuantity;

  historize?: boolean;

  range?: TelemetryRange;

  decimals?: number;
}
```

Example raw telemetry:

```json
{
  "id": "spindleSpeed",
  "entityId": "kepware-device-id",
  "key": "Channel1.CNC07.Spindle.Speed",
  "name": "Spindle speed",
  "semanticId": "optional-semantic-id",
  "dataType": "number",
  "quantity": {
    "kind": "http://qudt.org/vocab/quantitykind/AngularVelocity",
    "unit": "http://qudt.org/vocab/unit/REV-PER-MIN"
  },
  "historize": true,
  "range": {
    "min": 0,
    "max": 18000
  },
  "decimals": 0
}
```

Example derived telemetry located on the MACHINE asset:

```json
{
  "id": "machineActive",
  "key": "machineActive",
  "name": "Machine active",
  "dataType": "boolean",
  "historize": true
}
```

If `entityId` is omitted, resolve the telemetry against the current asset.

---

# 11. QUDT Contract

QUDT is used ONLY for physical quantity metadata on telemetry.

Use QUDT for:

```text
quantity.kind
quantity.unit
```

Examples:

```text
AngularVelocity / rpm
Temperature / °C
Power / kW
Energy / kWh
Pressure / bar
Time / seconds
```

Do NOT use QUDT as:

- the Factory ontology
- the capability vocabulary
- the general asset semantic model

Telemetry such as:

```text
machineActive
programRunning
machineMode
alarmActive
```

normally has no QUDT quantity.

Reuse existing QUDT functionality from TwynIX where appropriate. The measurement editor provides a QUDT unit and quantity-kind browser in a modal, typed unit selection, and 20 curated common industrial unit quick picks. Store canonical QUDT IRIs only in `quantity.unit` and `quantity.kind`; resolve symbols for display from the catalogue. Select a compatible quantity kind explicitly when needed. Selecting a unit is metadata configuration, never a telemetry conversion.

---

# 12. Semantic IDs

`semanticId` is optional in v1.

Do not block implementation on designing a Brunvoll ontology.

Do not invent a complex semantic namespace.

The architecture must support semantic IDs, but the namespace strategy can evolve independently.

---

# 13. Capabilities

Capabilities describe what the asset provides to applications.

Do NOT implement a generic capability engine.

Use known typed industrial capabilities.

Initial v1 capabilities:

```text
ActivityMonitoring
StateMonitoring
```

Future examples may include:

```text
ProductionMonitoring
AlarmMonitoring
EnergyMonitoring
ConditionMonitoring
```

Each capability should have its own small schema.

---

# 14. ActivityMonitoring v1

Initial representation:

```typescript
export interface ActivityMonitoringCapability {
  enabled: boolean;

  /**
   * User-facing business label.
   * Examples:
   * Activity
   * Driftstid
   * Aktiv tid
   */
  label: string;

  /**
   * References TelemetryDefinition.id.
   */
  active: string;
}
```

Example:

```json
{
  "activityMonitoring": {
    "enabled": true,
    "label": "Activity",
    "active": "machineActive"
  }
}
```

Do NOT put the activity calculation itself here.

---

# 14.1 StateMonitoring v1

StateMonitoring describes the normalized current machine state. Its signal is ordinary string telemetry produced by ThingsBoard Calculated Fields / TBEL. Angular selects and displays the signal; it does not translate raw source codes or derive state.

The canonical v1 values are:

```typescript
export type MachineState = 'RUNNING' | 'IDLE' | 'STOPPED' | 'SETUP' | 'FAULT';

export interface StateMonitoringCapability {
  enabled: boolean;
  /** References a string TelemetryDefinition containing a normalized MachineState. */
  signal: string;
}
```

The referenced telemetry definition uses `dataType: "string"`, key `machineState`, and is stored on the current MACHINE asset (`entityId` omitted). ThingsBoard owns mapping from raw device status codes into these canonical values. `FAULT` is a machine state; freshness or connection loss must not be converted to a state such as `OFFLINE`.

`ActivityMonitoring` remains a separate capability referencing the derived boolean `machineActive` signal used for active-time history. The state-mapping calculated field emits `machineActive=true` for `RUNNING` and `false` for every other mapped canonical state. Unmapped raw values emit neither output. Do not derive that boolean in Angular.

# 14.2 Visual machine-state mapping editor

The machine editor SHALL provide a constrained visual mapper for the machine's source state telemetry. The user selects a ThingsBoard `DEVICE` or `ASSET` and telemetry key, then maps exact raw values to the canonical `MachineState` values. The output keys and destination are fixed: `machineState` (string) and `machineActive` (boolean) on the `MACHINE` asset.

The Factory UI generates and provisions the ThingsBoard Script Calculated Field and its TBEL. Users configure the mapping visually; they must not need to author or edit TBEL. Test each configured mapping through ThingsBoard's calculated-field test API before provisioning. Preserve the mapping inside the generated calculated-field configuration so the visual editor can reopen it. Unknown raw values must not be assigned a guessed state or interpreted as a new machine state.

This is a narrow machine-state mapping component, not a generic calculated-field builder, arbitrary expression editor, TBEL editor, or calculation DSL. Do not expose free-form formulas or change the standard outputs.

# 15. Calculated Fields and TBEL

All runtime industrial calculation, transformation, normalization and derived telemetry SHALL be implemented in ThingsBoard/TBEL. Calculated Fields remain the default for normalization. The user-approved availability exception below uses a Generator-driven Rule Chain. The Factory visual machine-state mapper generates a fixed, tested TBEL script from the user's source and state-value selections; Angular only gathers configuration and displays ThingsBoard results.

## Availability Generator exception — approved 2026-09-30

For calendar-based availability, a dedicated non-root Rule Chain may generate a MACHINE-originated tick every 60 seconds, read `productionCalendar` from SERVER_SCOPE and raw normalized `machineState` history, integrate scheduled durations in TBEL, and persist the complete `availabilitySummary` JSON telemetry snapshot on that MACHINE. Do not change the tenant root chain or duplicate the calculator in Angular/TwynIX. Provision through the existing authenticated proxy; Rule Chain writes require narrowly allowlisted tenant-admin endpoints.

The initial prototype reports the elapsed portion of the current local calendar day. Resolve IANA timezone and revision-effective overnight windows in ThingsBoard; subtract excluded breaks and apply whole-day exceptions. RUNNING counts as uptime; IDLE, STOPPED, SETUP and FAULT count as downtime only during scheduled windows. State observations expire according to an explicit configurable validity horizon (prototype default 300 seconds); this coverage policy must match the source publication cadence. Unknown states and missing/expired observations remain unknown time, never OFFLINE or downtime. Publish a percentage only with complete coverage and positive planned time. Preserve coverage, revision, reporting bounds and calculation timestamp in every snapshot. An error must not publish a fabricated KPI; consumers must detect stale snapshots.

Approved compact replacement: use a fixed nine-node, acyclic flow with one raw ascending history batch of at most 1000 observations per Generator tick. Store the frozen duration prefix, cursor and last observation as a checkpoint inside the same `availabilitySummary` telemetry value as the result. Replay the open five-minute tail from the inclusive cursor, preserving sample expiry and avoiding duplicate duration. Cold starts and calendar/policy changes reset the checkpoint and catch up across ticks. Publish `CATCHING_UP` with pending time while history remains unprocessed; never publish an availability percentage during catch-up. Timestamp the result/checkpoint with the tick timestamp. Publish individual scalar KPI telemetry alongside `availabilitySummary` in the same timestamped save: scheduled/uptime/downtime/unknown/pending seconds, state durations, coverage, validity/status and reporting-period context. Derive them from the same TBEL result, never a second calculator. Omit `availabilityPercent` for invalid coverage or zero planned time; consumers must gate percentages by same-timestamp `availabilityValid` and reporting period because latest telemetry can retain an older omitted value. These duration snapshots are cumulative within their local day: do not sum successive snapshots or average percentages for multi-day reports; finalized-period reporting remains a separate milestone. No checkpoint or calculation belongs in Angular/TwynIX. Late arrivals within the replay horizon can correct the open tail; older arrivals require an explicit reset/backfill policy. The five-minute replay window must fit within the per-tick batch capacity for the selected source cadence. Historical day finalization/backfill, shift reports, scaling/concurrency and actual server restart recovery remain separate acceptance gates. Script-engine tests alone do not prove the scheduled Rule Chain is running. See `docs/production-calendar.md` for deployment status and evidence.

Examples:

```text
spindleSpeed > 10
        ->
machineActive
```

```text
raw status code
        ->
normalized machine state
```

```text
W
 ->
kW
```

These calculations must NOT be duplicated in:

- Angular
- backend
- historian
- AI
- asset capability JSON

The rule exists once: in ThingsBoard.

Derived telemetry is treated like normal telemetry and may be described by the MACHINE asset.

---

# 16. Backend Runtime Rule

The backend SHALL contain no runtime industrial business logic.

The backend MAY contain:

- authentication
- authorization
- request validation
- ThingsBoard API proxying
- IoTDB query proxying
- historian query translation
- response composition where useful
- JSON Schema validation
- template instantiation
- asset provisioning
- relationship provisioning
- Calculated Field provisioning
- AI orchestration

The backend SHALL NOT contain:

- machine-state calculation
- activity calculation
- spindle-time calculation
- OEE calculation
- engineering unit conversion
- runtime telemetry transformation
- alarm calculation

---

# 17. Provisioning vs Runtime

Keep configuration-time logic separate from runtime logic.

For example:

```text
CONFIGURATION TIME

MACHINE_TEMPLATE
       |
       v
Create MACHINE
       |
       +-- copy model
       +-- create relations
       +-- save SERVER_SCOPE attributes
       +-- bind telemetry
       +-- provision required Calculated Fields
```

At runtime:

```text
Kepware telemetry
       |
       v
ThingsBoard Calculated Field
       |
       v
derived telemetry
```

Do not parse the complete asset model on every incoming telemetry event.

`historize: true` is configuration/provisioning intent, not an instruction to perform expensive runtime asset lookups for every sample.

---

# 18. Historian Architecture

ThingsBoard is NOT the long-term historian.

For the current POC, ThingsBoard stored time series is the temporary source for bounded short-term history in operational widgets. Its configured retention limits available history. This does not replace the planned IoTDB long-term pipeline.

Use:

```text
ThingsBoard
    -> short telemetry retention

Apache IoTDB
    -> long-term telemetry retention
```

Initial target for IoTDB retention is approximately 365 days, but this must remain configurable.

Do not retain one year of Factory telemetry in ThingsBoard PostgreSQL.

---

# 19. Historian Delivery

Use ThingsBoard's own Rule Engine queue functionality.

No custom historian forwarder.

No Kafka in v1.

No NiFi in v1.

No TBMQ in v1.

Architecture:

```text
ThingsBoard
    |
    v
Dedicated Historian Rule Engine Queue
    |
    | MQTT QoS 1
    v
Apache IoTDB MQTT endpoint
```

The queue backend for v1 is ThingsBoard in-memory.

The Historian queue must be isolated from normal realtime processing.

Configure retry for failure/timeout so planned IoTDB outages do not lose historian telemetry while ThingsBoard remains running.

The exact production queue parameters must be configurable and validated through testing.

---

# 20. Historian Delivery Guarantee v1

Required:

```text
IoTDB planned shutdown
IoTDB backup
IoTDB restart
temporary IoTDB communication failure
```

must not lose historian telemetry while ThingsBoard remains operational.

Not covered in v1:

```text
simultaneous ThingsBoard restart/failure
while IoTDB is unavailable
```

Do not add Kafka merely to cover this non-requirement.

---

# 21. IoTDB Backup

Use the official IoTDB backup mechanism.

The intended operational flow is:

```text
Stop IoTDB
    |
    v
Quick Mirror backup
    |
    v
Start IoTDB
    |
    v
ThingsBoard Historian queue catches up
    |
    v
External backup system handles backup retention/copy
```

Backup and restore procedures must be documented and tested.

A VM snapshot alone is not considered the complete database backup strategy.

---

# 22. Historian Event Contract

Do not bind IoTDB schema directly to arbitrary Kepware tag names.

Historian identity should be based on the Factory asset and logical telemetry definition.

Design a small versioned historian event envelope before implementing historian ingestion.

Conceptual example:

```json
{
  "version": 1,
  "assetId": "thingsboard-asset-id",
  "assetName": "CNC-07",
  "timestamp": 1790325751142,
  "values": {
    "spindleSpeed": 1842,
    "machineActive": true
  }
}
```

Requirements:

- preserve original/source timestamp
- use logical telemetry identity
- support raw and derived telemetry
- support idempotent/repeated delivery where practical
- keep transport format historian-independent where practical

Do not overdesign this schema.

---

# 23. Factory API

The existing TwynIX backend must be reused.

Preferred existing proxy repository: [stormei/twynix-proxy](https://github.com/stormei/twynix-proxy.git).

Assess and reuse this proxy where possible. Inspect its actual implementation before deciding which parts can be reused or extended; do not assume it already provides every required integration. Prefer small extensions to this repository over a parallel Factory backend.

Before implementing anything:

1. inspect existing backend architecture
2. identify existing ThingsBoard clients
3. identify authentication/security logic
4. identify IoTDB/query endpoints
5. identify WebSocket handling
6. identify reusable validation and proxy logic

Do not create a parallel backend.

---

# 24. Backend API Responsibilities

The Factory frontend needs controlled access to:

ThingsBoard:

```text
assets
attributes
relations
entity queries
latest telemetry
alarms
Calculated Fields
realtime telemetry
```

Historian:

```text
historical telemetry
aggregations
state timelines
long-range reporting queries
```

AI:

```text
controlled AI endpoint
controlled AI tools
```

Do not expose unrestricted ThingsBoard admin APIs.

Do not expose arbitrary IoTDB SQL to the normal Factory frontend.

---

# 25. Historian Query Contract

This contract governs the future IoTDB-backed long-range API. The temporary ThingsBoard short-range query is a direct, bounded read of a configured MACHINE signal and must use the user's ThingsBoard authorization.

Frontend must use logical signals, not IoTDB paths.

Conceptual request:

```typescript
export interface HistoryQuery {
  entityId: string;
  signals: string[];

  from: number;
  to: number;

  maxPoints?: number;

  aggregation?: 'none' | 'avg' | 'min' | 'max' | 'sum';
}
```

Backend resolves logical signal identity to historian storage/query representation.

Backend may choose appropriate downsampling based on:

```text
time range
maxPoints
aggregation
```

This is query optimization, not industrial business logic.

Never return millions of raw samples to a chart that can display ~1000 points.

---

# 26. Angular Technology

Use:

- current project Angular version / upgrade only when justified
- standalone Angular components
- strict TypeScript
- Angular Signals for application state
- RxJS for asynchronous streams where appropriate
- Angular Material
- ECharts

Do not introduce NgRx without a demonstrated need.

---

# 27. Angular Structure

Prefer feature-oriented structure:

```text
src/app/
|
|-- core/
|   |-- auth/
|   |-- api/
|   |-- realtime/
|   `-- config/
|
|-- shared/
|   |-- ui/
|   |-- charts/
|   |-- pipes/
|   `-- utils/
|
|-- factory/
|   |-- overview/
|   |-- machines/
|   |-- analytics/
|   |-- reports/
|   |-- insights/
|   `-- configuration/
|
`-- app.routes.ts
```

Avoid huge generic folders containing unrelated components/services/models.

---

# 28. Main Routes

Initial routes:

```text
/overview
/machines
/machines/:assetId
/analytics
/reports
/insights
/configuration
```

Configuration must be permission-controlled.

---

# 29. Model-Driven UI

Do not hardcode machine-specific logic.

Wrong:

```typescript
if (machine.category === 'CNC') {
  showSpindlePanel();
}
```

Correct:

```typescript
if (machine.capabilities.activityMonitoring?.enabled) {
  showActivityPanel();
}
```

Machine type is descriptive.

Capabilities drive available application functionality.

---

# 30. Realtime

Use ThingsBoard realtime capabilities as the authoritative source for current operational state.

Do not build a second realtime state platform, telemetry cache, or WebSocket state engine in the Factory backend.

Machine page loading should be progressive:

```markdown
1. Load MACHINE asset and Factory model
2. Load latest telemetry from ThingsBoard
3. Establish realtime subscription
4. Load bounded historical data from ThingsBoard asynchronously for now; use IoTDB after its authorized integration exists
```

A slow or unavailable historian must never delay or block current machine state.

For MACHINE telemetry, resolve subscriptions from the Factory Telemetry Definition Contract.

A machine may reference telemetry from multiple ThingsBoard entities:

```rust
Raw telemetry
    -> Kepware Device

Derived telemetry
    -> MACHINE Asset
```

The realtime layer must therefore support telemetry definitions where:

```css
entityId present
    -> subscribe to that ThingsBoard entity

entityId omitted
    -> subscribe to the MACHINE asset itself
```

Do not copy raw Kepware telemetry onto MACHINE assets merely to simplify frontend subscriptions.

For Factory Overview and machine lists, prefer ThingsBoard Entity Data Query and grouped/entity-data realtime subscriptions where supported.

Avoid architectures such as:

```css
100 machines
    x
individual latest-value HTTP request
    x
individual WebSocket connection
```

Prefer:

```graphql
ThingsBoard Entity Data Query
        +
grouped realtime subscription
        ↓
MACHINE assets
        ↓
required current-state telemetry
```

Overview should primarily consume meaningful derived telemetry located on MACHINE assets, such as:

```
machineActive
machineState
```

where those signals exist.

This keeps Factory Overview independent of Kepware tag naming and raw source structure.

Raw high-frequency telemetry such as:

```
spindleSpeed
temperature
power
```

should normally only be subscribed to when a page or component actually requires it.

Do not maintain realtime subscriptions for telemetry that is not currently visible or otherwise required.

Subscriptions must:

- unsubscribe when their owning view/context is destroyed;
- reconnect cleanly after temporary connection loss;
- preserve the distinction between latest value and source timestamp;
- expose freshness to the UI;
- avoid interpreting stale data as a new industrial state;
- avoid deriving machine state in Angular;
- handle missing telemetry without crashing the page.

Frontend freshness presentation may use the telemetry timestamp:

```sql
Updated 2 sec ago
Last update 3 min ago
```

but freshness must not be converted into an authoritative industrial state such as `OFFLINE` unless ThingsBoard explicitly provides that state.

Realtime telemetry updates should update Angular Signals/state incrementally.

Do not reload the complete MACHINE model or historical dataset for every telemetry update.

The intended flow is:

```sql
ThingsBoard
    |
    | realtime telemetry
    v
Angular realtime service
    |
    v
small current-value state update
    |
    v
affected UI only
```

For the current POC, historical charts may query ThingsBoard time series with explicit time bounds, point limits, and no aggregation for categorical states. Keep historical loading independent of latest telemetry and realtime. Apache IoTDB remains the intended long-term historian and requires its authorized logical-history API before use.

Do not use the ThingsBoard realtime stream as a replacement for long-range historian queries.

## Unified product UX

Apply the shared product design rules in `docs/product-design.md` to all screens and future features. Reuse the design tokens, heading/control patterns, industrial state badges, connection indicators, independent section actions and operation notifications. Keep operational interfaces concise and protect unsaved work. Branding must remain separate from feature behavior.

## Application configuration

The account dropdown provides an immediately available light/dark theme switch. Configuration → Appearance also provides Light and Dark choices and ten color palettes: Brunvoll, TwynIX Studio, Ocean, Blue, Slate, Emerald, Indigo, Violet, Copper, and Rose. Brunvoll uses the website's cyan accent (#00859b) and blue controls/header-brand token (#005587), verified from its public stylesheet on 2026-10-18. Adding the preset does not replace existing saved colors. Theme application correction approved 2026-10-18: the configured header color applies to the actual application header, with readable header text and a contrasting active marker. Navigation, focus and tree-selection accents follow the palette; operational state colors remain unchanged. Appearance choices preview across the mounted application while that section is open, without persisting settings; Save theme retains them and Discard or leaving Appearance restores the saved palette. Every palette works in both modes; palette changes follow the appearance Save workflow, while light/dark changes apply and persist immediately. Persist the browser-local color-scheme preference separately from connection and brand settings; apply shared theme tokens and Material theming to pages and overlays without changing brand colors or operational state.

The Configuration utility configures the browser's TwynIX connection, color theme and white-label organization/application name, monogram and optional logo. This is a small browser-local settings surface, explicitly requested by the user; it is not a tenant-wide administration service or Factory asset metadata. Branding and theme changes update the shell, sign-in page and document title. Persist no credentials or access tokens in these settings. Preserve the existing same-origin deployment proxy by default. A custom TwynIX origin must route both HTTP API and ThingsBoard realtime traffic consistently; require a fresh sign-in when changing connections, never forward the previous endpoint's token to a draft/test endpoint, and provide connection recovery settings from sign-in. Custom origins require the deployed proxy to allow the browser origin. No parallel backend or direct historian credentials are introduced.

## ISA-95 equipment organization alignment

The user has approved a lightweight alignment with ISA-95 / IEC 62264 equipment organization concepts. Implement optional `identity.equipmentContext` identifiers (`enterprise`, `site`, `area`, `workCenter`, `workUnit`) and `identity.externalReferences` entries (`system`, `id`, `scope: equipment | physicalAsset`). Equipment roles and physical assets remain distinct; never infer a role from a serial number. Keep native ThingsBoard identity and `Contains` relations authoritative. This metadata supports organization filtering and future reporting/integration; editing it does not provision or change asset relations. The current FACTORY/AREA types can represent Site/Area, but a MACHINE is not automatically a Work Unit. No new hierarchy asset types, MES/ERP connectors or standards-compliance claims are introduced. See `docs/isa95-alignment.md` for storage, identifier constraints, filtering scope and future integration gates. Existing v1 assets remain valid without the optional fields. Machine details save/reopen this metadata independently of measurement, state and dashboard edits; drafts in one section must not block another section's save on an existing machine. Reuse grouped Entity Data reads for filtering rather than individual model requests. Calculations remain in ThingsBoard; full OEE stays out of scope.

## State-change dashboard widget and temporary historian

The focused MACHINE dashboard builder may add a `stateChanges` widget bound only to the configured normalized `machineState` signal on the MACHINE asset. It shows the current ThingsBoard state immediately and queries ThingsBoard stored time series asynchronously for a selectable short range. Use source timestamps, `agg=NONE`, descending newest-first bounded retrieval, and a clear limit warning; do not extrapolate a state through missing history or claim complete history when the response reaches the cap. Present history as one mutually exclusive segmented time bar, not a categorical scatterplot; show missing-sample intervals as `No data` without treating that as an industrial state. Only list transitions between sufficiently close source samples, so reconnect gaps cannot create false transitions. The chart and event list show recorded canonical observations and transitions; live updates may append newer observations without refetching the whole range. A slow or failed history request must not block current state. This presentation feature does not derive industrial state, count downtime, or calculate availability. ThingsBoard retention governs how far back the POC can show history. Apache IoTDB remains the intended long-term historian behind an authorized logical-history endpoint. The current TwynIX path-taking historian endpoint is insufficient and must not be called with client-supplied IoTDB paths.

The state timeline supports local zoom in, zoom out, reset, and click-to-focus on a time band. Zoom changes only the visible window of already loaded samples; it must not trigger a new historian request, change the selected query range, or alter the current machine state. Changing the query range resets zoom.

## Measurement-driven numeric dashboard widgets

Use Apache ECharts for radial, ring and linear gauges and line, area and bar time-series charts. Bind only configured numeric MACHINE telemetry definitions, including references to external ThingsBoard entities. Inherit QUDT display symbols, decimals and gauge ranges from the measurement at render time; optional widget bounds are presentation overrides. Never convert units or infer industrial state. History queries use explicit ranges, at most 1,000 newest raw samples, source timestamps, and a visible truncation warning. Load history independently of current readings and cancel requests when the widget is destroyed or its source/range changes. Charts support local ECharts data zoom; previews are explicitly labelled and make no historical requests. Theme and container changes update the charts without duplicating realtime subscriptions.

## Machine production calendar

The MACHINE may store an optional, versioned `productionCalendar` SERVER_SCOPE attribute, separate from identity and presentation. Calendar v1 stores append-only revisions with ISO local `effectiveFrom` dates, an IANA timezone, weekly shifts (ISO weekdays, local start/end, explicit excluded breaks), and whole-local-day exceptions. Equal shift start/end is invalid; use 00:00–24:00 for a full day. Overnight shifts belong to their start weekday. Exceptions replace the entire dated day, including overnight carryover: an empty window list means no production. Reject overlaps, invalid dates/timezones and breaks outside shifts. Dates before the first revision have no defined planned-time basis.

Add Calendar to the machine property tree with FullCalendar Standard (MIT) week/day/month schedule views, Shifts and Exceptions lists, modal entry forms. Calendar selection, drag and resize propose changes in a confirmation form; weekly shift edits affect the recurring definition. Use app theme tokens and independent Save/Discard. Reopen saved revisions as read-only; changes append a new revision with a later effective date, preserving existing reporting definitions. Save only the calendar attribute through TwynIX, confirm it by reading it back, and preserve other editor drafts. Existing machines remain valid without a calendar. Browser preview is local wall-clock schedule presentation only, never industrial state or KPI integration. Runtime availability remains in ThingsBoard/TBEL and requires proven behavior on the deployed ThingsBoard build for scheduling, historical durations, gaps, late data, timezone transitions and restart recovery before any availability percentage is exposed. Calendar configuration alone does not enable a KPI. Shared calendars and external imports are later extensions.


## Today availability dashboard widget — approved 2026-10-01

The focused machine dashboard builder offers an `availability` widget tied to its configured StateMonitoring signal. It reads the authoritative `availabilitySummary` on the current MACHINE; it does not integrate calendar/state observations or recalculate percentages. Subscribe to the summary only when this widget or the default machine availability panel is visible, using the existing grouped machine realtime connection. Show today's elapsed scheduled time, uptime, downtime, coverage and distinct unknown/pending segments. Display the server percentage only when its report is valid, current for the calendar timezone, fresh within three minutes and aligned to its source timestamp. Hide percentages for old-day, stale, malformed or incomplete results. Keep the checkpoint out of the UI. Builder previews are labelled and perform no telemetry reads. This is the initial live dashboard presentation, not finalized historical reporting or a claim of server-restart/fleet acceptance.

The machine editor's Calendar section provides an explicit Enable availability action for tenant administrators. Provision the tested dedicated nine-node Generator chain through the existing TwynIX API, using the saved calendar and configured machine-local normalized machineState as prerequisites. Inspect existing chains by deterministic machine name, verify node/configuration/connection readback, and prevent duplicate creation or overwriting modified/root chains. An empty generated shell from partial setup may be completed on retry. Show configured separately from a verified running report; provisioning success does not establish KPI coverage. Reuse the CLI-generated TBEL specification rather than creating a second calculator.


Availability presentation refinement (2026-10-01): Keep the authoritative percentage as the primary KPI, a supporting donut and one duration breakdown. An optional dashboard widget `availabilityTarget` (0–100%) is presentation configuration only, persisted with the widget; compare only a valid current server percentage. Expand a zoomable canonical-state timeline on demand using the existing ThingsBoard history service and grouped realtime infrastructure. Temporary read-view expansion makes room without persisting changed dashboard geometry. Recorded history covers the selected clock range, not a recalculated scheduled-time KPI. Historical comparisons remain gated on verified finalized period reports and comparable calendar definitions; do not manufacture yesterday percentages from the current-day checkpoint.


## Tulip / MachineMetrics product direction — approved 2026-10-01

Adopt focused monitoring workflows: saved-machine setup verification, shop-floor machine tiles, synchronized canonical state/measurement/schedule timelines, reusable measurement presentation, copy-on-creation templates, and finalized availability reports. Preserve the four top-level task destinations: Overview for current attention, Machines for a machine workspace, Reports for period results, Insights for recurring availability losses. Downtime reason review and Pareto are approved later extensions of availability monitoring, separate from full OEE, performance and quality. Define authoritative downtime event boundaries, audited annotations and report persistence before implementing them; annotations must not rewrite telemetry or silently change planned-time denominators. Alarm delivery uses existing ThingsBoard capabilities after compatibility verification, not a frontend timer/rule engine.

The shop-floor overview requests availabilitySummary together with current normalized state through its existing grouped Entity Data subscription. No per-machine latest-value HTTP fanout or additional realtime cache. Gate percentages through the shared report validity/date/freshness rules; do not average machine percentages into a factory KPI. Preserve reported stale states with a separate freshness indicator and exclude them from current-state counts. Setup verification reads persisted model and calculation configuration; a configured calculation is distinct from a current verified report, and unknown verification is not presented as success. Keep draft configuration out of setup evidence.


Synchronized machine workspace timeline (2026-10-01): Provide a read-only Timeline view alongside the machine's default Dashboard. Canonical state history, up to three configured numeric measurements (including external ThingsBoard entities), and saved production-calendar windows share an ECharts time axis, cursor, pan and zoom. Project schedule configuration with its effective revision and IANA timezone; this lane is context, not an authoritative availability calculation. Show excluded breaks as gaps in planned windows. Missing observations remain explicit and numeric gaps are not filled. Latest machine state continues through the existing grouped ThingsBoard realtime service; subscribe only to state while this view is visible. History is an independently loaded snapshot, refreshed explicitly, with bounded ranges of up to 24 hours and explicit sample-limit warnings. Shared zoom changes the viewport only, not historian requests or saved dashboard geometry. No new backend, industrial state derivation, or historical KPI calculation in Angular.

## Automatic machine dashboard — approved 2026-10-01

Provide a read-only `Machine overview` generated from the saved MACHINE model, using existing widgets and subscriptions. It is a deterministic presentation projection, never a persisted duplicate dashboard or calculation engine. Enabled machine-local StateMonitoring adds state history; a saved production calendar adds the existing authoritative availability widget (configuration is not proof of valid/running calculations). ActivityMonitoring supplies an activity widget when normalized state is absent. Additional measurements use numeric gauges with configured finite ranges, trends for historized numeric signals without complete ranges, and value widgets otherwise. Inherit units, precision and bounds from the measurement; generated widgets do not copy presentation overrides. Generate again from saved configuration on load, never editor drafts or telemetry updates.

The automatic view is always available beside custom dashboards and in the machine property tree. Existing explicit custom defaults and dashboard layouts remain unchanged. Machines without a custom default open the automatic view. Reserve `presentation.defaultDashboardId: "__automatic"` to select it explicitly even when custom dashboards exist; never persist a dashboard definition with that ID. The automatic view is read-only and cannot enter the layout builder. Custom dashboard creation and engineering remain independent.

## Finalized daily availability reports — approved 2026-10-01

Reports reads finalized local-day results from `availabilityDailyReport` on each MACHINE. Provision a separate non-root nine-node Generator chain using the same calendar resolver and duration integrator as current-day availability. Wait five minutes after local midnight, process at most 1000 observations per tick, and persist a separate `availabilityDailyCheckpoint`. Cold start begins with yesterday; recovery continues an unfinished day and then closes subsequent missed days sequentially. Do not manufacture older history on activation or recalculate a finalized day silently after calendar/policy edits. Timestamp each finalized report at periodEnd minus one millisecond, omitting checkpoint internals; persist revision 1, finalization time, calendar revision, timezone, bounds and coverage policy. Missing coverage may finalize as INCOMPLETE, with no valid percentage. Later arrivals older than the closure delay, corrections/backfill, shift reports and fleet aggregation require a separate explicit audited revision policy.

The Reports workspace provides organization and machine selection, 7/31 local-day ranges, evidence drill-down and CSV of authoritative server durations. Read only the selected machine's bounded history through TwynIX. Validate finalized reports before display; never sum cumulative snapshots, average machine percentages or calculate a historical KPI in Angular. Historical retention remains governed by ThingsBoard for this POC; IoTDB long-term reporting is not yet integrated. Daily provisioning is explicit and tenant-admin guarded, with duplicate/modified-chain protection and configuration readback. Provisioning does not establish data completeness.


## PDF availability export — approved 2026-10-01

Provide PDF export of the selected machine's validated finalized daily reports, using the same server durations, validity gates and evidence as Reports. Configuration includes a focused A4 presentation template: title/subtitle, existing white-label logo, accent, portrait/landscape, optional state durations/evidence, and footer. Daily results and coverage semantics remain mandatory. This narrow presentation editor is an approved exception to the generic report-builder non-goal; do not introduce formulas, arbitrary HTML, data-source selection or a frontend KPI engine. Preview uses explicitly marked sample data and the same PDF definition as export. Templates are browser-local preferences, separate from MACHINE configuration, and are not yet shared tenant templates. Embed fonts locally, render locally, and send no report data to a third-party PDF service.

## Downtime review — approved 2026-10-01

Reports provides completed-day downtime review; Insights ranks reasons from reviewed days for one selected MACHINE. Generate the scheduled non-RUNNING intervals in ThingsBoard/TBEL using the exact finalized-day calendar resolver, state integrator and explicit sample-expiry policy. Breaks, schedule boundaries, canonical state changes and coverage gaps split intervals. Never count unknown time as downtime, derive events from the frontend's heuristic display timeline, or change availability reports/telemetry when assigning a reason. Before freezing a day's events, verify each state's summed server intervals and all duration totals against the unchanged finalized report. Refuse changed/missing history or calendar definitions instead of fabricating detail.

For this POC, a constrained TwynIX endpoint orchestrates bounded 1000-observation requests and the fixed generated TBEL via the existing calculated-field test API. It contains no state/calendar calculator. Persist transport progress on the MACHINE, keeping completed server-emitted intervals outside the TBEL arguments and carrying only the last interval across batches to stay under the deployed script argument limit. Do not change current-day/daily Generator chains or use a new scheduler/database/backend. The first implementation requires TENANT_ADMIN for preparation and reason writes; broader operator permissions are a separate authorization milestone. Existing authorized attribute reads supply read-only review if the extension is unavailable.

Store the bounded, versioned `downtimeReview` SERVER_SCOPE journal separately from the Factory model. Frozen days reference the exact finalized report fingerprint/revision, calendar revision and reporting bounds. Reasons are MAINTENANCE, MATERIAL, SETUP, BREAKDOWN and OTHER, with explicit Unassigned and optional notes. Every reason correction or clearing appends a revision with the verified caller ID and server timestamp; never delete the previous entry or accept caller-supplied actor/time/boundaries. Verify report fingerprint before writing, require the expected event revision, support idempotent retry IDs, and read back writes. Protect this attribute from generic proxy writes. The POC supports one TwynIX process with a per-machine write lock; multiple writers/replicas, tamper-proof retention and archival require additional concurrency/storage design before production use. Fail closed when the journal limit is reached; never silently evict audit entries.

Reason breakdowns group only frozen, report-matching scheduled intervals. Their displayed durations/counts are classifications of server-produced events, not recalculated availability or fleet KPI percentages. Show unassigned losses and review coverage explicitly. Retain the original five machine states, planned-time denominator and all source timestamps. CSV preserves event bounds, durations, current annotations and revision evidence. Protect annotation drafts on failed save and retain the dialog for correction/retry.

## Machine cameras and dashboard viewer — approved 2026-10-02

Register cameras on the MACHINE as a typed `capabilities.cameraMonitoring.cameras` SERVER_SCOPE model attribute. Each record contains a stable ID, display name, authorized TwynIX camera asset UUID, refresh cadence and image fit. The machine editor provides a Cameras tree section with an Add/Configure modal and independent Save/Discard actions. Read back saved configuration before confirming success. Reject duplicate camera assets, invalid settings and URLs/secrets; prevent removal while a saved or draft custom dashboard references the camera.

Camera dashboard widgets persist only `cameraSourceId`, referencing a camera registered on their owning machine. Their source selector must contain only that machine's cameras, never the global camera catalog. Inherit refresh/image fit from the camera registration. The automatic Machine overview generates a viewer for every saved camera, without persisting duplicate widgets. Camera widgets use no telemetry definition (`signalId` is empty); never fabricate a measurement for camera imagery. Earlier prototype direct-widget bindings migrate into machine registrations and references on explicit save.

Adapt the existing TwynIX camera snapshot component and authenticated `/api/cameras` transport. Camera registration does not grant access; TwynIX continues to authorize the underlying camera asset. Provider configuration and credentials remain server-side. Do not import AAS/Studio runtime or expose direct camera URLs, secrets or tokens. Label successful receipt as a snapshot, not continuous live video or source capture time. Enlarged views reuse one mounted viewer's image; cancel requests, pause hidden/offscreen polling and revoke object URLs on source change or teardown. Keep imagery independent of telemetry, state and availability. New camera provisioning, streaming, playback and PTZ remain outside this viewer scope.

Camera inspection refinement (2026-10-02): the camera viewer uses a compact themed frame and opens an edge-to-edge fullscreen Material modal for inspection. Retain a clearly labelled close control, Escape dismissal, focus trapping/restoration, refresh and image-fit controls. Share the owning viewer's snapshot/poller; fullscreen must not start a second stream or persist temporary fit changes.

## Alternative availability timeline widget — approved 2026-10-02

Offer `availabilityTimeline` alongside the existing availability widget in the custom MACHINE dashboard palette. Use maintained `vis-timeline` for read-only canonical state bands with pan, local zoom, range selection and selected-band details. Reuse the existing availability presentation validity/freshness gates and ThingsBoard history/grouped realtime services. The KPI describes today's elapsed scheduled time; the recorded-history range is independent and must not recalculate it. Preserve explicit missing-data bands and sample-limit warnings using the existing observation presentation policy; these bands are not authoritative downtime events. Do not change existing/default/automatic layouts. ECharts remains the measurement chart/gauge engine. Alarms and schedule lanes are separate future extensions, not fabricated data in this widget. Destroy the timeline on view teardown; never allow editing recorded state timestamps.

Availability timeline live follow (2026-10-02): smoothly advance the visible time window while foreground/visible, respecting reduced motion. Provide Pause/Resume; pausing freezes displayed observations and viewport without interrupting the owning dashboard's authoritative KPI connection. Pan/zoom pauses follow for inspection; Resume catches up using the existing current data. Never infer new state from advancing wall-clock time. Cancel animation/timers on teardown and do not animate hidden/offscreen views.

Live state-tail presentation revision (2026-10-02): at the user's request, the alternative timeline holds its latest reported canonical state to the moving live edge until another state arrives. This is an explicit exception to the live-tail missing-observation display rule only; earlier historical gaps remain unknown and all KPI coverage/sample-expiry rules stay unchanged. Read the authoritative latest state as well as bounded history, preserve its source timestamp, and show Last known state when older than five minutes. This display must never feed downtime events, duration totals or availability calculations. Pause freezes the held tail too.

## POC commissioning and portable templates — approved 2026-10-02

Use MACHINE_TEMPLATE assets in ThingsBoard for copy-on-creation measurement presets. The Machines actions menu can save a template from persisted configuration and export a versioned JSON template; From template loads a saved template or imports the same format. Preserve measurement metadata (quantity, range, precision, descriptions and historian intent) and compatible numeric/value dashboard layouts. Strip telemetry entity IDs/raw source keys, serial numbers, organization/external equipment identity, cameras, calendars and runtime state/calculation configuration. Require explicit authorized source/key selection for every measurement before creation, recheck source access/key existence, then save/read back the new MACHINE through existing APIs. Record UsesTemplate provenance for native templates; provenance failure must be reported separately from a confirmed machine creation and must not create duplicate machines on retry. Imported files are portable presets, not backups of runtime state or credentials. Do not introduce runtime inheritance or a separate template database.

All machine model writes verify native identity and normalized Factory attributes by readback before reporting success. A written but unverified new machine must be retained with its ID for recovery rather than deleted as though the write itself failed. The setup checklist recognizes the automatic default dashboard and verifies whether the visual state mapping can be reopened. Measurement editing exposes numeric range and 0–10 decimal places; these are presentation defaults, not unit conversion or industrial rules.

Overview and Machines may save up to 20 named filter views per account/connection/page in browser-local preferences. Include organization, search, focus/state and overview tile size. These are local presentation preferences, not access controls or shared machine groups; ThingsBoard remains authoritative for access and realtime data.


## Shop-floor overview UX refinement — approved 2026-10-03

Use one responsive toolbar for search, expandable filters, browser-local saved views and tile density. Organization selectors stay collapsed until requested. The five canonical state counts and a distinct missing/stale-data count are actionable filters; fresh noncanonical/activity-only readings are counted separately when present. Preserve reported state labels and distinguish STOPPED from FAULT and telemetry freshness. Show filtered versus authorized fleet totals with one Clear filters action. Keep tiles to name, state and one availability result; reveal source timestamps through accessible hover/focus detail, retaining visible stale warnings. Retry failed reads in place and offer recovery from empty filters.

Overview loads successive 100-entity pages through grouped ENTITY_DATA commands on the same ThingsBoard WebSocket, using server hasNext/totalElements. Preserve live updates for loaded pages, rebuild pages after reconnect and unsubscribe every command on teardown. Show loading progress rather than claiming the first page is the whole fleet. This removes the former first-100 display cutoff without per-machine HTTP requests or sockets. Fleet capacity and concurrent inventory changes still require pilot acceptance testing.


## Entity query loading recovery — 2026-10-03

One-shot MACHINE/ASSET/DEVICE directories use the caller-authorized POST `/api/entitiesQuery/find` through TwynIX, matching Studio's permission-aware inventory approach. They have a ten-second request timeout and report errors rather than waiting for an unused realtime subscription. Keep the live shop-floor overview on grouped ThingsBoard WebSocket queries. If connection/query delivery stalls for eight seconds, close the stalled socket, read a bounded paginated REST snapshot through the same authorized query and reconnect with backoff. Handshake failures can also load this snapshot. An authentication acknowledgement alone is not proof of query delivery; show Connected only after actual entity data. Fallback reads must not fabricate realtime connection status or industrial states. Cancel pending reads and timers with their owning view; stop fallback reads when live query data resumes. This is frontend loading recovery, not a second state platform or backend telemetry cache.


## Commissioning UX refinement — 2026-10-03

Keep a compact saved-setup summary across machine configuration sections, except dashboard/camera workspaces. Show required-check progress and a direct next unresolved setup action; optional measurements do not block readiness. Detailed checks remain expandable and live verification remains separate from saved configuration. Refresh after confirmed saves or availability activation.

Empty availability widgets inspect existing authorized provisioning status independently of telemetry. Distinguish not enabled, prerequisites, waiting for a first report and verification failure. Offer the Calendar setup link only when verified tenant-admin access allows configuration. Do not enable calculations automatically. Automatic read dashboards temporarily shrink empty full-width availability panels and move following widgets; preserve custom/saved geometry and restore normal geometry when a report arrives.

The state mapper uses one mapping table with output keys behind a disclosure. Put Test and Save together in the existing sticky action bar. Reopened saved mappings show Saved mapping / No changes, separately from a current test result. Draft changes invalidate tests; in-flight test results for an older draft must not authorize saving the new draft. Saving requires a changed draft and a passing ThingsBoard test. These changes do not alter canonical states, TBEL or KPI calculations.

## Monitoring workflow additions — approved 2026-10-03

Keep four main destinations. A utility alarm inbox and machine-local Dashboard, Timeline, Alarms and Notes views are approved. Investigation links retain MACHINE identity and a bounded historical interval; reason breakdown links open filtered downtime review. Display native ThingsBoard alarm statuses/severities and acknowledge only through the existing caller-authorized native endpoint with readback. Do not derive alarms in Angular or attribute shared DEVICE alarms to a MACHINE without an explicit native association/propagation policy. Native MACHINE alarms are the initial scope; notifications and alarm-rule provisioning remain separate work.

Shift reports are an approved availability extension. Use a dedicated fixed nine-node Generator/TBEL chain per MACHINE, shared with the established v2 state-duration integrator. The named shift belongs to its start date; calculate real timezone boundaries, subtract breaks and apply whole-local-day exceptions including overnight carryover. Publish finalized `availabilityShiftReport` plus a separate `availabilityShiftCheckpoint`, leaving existing current-day/daily streams unchanged. Five-minute closure grace, bounded 1000-row history batches, missing-state validity and checkpoint recovery apply. A cold start begins yesterday; do not invent historical coverage or silently backfill arbitrary history. Frontend comparisons only subtract authoritative percentages for complete results with identical shift/calendar/calculation basis; no runtime KPI engine. Exceptions adding production outside a nominal named shift remain represented in daily reporting, not silently assigned to another shift. Native execution and restart acceptance are required before claiming the new shift flow operational.

Shared machine notes and handovers use a separate bounded `machineNotes` SERVER_SCOPE journal on the MACHINE. A guarded TwynIX endpoint verifies caller asset access and trusted author/server timestamp, supports expected journal revisions and idempotent retry IDs, appends immutable notes, and records handover resolution without rewriting the original text. The initial POC allows TENANT_ADMIN writes and authorized viewer reads. Reject generic attribute replacement, fail visibly at storage limits, retain drafts on errors, and protect navigation with unsaved notes. One proxy process is the concurrency boundary; multiple replicas, archival and operator authorization need explicit later design. No separate note database, client-authored audit fields, notification sender or industrial state engine is introduced.

Commissioning templates retain their approved copy-on-creation scope. Paginate inventory and show source-binding progress; never copy runtime calculations, credentials, calendar or cameras implicitly.

## SVG factory floor overview — approved 2026-10-03

Provide an alternative SVG Floor layout view in Overview, preserving tile Overview. Tenant administrators can place authorized MACHINE references and draw areas, walls and plain-text labels; support zoom/pan, object resize, grid snapping, undo/redo and protected unsaved drafts. Clicking a machine in read mode opens its default dashboard. Persist a bounded, versioned `floorPlan` SERVER_SCOPE attribute on the FACTORY asset through existing native TwynIX routes, with preflight comparison and readback verification. Layout placement is presentation metadata and must not rewrite hierarchy, ownership, machine configuration, telemetry or calculations. Reuse Overview's authorized grouped ThingsBoard realtime feed; maintain canonical state and freshness distinctions. No executable/imported SVG or second state platform. Initial scope is one layout per FACTORY and one editor at a time: preflight/readback checks are not atomic multi-user concurrency control. See `docs/floor-layout.md`.

## Floor layout measurement widgets and bitmaps — approved 2026-10-04

Extend the focused floor overview with value, dial/ring/linear gauge and trend objects bound to existing MACHINE telemetry definitions. Select MACHINE plus measurement ID; never bind arbitrary raw tags in a floor widget or copy telemetry/measurement metadata into the layout. Reuse the numeric dashboard/ECharts renderer, QUDT display metadata, configured ranges and precision. Resolve source entities from the machine model and group the visible floor measurements on one additional ThingsBoard telemetry subscription socket; deduplicate shared bindings, preserve source timestamps, unsubscribe on teardown/offscreen/hidden document, and keep these reads independent of machine-state overview loading. Frontend gauge fill and formatting are presentation only.

Allow locally uploaded PNG/JPEG/WebP bitmap graphics, downscaled/encoded as bounded raster data inside the same floorPlan attribute. They are presentation graphics, not camera sources or machine measurements. No external URLs, SVG/script markup, image credentials or extra storage/backend service. Enforce input/file/pixel, per-image and total layout byte limits, and report failures while retaining the draft. Images render behind floor objects, support move/resize and contain/cover fit; undo/redo and save protection apply. Keep one-editor POC limits unchanged.

### Approved UX refinement (2026-10-04)

Overview presentation context (view, filters, selected factory and map position) may persist in account/connection-scoped browser session storage; never store operational telemetry or unsaved layout drafts there. Floor viewing/editing supports fullscreen and progressive detail with readable typography. Numeric measurement values may include bounded historian sparklines. Optional `operatingBand` telemetry metadata contains explicit finite minimum and maximum display limits; it is not inferred from gauge limits and does not create alarms or machine state. Reports may graph authoritative finalized daily percentages, with gaps for unavailable values, without frontend KPI recalculation or percentage averaging.

### Approved readability and layout refinement (2026-10-04)

Floor presentation preserves machine identifiers when truncating labels, adds Fit content alongside Fit canvas, and uses the remaining viewport with shared state colors. Completed machine setup collapses by default; incomplete setup exposes the next required action. The generated automatic dashboard prioritizes availability, current state and a configured measurement above the timeline; no saved custom layout is changed. Empty finalized-percentage plots show a concise unavailable-results state while preserving report details.

### Operator monitoring display — approved direction 2026-10-04

Overview offers an Operator display occupying the viewport with tiles or the saved factory floor, current connection status and a browser-local clock. Hide application navigation and configuration/create/edit controls while displaying it; preserve the chosen filters and density, trap keyboard focus and provide explicit Exit/Escape with focus restoration. Entering from layout editing requires safe draft discard through the existing confirmation flow. This display is monitoring only, never machine control or an authorization boundary. Reuse the mounted grouped ThingsBoard feed; do not add polling, telemetry storage or duplicated state. An optional Attention first tile sort presents fresh FAULT, fresh STOPPED, missing/stale readings, then other reported states; it changes ordering only and never derives an alarm, downtime event or KPI. Do not label source timestamps as state duration.


### Native access integration — approved 2026-10-04

Use ThingsBoard 4.4 `/api/permissions/allowedPermissions` merged `userPermissions` for presentation permissions; authority such as TENANT_ADMIN is insufficient for restricted users. Ignore the endpoint's static operations/resource vocabulary as grants. Configuration requires tenant WRITE; asset creation requires ASSET CREATE. Editing requires native ASSET WRITE_ATTRIBUTES granted globally or through an actual group membership returned by `/api/entityGroups/ASSET/{assetId}`. Guard direct editor and configuration routes as well as navigation/actions. Clear grants when switching accounts/signing out; an unavailable permission lookup grants no editing privileges. Native ThingsBoard authorization remains the server boundary; frontend guards are a usability layer.

Management/operator monitoring is read only, including notes, downtime review and alarm acknowledgement unless explicitly granted later. The engineer's existing role does not include DELETE or rule-chain provisioning; do not infer these privileges from asset creation. Restricted users continue to see only assets allowed by native queries. Raw source access requires separate ThingsBoard grants; do not grant an entire shared Kepware DEVICE just to render one machine's measurement. Distinguish denied-source readings from missing telemetry and retain source isolation as a deployment prerequisite.

The account menu button shows the signed-in username and access level beside the user icon. Administrator/engineer labels follow merged native grants; Management/Operator labels use verified native USER-group membership and deployment display mappings in `public/access-level-labels.json`. These mappings are labels only, never permissions; unmapped read-only memberships show Read only, and missing grants show Access unavailable. Keep labels readable in both themes, truncate long usernames with the full value available through the button title, and collapse main navigation before header content overlaps.

### Quiet administration and design mode — approved 2026-10-04

Reduce repeated workspace titles and editor chrome. The dashboard builder has one command bar, a sample-preview label, a searchable widget library that starts closed for existing layouts and open for empty ones, and widget controls revealed on hover/focus (always available on touch). Optional grid dimensions and gauge overrides use disclosures in the existing overlay. Show the machine setup checklist in the main Machine section rather than repeating it above each focused property editor. Configuration keeps section-specific saves, groups compact theme choices with a separate preview, and puts restoring defaults behind More actions. Preserve keyboard access, both themes, draft protection, widget removal confirmation and native permission checks.

In the main machine editor, keep core identification/details visible and place optional organization/external IDs in a disclosure; retain all fields, validation and saves. Show measurement draft status once in its action bar.


### Asset terminology and equipment classification — approved 2026-10-05

Use Assets in user-facing navigation, directories, editor actions and report labels. Equipment types are Machine, Robot, Assembly cell, Test bench and Other, stored as optional `identity.equipmentType` descriptive metadata. Preserve existing `identity.category` for more specific classification such as CNC. Existing assets without an equipment type remain unspecified; new assets default to Machine. Copy equipment type with commissioning templates. State/activity monitoring and production calendars remain optional, independent of equipment type. Native ThingsBoard types `MACHINE` / `MACHINE_TEMPLATE`, signal keys, existing `/machines` URLs and permissions stay unchanged; this is not a data migration or a generic twin framework.

### Asset dashboard UX — approved refinement 2026-10-05

Standalone asset dashboards use a clear asset heading with optional equipment classification and one telemetry connection indicator. One workspace navigation row provides Dashboard, Timeline, Alarms, Notes and Reports. Show a routed dashboard selector only when multiple dashboards exist, preserving the default-dashboard behavior. Preserve saved widget geometry and signal bindings. Center state readings with shared state-color presentation; timestamps remain visible, while raw key details may use tooltips. State-history widgets provide one title/range/zoom toolbar and collapsible transition details instead of repeating current state. Embedded dashboard read/edit behavior and native permissions remain unchanged.


### Asset workflow navigation — approved 2026-10-05

Dashboards is the primary asset monitoring destination. Show the current dashboard name even when only the automatic dashboard exists; multiple dashboards use the existing routed selector. Authorized asset editors have a visible Configure asset action and contextual New dashboard / Edit dashboard actions. Read-only users retain monitoring navigation without editing actions. Asset configuration is a distinct mode with a guarded Return to dashboard action and section-specific saves. Breadcrumbs use the already-loaded asset display name and current configuration section; restore section selection from existing tab query parameters. Keep App settings distinct from asset configuration. New asset creation starts with identification and equipment type, with optional equipment details collapsed. Preserve native permission checks, routes, telemetry bindings, saved layouts and ThingsBoard persistence.


### Asset directory refinement — 2026-10-05

Use one primary toolbar with search, state selection and authorized result count. Saved views sit behind View options; show organization filtering only when there are configured identifiers or an active organization filter. Keep selected criteria visible with one Clear filters action. Preserve source update timestamps on narrow screens and expose full asset names/full timestamps through titles. Retain last received rows with an explicit warning during a temporary unavailable connection; these remain last received observations, not new state. Remove the obsolete first-100 label because the grouped subscription already paginates. Existing permissions, saved-view scope, subscriptions and asset actions remain unchanged.


### Investigation and downtime review workflow — 2026-10-05

Reason drill-down from Insights opens all report-matching completed days in the selected range, rather than silently showing the first day. The review queue preserves the owning period/timezone on each frozen server event; sort, reason and unassigned filtering do not derive downtime. Distinguish days with generated detail from days whose events all have assigned reasons. Preserve day/reason/unassigned/range context when opening bounded timeline investigation and provide Return to downtime review. Read-only users may inspect annotation history in a read-only dialog; writes remain behind the existing audited proxy policy, with no new grants. Reports/Insights hide empty organization filters, label the disclosure Organization, and expose report timezone context. App settings actions follow native configuration permission. Existing commissioning checks and portable templates remain the reuse basis; broader operator annotation rights and tenant-wide configuration health remain separate acceptance/design work.

### Ten-cycle UX refinement — 2026-10-05

Apply the focused workflow refinements documented in `docs/ux-iteration-review.md` and the updated shared design guide: accurate saved-view labels, native search reset, grouped-directory retry, separate reading freshness, contextual report-filter reset, filtered downtime CSV, guarded reason-dialog dismissal, widget-properties focus restoration, honest alarm failures and measurement-preview precision. These are presentation/workflow changes; preserve native permissions, canonical state, ThingsBoard calculations and existing model/layout storage. Downtime journal writes still require the deployed audited TwynIX endpoint; frontend compilation alone does not establish live integration.


### Twenty further UX refinements — 2026-10-05

Apply the twenty focused cycles in `docs/ux-iteration-review-20.md`: visible filter context, separate freshness filtering, permission-check feedback, explicit saved-view updates, consistent QUDT/telemetry search recovery, safe telemetry source switching, timeline request feedback, saved/draft calendar clarity, honest notes failures, and field-level report/dashboard/sign-in validation. Treat timestamps as freshness only; preserve canonical ThingsBoard state, calculations, native authorization and existing persistence. Keep the accepted state-colored overview tiles. Backend journal verification requires the deployed audited TwynIX endpoints; build and browser checks do not prove unavailable endpoints or untested writes.

### Commercial workflow refinement — approved broad improvement request, 2026-10-05

Add a completed-day asset comparison within Reports. Read only caller-authorized assets and authoritative finalized `availabilityDailyReport` values. Limit each comparison to 20 explicitly selected assets and four concurrent, cancellable historical reads with a 20-second timeout. Query a bounded three-day UTC envelope, then match each report's own local period ID. Preserve each asset's timezone/calendar basis and distinguish complete (including true 0%), incomplete, not scheduled, missing, invalid and failed reads. Never average asset percentages or invent fleet KPIs. Provide duration/coverage sorting, evidence-preserving CSV and daily-report drill-through with retained date/selection/sort context. Scope changes and teardown cancel reads. This extends the earlier single-asset report presentation only, not the calculation architecture.

Insights may display an ECharts Pareto of existing report-matching, server-frozen downtime reason durations, including Unassigned. Cumulative share describes recorded downtime, not availability; unknown coverage remains excluded and explicit. Bars link to filtered downtime review; keep accessible exact-duration links when charts cannot render. Native audited proxy writes and deployment acceptance remain required.

Add bounded, in-memory undo/redo and same-asset widget/dashboard duplication to the existing Gridster editor. Retain measurement/camera references, display metadata and custom sizes; copied widgets use fresh IDs and nonoverlapping positions. Copies remain unsaved presentation drafts until the existing section save/readback. Do not copy state, history, credentials or runtime calculation configuration. Keep source dashboards/default choice unchanged unless explicitly selected. Preserve text-field native undo, save protection, unique names and removal confirmations.

Standalone asset dashboards offer a viewport-filling monitoring Display with explicit Exit/Escape and focus restoration/trapping. Reuse the same mounted widgets and telemetry subscriptions; hide configuration/navigation while in display mode and preserve saved geometry. Camera inspection dialogs remain above the display. This is a presentation mode, not an authorization boundary. Current readings must reject older/replayed timestamps and update all measurement definitions sharing the incoming source/key; ordering must never infer industrial state.

Comparison PDF exports reuse the existing report engine and configured branding, orientation, footer and optional evidence. Freeze reviewed rows while generation runs, retain unavailable statuses and asset-local calendar context, and provide a rendered preview with explicit Download. Gauges may describe readings outside their configured display scale; this is display metadata, never an inferred alarm or industrial state. Zero remains a valid reading.

### Workflow reliability refinement — 2026-10-05

Apply the focused changes documented in `docs/workflow-reliability-refinement.md`. Report view changes must wait for authorized directory initialization. Comparison URLs retain explicit selection/date/sort; an empty or inaccessible selection must never expand to other assets. Daily PDF uses the shared frozen-data preview/download flow. Administrative setup checks must not block history or appear as read-only tasks.

Downtime preparation may target the selected completed day or missing days in the range. Pause only after the current authoritative server batch is confirmed saved; retain partial detail and use bounded sequential batches. Ignore late results for a previous asset/view without pretending an ambiguous in-flight write was cancelled. Distinguish ready days, assigned intervals, processing, missing detail and confirmed zero downtime. Preserve evidence on capacity errors; retention/archival remains separate work.

Notes use a draft-preserving composer and explicit open/resolved handover scopes. Sign-in and historical reads need bounded timeouts and recovery; leaving a view cancels read subscriptions. Resize charts only for visible changed dimensions, with teardown cleanup and accessible evidence when a chart cannot load. These are presentation/reliability changes, not new industrial calculations, telemetry storage, grants or proxy APIs. Build/model tests do not establish live acceptance when the native services are unavailable.

### Digital nameplate and QR labels — explicitly requested 2026-10-05

The AAS non-goal now has a narrow exception: an optional IDTA 02006-3-0-aligned digital nameplate field set and local QR label generation. Store versioned extra fields inside the existing SERVER_SCOPE `identity.nameplate`; shared manufacturer, product designation and serial number project from `identity.manufacturer`, `identity.model` and `identity.serialNumber`. Do not duplicate them, native identity or operational telemetry. Add an independently saved Nameplate & QR editor section with validation, draft protection and existing save/readback/native authorization. Strip instance nameplate metadata from commissioning templates.

Reuse Studio's local qrcode generation/label-preview approach. Offer product URI or authenticated asset-dashboard link as distinct QR destinations. Never encode credentials or grant public access. Printed dashboard labels require a reachable deployed app origin; localhost is preview-only and must be identified as such. QR origin/destination selection is local export presentation, not stored credentials or product identity. Download PNG QR and self-contained SVG label. Generate no external QR-service requests.

An optional AAS 3.0 Submodel JSON draft export uses the published Nameplate semantic IDs, English manufacturer/designation properties and the selected supported fields. Explicitly label this as a draft/subset: mandatory AddressInformation, markings and multilingual authoring are not implemented, and full IDTA conformance is not claimed. No AAS runtime, registry, repository, public resolver, telemetry engine or parallel backend is introduced. Full interoperable AAS import/export and broader field coverage require separate acceptance work.

### Monitoring investigation refinement — 2026-10-05

Completed-day comparison offers ECharts bars for authoritative valid availability (including true zero) and a stacked duration breakdown of running, downtime and no data. Keep incomplete/unavailable/not-scheduled results explicit outside percentage charts; exact table, native finalized reports, CSV and PDF remain available. Chart/table and metric are account/connection-scoped session presentation preferences, not operational data. Preserve authorized selection/date/sort when drilling into a daily report and returning. PDF preview supports bounded local zoom, fit width and scrollable page inspection; no external document service is used.

Native asset alarms support server-side search/sort before pagination, readable reported details with technical disclosure, and bounded timeline investigation with a return link retaining asset/status/search/sort/page. URL scope must be validated against the authorized directory; unavailable requested assets must not silently select another asset or show an empty alarm result as success. Browser navigation restores controls and scope. Acknowledgement retains existing native configuration grants and readback; no new alarm privileges or synthesized industrial states.

The synchronized investigation timeline can optionally fetch up to 200 native ASSET alarms over its current bounded history range. Query the native creation-time filter and label these as recorded alarm markers, not an onset/clear/ack event history. Status is as last read. Reads are on demand, cancellable and independent of state/measurement history; failures do not block those lanes. Do not assume raw DEVICE alarms have propagated to an asset. Remember only the selected measurement IDs, range preset and alarm-lane visibility in session presentation storage; authorize and reread all data.

Offer up to 20 pinned and 10 recent assets in the existing authorized switcher. Browser shortcuts store IDs only, scoped by account and connection, and never grant access or cache asset metadata/telemetry. Resolve them only against native authorized directory results. Keep a quiet pin action on the asset heading, preserve route/draft guards, and retain the accepted Studio styling and overview tiles.

Search the asset switcher through ThingsBoard's native Entity Data Query `pageLink.textSearch`, retaining the MACHINE type filter and caller authorization. Debounce typing, cancel superseded reads, bound search text and paginate results; never resolve unknown shortcut IDs by bypassing the native directory. No directory WebSocket or telemetry subscription is needed for this on-demand selector.

The synchronized timeline may expose a collapsed, bounded list of observed state intervals, filtered by canonical state and ordered by time or duration. These are recorded interval durations, not scheduled downtime or availability calculations. Inspecting an interval zooms the aligned lanes; if the broader history reached its sample limit, reread a bounded detail window through the existing historian APIs. Retain an explicit Full range action restoring the exact original bounds and keyboard focus. Keep no-data intervals and sample-limit notices explicit; do not fabricate measurement values or infer a new industrial state.

### Downtime storage diagnostics — 2026-10-06

Tenant administrators may inspect the loaded downtime journal's serialized UTF-8 size, stored-day/interval counts and annotation revisions through a collapsed diagnostics disclosure. Documented POC limits are reference information only; the proxy remains the write-policy authority. Offer a local JSON snapshot of all loaded periods and immutable annotation history, identified by asset, export time and journal revision. This is evidence export, not a restore, verified archival system or retention operation. Downloading must never delete entries, free storage, change capacity guards or authorize a write. Preserve operational reports and role restrictions; no parallel database or new backend endpoint is introduced.

Measurement trends use the configured measurement range as an initial display domain and expand it to include finite observed readings outside that range. Keep native values and timestamps intact; do not silently clip out-of-range history, change gauge ranges or convert presentation limits into alarms or industrial state.

### Viewer monitoring workspace — approved 2026-10-06

Read-only accounts use a quiet viewer workspace determined by native grants, never role display labels. Landing at My assets shows only caller-authorized MACHINE assets and their reported states through the existing grouped subscription. A confirmed complete directory with one asset opens its default dashboard. Existing authorized deep links remain valid. Overview/Assets engineering directory entry points redirect viewers to My assets. Preserve engineering routes and native guards for administrators/engineers.

Viewer dashboards retain the existing mounted widgets, bindings, history and realtime implementation. Offer an authorized asset selector when several assets are available and horizontally scrollable named dashboard navigation including the automatic view. Hide engineering location trees, breadcrumbs, pin controls, main application destinations and edit/configuration actions in the viewer workspace. Keep display mode, camera inspection, timeline/chart interactions, account and theme controls. Existing read-only investigation deep links remain usable. This is presentation simplification, not new grants: native ThingsBoard authorization continues to protect assets and underlying measurements/cameras. Dashboards inherit owning asset access; per-dashboard access policy is not introduced.

### Viewer monitoring refinement — 2026-10-06

Use readable, state-colored viewer asset tiles with reported state, separate freshness and today's validated authoritative availability summary. Fetch summary through the existing grouped directory subscription only; do not fan out per-asset model/KPI reads. A stale state stays last known and receives a separate warning; missing data is never downtime. Directory snapshots replace membership, while replayed readings must not overwrite newer source timestamps.

In the viewer dashboard, the asset name itself opens the authorized selector when more than one asset exists. Keep friendly dashboard names as tabs only when there is a choice; one dashboard uses a quiet title. Read-only Timeline, Alarms, Handover notes and Reports are reachable through one Details menu, preserving existing routes, authorization, writes policy and bounded history. Dashboard navigation remains available to return from investigation. Retain large touch targets, keyboard focus, responsive layout and both themes; no engineering controls or new industrial calculations are introduced.

## Approved viewer workspace and current-shift extension — 2026-10-07

Viewer presentation profiles may be stored in `USER` server-scope attribute
`viewerWorkspace`; this is a configuration exception, not a new operational state store.
Profiles select assets, dashboards, an optional landing dashboard, and selected-asset
wall-display rotation. Native ThingsBoard permissions remain authoritative. Dashboard
selection is not an ACL: underlying asset attributes still require native access policy.
An explicit empty assignment means no assigned presentation; absence preserves the
legacy native-authorized experience.

Reuse TwynIX for profile access. The own-profile endpoint must verify the caller and
read only that caller's profile with the existing server credential because viewer
accounts cannot directly read their USER attributes. It must accept no alternate user
ID, verify tenant scope, and return no telemetry or grants. Administrator saves require
native tenant configuration permission, same-tenant validation, dashboard metadata
validation, optimistic expected-value checks, and readback verification. The initial
save lock is single-process; multi-instance deployments require shared concurrency
control. A legacy proxy without these endpoints retains native-authorized navigation;
a supported endpoint becoming unavailable must fail closed for presentation loading.

Additional measurement sources may use key-limited ThingsBoard Entity Views. Their
latest/history/realtime transports reuse the existing telemetry infrastructure. State
normalization inputs remain DEVICE/ASSET until separately verified. Do not grant an
entire shared Kepware device merely to expose one measurement. Presentation assignment
never grants source-device, Entity View, or camera access.

Viewer asset cards may fetch active-alarm counts with bounded concurrency (four requests,
up to sixty visible assets) and foreground refresh every sixty seconds. A failed count
is unavailable, not zero. Positive counts link directly to the asset alarm investigation.

Current-shift availability uses a separate deterministic fixed-nine-node Generator/TBEL
chain, reusing the availability integrator and checkpoint/replay behavior. It publishes
`currentShiftAvailability` and individual current-shift telemetry keys. No active shift
produces no new snapshot. Overnight shifts use their originating local date. Only a fresh,
valid server result may display an authoritative percentage; missing/stale/incomplete
coverage remains explicit. Angular presents results without calculating industrial KPIs.

Dashboard discovery previews use registered metadata only, without creating hidden
telemetry subscriptions. Wall-display rotation covers assigned dashboards on the selected
asset and pauses when the document is hidden, disconnected, manually paused, or a dialog
is open. Leaving display mode destroys its rotation timer. Rotation must not bypass native
or presentation scope.

## Scoped operator downtime reasons — approved 2026-10-07

Provide a focused asset-local Downtime reasons view for recent completed days. Classify
only existing READY server-frozen intervals matching the authoritative finalized daily
report's revision, calendar, timezone, boundaries and duration. No live heuristic stop
classification or new frontend duration calculator is authorized. Missing preparation
and missing history remain explicit. Offer Needs reason / All stops, local timestamps,
recorded state and duration, and the existing guarded reason/note dialog. Protect drafts
on navigation/reload and block leaving during an uncertain save.

Administrators may explicitly delegate reason annotation using optional boolean
`viewerWorkspace.assets[].canAnnotateDowntime`. The default is absent/false; dashboard
assignment alone never permits writes. This is a narrow exception to presentation-only
viewer profiles. The assignment Save flow confirms newly expanded permissions before
persisting. Native tenant WRITE, same-tenant and caller-readable assigned assets are
required to configure delegation; generic viewerWorkspace replacement is blocked.
Deployment/user role display labels must never authorize annotations.

Reuse the existing TwynIX downtime router and journal. Its access endpoint reports
separate canAnnotate/canPrepare capabilities; preparation remains native tenant WRITE
only. Reason writes require native tenant WRITE or the explicit verified caller's
per-asset delegation, plus current native read access to that MACHINE and its finalized
report. The existing server credential may persist only the validated downtimeReview
attribute for a delegated reason append after permission/access rechecks. It must never
provide source telemetry access, preparation, model edits, arbitrary attribute writes,
RPC or altered KPI/report data. All evidence reads and readback remain caller-authorized.
This narrow delegated persistence exception supersedes the earlier administrator-only,
caller-token-only annotation rule; other write policies remain unchanged.

Retain trusted native caller identity/server time, strict payload fields, READY/report
fingerprint checks, event revision conflicts, idempotent retries, immutable correction
history, journal size limits and per-asset locks. Permission failures grant no editing.
The POC supports one proxy process; permission/journal checks are not distributed atomic
transactions or tamper-proof records against a direct privileged administrator.
Legacy proxies retain administrator-only editing; operator delegation requires the
new combined proxy extension and an explicitly saved assignment. Do not automatically
expand native privileges or enable delegation on live accounts during UI verification.

Activation decision (2026-10-07): keep all viewers read-only for now. Do not enable
canAnnotateDowntime on any live account without a later explicit approval naming the
user and asset. The prepared permission controls remain available for future activation;
administrators retain their existing audited reason workflow.

### Calendar removal UX — 2026-10-07

Provide visible Edit schedule and Remove calendar actions. Calendar removal confirms an
explicit effective date and appends an empty schedule through existing authorized
preflight/readback, retaining historical reporting definitions. Default to tomorrow in
the saved timezone or after the latest future revision. Suppress overnight carryover on
the removal date with a whole-day empty exception. Do not delete historical revisions,
telemetry or Generator chains. Set up calendar resumes scheduling through a later revision.

Calendar periods support click-to-edit and confirmed draft deletion in their entry dialog.
State the recurring scope and effective date. Saved-period clicks start the append-only
revision flow before editing the copied definition; edits/deletions persist only through
Save calendar. Exception deletion restores the underlying weekly schedule.

Calendar editor consistency: calendar periods, break shading, Shifts and Exceptions must
all use the same selected schedule revision. Start with the currently effective schedule,
label future and previous selections, and hide periods from other revisions in the editor.
Saved schedules retain their effective boundaries; operational timeline projections and
historical KPI definitions are unchanged. Editing copies the selected schedule into a new
append-only revision without rewriting historical data.

### Replace pending schedules from today — user-approved 2026-10-07

A replacement calendar may start today in the existing saved timezone, even when later
pending revisions exist. This supersedes the strict append-after-last rule for this explicit
replacement workflow. Preserve every revision before the replacement date unchanged;
replace revisions starting on or after that date with one fresh revision. Never select a
past local date. Confirm superseding pending plans and explain that a today replacement
changes the whole day's planned-time basis. Completed reports remain unchanged. Reuse
calendar-only preflight/readback and draft protection; do not delete telemetry, historical
reporting definitions or calculations. Timezone changes require a separate migration.

### Direct calendar editing — 2026-10-07

The main Calendar view shows the date-effective timeline across saved plans and the current
draft. Selecting time or clicking an editable period starts a dated draft directly, without
an intermediate revision modal. Keep optional Weekly patterns and Date overrides views
for recurring definitions; do not label their definition counts as visible calendar periods.
Direct edits insert/replace one today/future revision while preserving all later pending
plans and every earlier saved revision. Persist through existing calendar preflight/readback.
Deletion remains confirmed and draft-only until Save; cancelling an initial entry form
removes its unmodified auto-created draft. Saved periods retain their effective dates.
This replaces the selected-revision-only main calendar projection; operational calculations
and history remain unchanged. Historical deletion remains unapproved pending clarification.

Historical editing decision (2026-10-07): the user explicitly confirmed completed days
remain read-only. Permit direct calendar changes only today and in the future.

Weekly recurrence correction (2026-10-07): applying/deleting a weekly pattern establishes
that pattern from its effective date onward and supersedes later pending schedule revisions.
Show the upcoming-plan count in the period form and confirm replacement at Save. Otherwise
older empty future revisions can silently stop selected weekday recurrence. Date-specific
edits keep the targeted-plan workflow and preserve later plans. Completed days are unchanged.

### Holiday / shutdown ranges — approved 2026-10-07

Calendar provides a Holiday / shutdown modal with a name and inclusive start/end local dates.
Expand at most 100 days into existing whole-day empty-window exceptions, stored only in
productionCalendar. Preserve earlier definitions and all pending weekly plans; insert a
fresh dated revision when needed and apply closures to each date-effective future revision.
Future date-override-only changes may update pending revisions without changing their shifts,
timezone or effective boundaries. Existing same-date overrides are replaced explicitly by
this action; normal scheduling resumes after the last closure date. Completed days remain
read-only, schema capacity errors retain the form, and changes remain drafts until the normal
calendar Save/preflight/readback. Show named all-day closures in the calendar. Reuse existing
ThingsBoard whole-day exception handling for availability and overnight carryover: holidays
are excluded scheduled time, never industrial state or downtime. A fully closed day is
NO_PLANNED_TIME with no availability percentage. No new calculator, holiday asset or proxy
endpoint is introduced.

### Downtime journal capacity correction — 2026-10-08

Preserve all downtime intervals, processing checkpoints and immutable annotations when
resolving the reported 180 KB journal capacity failure. The existing protected
`downtimeReview` attribute may use a schema-v2 gzip/base64 persistence envelope containing
the unchanged schema-v1 journal. Keep small legacy journals plain; decode both versions on
proxy reads and caller-authorized frontend attribute reads. Confirm native writes by decoded
journal readback. Keep the stored envelope bounded to 180,000 UTF-8 bytes, decompressed data
to 2 MiB, and existing 62-day/2,000-event guards. Reject corruption/oversized expansion and
fail without eviction at real capacity. No event merging, KPI derivation, audit deletion,
new database or permission expansion is authorized. Deploy compatible frontend/proxy code
before compressed saves; legacy decoder-free rollback is unsafe after migration.
Diagnostics distinguish expanded JSON size from stored size. This is a bounded POC storage
improvement, not verified archival or unlimited retention. See tools/downtime-storage/README.md.

### Direct day schedule editor — 2026-10-08

Clicking a calendar date header or an empty day/time cell opens the existing modal as a
Day schedule editor scoped to that local date. Resolve header Date objects in the saved
calendar timezone, not by slicing a UTC date. Seed custom hours from date-effective schedule
configuration, preserving excluded breaks and overnight carryover. Offer No production /
holiday or custom production hours; an existing override can be removed with confirmation
through Use weekly schedule. Dragging a time selection proposes a single day's override,
not a recurring shift. Clicking existing shift events retains the explicit weekly-pattern
editor. Past days remain read-only, cancellation removes a fresh unmodified draft, and all
changes use the existing independent calendar Save/preflight/readback. Keep future pending
plans, telemetry and completed reports unchanged. No runtime calculation is added in Angular.


### Site dashboards — user-approved 2026-10-08

Extend the focused monitoring presentation to dashboards owned by an existing native
FACTORY (Site), alongside unchanged MACHINE dashboards. Add Dashboards to the top navigation
as a separate Site workspace beside the four existing monitoring destinations. Require a configured, caller-readable
Site before continuing in the Site dashboards workspace; administrators may create a Site
through the existing native hierarchy flow. Do not block existing asset monitoring or
automatically create locations. Store a versioned collection in SERVER_SCOPE
`presentation.siteDashboards`, preserving other Site presentation fields. No dashboard
asset, database, native type migration or separate backend is introduced.

Reuse Gridster geometry, Studio toolbar, registered measurement metadata, ECharts gauges/
trends, availability validity gates, camera viewer and existing realtime transports.
Site widgets bind by assetId plus measurementId or registered cameraId, only to native
MACHINE descendants of that Site. Site access never grants asset, raw source, Entity View
or camera access. Respect existing viewer asset assignments in addition to native reads.
Read-only users may browse site dashboards without engineering controls; site editing
requires verified native WRITE_ATTRIBUTES on the owning FACTORY. Native authorization
continues to protect every read and write.

Provide an automatic read-only Site overview (not persisted), named custom dashboards and
a default selection. Status, per-asset availability and today's downtime ranking reuse
grouped native Entity Data observations. Never average percentages, synthesize factory
KPIs or derive state/downtime. Incomplete/outdated/missing results stay explicit. Custom
measurements use the saved definition's unit, precision and range; bind only needed signals
through one grouped telemetry subscription, separate from grouped fleet observations.

Bound configuration to 20 dashboards, 50 widgets each and 180 KB Site presentation.
Validate layouts, bindings and native membership; preflight the expected presentation
and verify readback. Preserve all other Site attributes. This is optimistic single-editor
POC persistence, not an atomic multi-editor transaction. Protect unsaved drafts, confirm
deletion, and require explicit save. Existing asset dashboard schemas remain unchanged.

### Fresh monitoring design — user-approved 2026-10-08

Adopt Study 02 from `mockups/fresh-monitoring/index.html` as the presentation direction.
This supersedes the earlier navy Studio header and generic card-oriented visual foundation:
use a light/dark surface header, quiet text navigation, orange active marker, Inter typography,
neutral warm workspaces, thin separators and small radii. Overview, Assets, Dashboards and
Analysis are the main engineering destinations. Analysis exposes existing availability Reports
and downtime Insights; preserve both routes and features. Root pages do not repeat breadcrumbs;
retain meaningful asset/configuration breadcrumbs and quiet read-only viewer navigation.

Use full-state-color asset tiles with restrained decorative equipment line art, explicit stale
warnings and one gated availability result, including compact tiles. Decorative graphics carry
no telemetry. Availability widgets prioritize a percentage, duration columns and a small segmented
bar over the donut. Preserve validity/freshness/coverage and zero-time semantics, target settings,
unknown/pending durations and timeline inspection. The generated automatic overview gives availability a full-width first row
above current state, measurements and recorded history; saved custom geometry remains untouched.
Keep existing configured branding/palettes,
light/dark switching, native permissions, independent saves, route guards, saved Gridster geometry
and current transports. Never import mockup sample values, data or labels into operational reads.
No persistence/schema, calculation, hierarchy or permission migration is authorized by this design.

### Quiet monitoring chrome — user-approved 2026-10-08

Simplify controls themselves after the Study 02 review. Overview normally shows one Shop floor
heading, one actions menu and the tiles/floor. Search/state/organization filters open on demand;
active scope and Clear filters remain visible so hidden controls never hide an active filter.
Move view settings, view switching, display and refresh into that menu; remove default state-count
buttons and repeated date/context/result labels. Report connection failures/reconnects visibly;
normal connected status need not occupy every header. Preserve source freshness, missing readings,
KPI validity and loading/errors; removing chrome must never present stale values as fresh.

Move global search, alarm inbox, app settings and theme into the existing account menu; retain
Ctrl/Cmd+K, native guards, username/access label and responsive navigation. Asset dashboards keep
Dashboard/Timeline/Alarms navigation and Configure asset for native editors. Put pin, display,
custom-dashboard engineering and occasional investigation actions in one asset menu. Retain routed
dashboard choice when meaningful, viewer assignments, read-only behavior and draft protection.
Do not duplicate Asset configuration labels above the existing property navigator. Availability
keeps invalid/incomplete coverage explicit; normal complete coverage is not another visible badge.
This supersedes earlier always-visible search/state counts/header utility buttons only; no feature,
permission, data-model or realtime/calculation architecture is removed.


### Shared location scope — user-approved 2026-10-08

Replace the removed always-visible ISA-95 navigation with a compact location selector for
Overview, Assets, Reports/Insights and asset monitoring. Open a searchable Material tree on
demand; optional pinning shows it beside the workspace. Default to collapsed. Native FACTORY /
AREA / MACHINE and Contains remain authoritative. Sites/areas scope already caller-authorized
machines including descendants; empty or unavailable selections never silently expand to All.
Selecting a machine opens its default dashboard and preserves the area context where compatible.
Keep selection across task destinations within the signed-in session and reset on account or
connection changes. Asset configuration and focused dashboard editing retain their own navigation.

The tree is browsing only: never grants inherited access or changes placement. Viewers retain
native reads plus existing explicit asset/dashboard assignments; only readable ancestors of
assigned machines may be shown. A failed hierarchy read is explicit and recoverable, while existing
monitoring remains available. External equipmentContext identifiers are separate optional metadata
filters, labelled External identifiers. Native scope is visible independently of those filters.
Reports clear incompatible selection when the user changes location; explicit deep-linked asset
reports remain identified as outside the selected location rather than silently substituted.
Site dashboard defaults may use the selected location's owning Site; persisted custom widget bindings
remain fixed and are never retargeted to another asset/area. No saved layout, hierarchy schema,
permissions, telemetry transport, runtime calculation or proxy changes are introduced.

### Top-level Sites and nested Areas — user-approved 2026-10-18

Sites (native FACTORY) always remain top-level. Reject nonempty parents on Site creation and
reject Site moves; do not convert existing Site types implicitly. Areas (native AREA) can be
created beneath a Site or another Area, with no fixed floor/depth structure. Sites & areas offers
New area from All locations with explicit parent selection, New area within a Site and New
subarea within an Area, preselecting the current container. Show full paths in the parent picker.
Keep existing permissions, native Contains, readback and explicit partial-failure handling.

### Individual Site and Area details — user-approved 2026-10-21

Allow tenant administrators with native location write grants to edit each Site or Area's
human-readable native label and an Area's existing purpose independently of placement. Retain
technical asset.name, type, native fields, children, dashboards and other SERVER_SCOPE attributes.
Merge purpose into the versioned areaProfile without dropping other keys. Read saved details on
open, preflight expected values and verify readback before confirming success. Multiple native
writes are not atomic: retain drafts, expose partial failures and refresh location metadata after
closing. No Site conversion, relation change or new permissions are implied by editing details.

### Monitoring workflow and machine-card reference — user-approved 2026-10-30

Use MachineMetrics as the workflow benchmark, FourJaw for focused simplicity and Tulip's documented
machine grid as the card-layout reference. Engineering navigation is now Monitor / Assets / Analysis.
Monitor groups the existing Shop floor and Site dashboards with local navigation; keep /overview,
/dashboards, /reports and /insights URLs, saved defaults and route guards unchanged. Viewer navigation
remains My assets / Site dashboards with existing assignments and native grants. Analysis is a direct
destination with Availability, Downtime, Shifts, Compare and Loss analysis views; preserve current
asset and period when crossing the existing Reports/Insights routes.

Restore discoverable search, asset-alarm and authorized settings utilities in the header; account
menu retains theme and sign out. This supersedes the earlier account-only utility placement and
four/five-destination navigation. Alarm access retains explicit single-asset scope; do not imply an
aggregate fleet inbox. Asset-local alarm shortcuts retain the current asset. Asset monitoring uses
Overview / Timeline / Alarms, with custom dashboard selection inside Overview and Back to monitoring
from configuration. Existing saved custom defaults remain authoritative.

Shop-floor cards use a darker top name/state band, a solid canonical state-colored body with one
validated availability result, and a compact source-update footer. Preserve Compact / Standard /
Large density, state labels/icons, neutral missing/stale presentation, measurement-only behavior and
all source timestamps/validity gates. Do not copy vendor graphics, add per-asset measurement reads,
infer time in state, introduce OEE or reuse another vendor's state/freshness semantics. The design
reference is https://support.tulip.co/docs/machine-monitoring (Machines grid view). This is a
presentation change only, with no schema, telemetry, backend, grant or saved-layout migration.

### Shared location-picker presentation — user-requested 2026-10-30

Polish the existing location dropdown using central presentation components: PickerPanel for
anchored-popup framing, PickerSearch for search/clear/focus behavior and TwynixTreeRow for tree
geometry/selection. Reuse PickerSearch in the asset switcher and move-destination dialog. Retain
Material/CDK tree, overlay, focus trapping, Escape dismissal and trigger focus restoration. A query
clears on the first Escape; the next Escape dismisses. Consolidate popup actions into one footer,
keep long lists scrollable, show selected location/type clearly and remove duplicate no-match text.
Preserve existing native hierarchy, scope/permissions, pinned navigation and transports; presentation
components must not load data, grant access, store operational readings or implement another model.

### Coherent professional workspace redesign — user-approved 2026-10-30

The user's complete UX redesign request supersedes the earlier warm/green surface styling and
separate location row. Retain Monitor / Assets / Analysis and native routes, while presenting
location as a shared header scope control. Use cool neutral light surfaces and slate dark surfaces,
configurable branded header/actions, Inter, consistent 38px controls, shared search, restrained
6–10px radii and subtle surface elevation. Canonical states retain their explicit labels/icons,
semantic colors, source timestamps and validity rules. Refine full-color cards with compact
horizontal name/state headers, one KPI and a quiet freshness footer; keep all saved densities.

Make fleet search and a single state-filter disclosure discoverable. Retain occasional actions in
one menu, selected-filter feedback and reset. Use the shared picker/search/tree/workspace primitives
across monitoring and engineering. Asset configuration keeps its local property tree, independent
saves, draft protection and explicit return to monitoring. Refine analysis tables, scope controls,
widget framing, setup strips and sign-in through the same tokens. Do not migrate layouts, models,
permissions, branding settings, telemetry, calculations or backend infrastructure. Professional
product references guide interaction patterns, not imported vendor assets or industrial semantics.
See docs/ux-workspace-redesign-2026-10-30.md for validation and acceptance limits.

### Quiet default overview — user correction 2026-10-30

Reduce layout chrome rather than adding more styled controls. The Monitor workspace uses one
contextual heading selector (Shop floor / Site dashboards), not a Monitor heading plus view tabs.
Shop floor has one page-level tool group: Search and filter, and its existing actions menu. Search
and canonical-state selection open together on demand; do not keep a separate search/filter/count
row visible by default. Active criteria and reset remain visible even when the panel closes, and
its trigger indicates active filtering. Escape/Close restores focus to the control that opened it.
Keep layout/density/saved views/display/refresh in existing occasional-action controls.

The account menu contains Find asset, native-scoped asset alarms, authorized App settings, theme
and sign out. Preserve Ctrl/Cmd+K and mobile navigation. This supersedes the immediately preceding
always-visible fleet search and separate header utility icons. Native grants, all existing routes,
telemetry, saved defaults and pinned location scope remain unchanged.

### Flat machine tiles — user correction 2026-10-30

Use square corners and no drop shadow on Shop floor and viewer asset tiles, following the
Tulip-inspired flat machine-grid direction. This overrides the preceding rounded-card treatment
for these tiles only. Preserve state colors, information, density, focus and telemetry behavior.

### State-first machine tiles — user correction 2026-10-30

Prioritize machine identity and reported state over availability. Give the full-width name band
readable typography and the main tile body a large explicit state/icon. Show today’s gated
availability as a small supporting row; retain freshness separately, neutral missing/stale styling,
measurement-only behavior, all densities and accessible names. Viewer tiles also keep availability
secondary to name/state. No industrial value or calculation behavior changes.

### Tulip reference structure — user correction 2026-10-30

Use Tulip's documented Machines grid view as the concrete Shop-floor tile reference: a dark
split header with machine name occupying approximately two thirds and state in the right third,
then a flat full-state-color body with two-column readings. This supersedes the preceding large
state-in-body layout. Use existing gated availability and source freshness for the two body fields;
do not invent tags or state duration to fill the reference's sample content. Keep square edges,
all densities, neutral missing/stale treatment, timestamp tooltips and accessible full names.
Reference: https://support.tulip.co/docs/machine-monitoring (Machines grid view screenshot).

### Task-focused Analysis and asset overview — approved 2026-10-30

Analysis uses one compact workspace header: report selector (Availability / Downtime / Shifts /
Compare assets), authorized asset selection, period, actions and existing Export. Remove the repeated
Analysis title, five always-visible report tabs and boxed filter toolbar. Keep Refresh and Open asset
in Report actions; external-identifier filters remain available with an active-scope indicator.
Downtime Summary (existing /insights) and Events & reasons (existing /reports?view=downtime) form one
investigation workspace, retaining asset and period. Preserve routes, deep-link semantics, comparison
return context, native authorization, setup recovery and export preview/download behavior.

Show the shared report timezone once; retain per-row timezones when results span several zones.
Only show No data / Coverage columns when the loaded range contains missing or incomplete evidence;
all exact values remain in individual day details and exports. Chart gap guidance appears when
unavailable percentages exist. Never hide invalid percentage status or invent period averages.

The generated automatic asset dashboard presents normalized state and its source timestamp beside
the asset heading, removing the duplicate state-only canvas panel. The shared automatic-dashboard
factory supports a presentation-only stateInHeader option used by machineDashboards; persisted custom
layouts and default choices remain unchanged. Keep stateChanges bound to the configured signal so
existing latest/realtime/history subscriptions continue to serve the header. Measurement-only assets
have no fabricated state. Activity-only fallback remains a widget. Group availability values at
readable distances and use flat operational panels; keep missing data, validity, source time, targets,
unknown/pending durations and saved widget geometry. No backend, KPI calculation or model migration.

## Workflow recovery and responsive audit — 2026-10-30

Keep monitoring asset read views under Monitor (My assets for viewers); directory, creation and
configuration belong under Assets. Existing routes and native authorization remain unchanged.
Tree Add actions must first use the existing guarded section navigation so URL, breadcrumb and
selection stay synchronized even when the creation dialog is cancelled. Measurement source dialogs
focus search; only the selected telemetry source shows a checkmark in all picker modes.

Keep required-name validation inline and focus the field without duplicating it in a snackbar.
Browser-filled login fields may be synchronized from the submitted native form before validation;
do not persist credentials or auth tokens. Report details restore focus to their originating day,
and report menus expose the current selection. Mobile automatic availability panels expand to their
content instead of nesting an internal scrollbar; preserve custom dashboard geometry.

## Release hardening — user-requested 2026-10-31

Extend the existing monitoring product with constrained numeric measurement alarm configuration,
engineering diagnostics, controlled native calculation validation, and non-destructive asset recovery
archives. Native ThingsBoard alarm rules own evaluation, duration and clearing; never evaluate live
thresholds in Angular or TwynIX. Rules belong to the MACHINE and resolve only its saved registered
measurement source. Support Device/Asset numeric sources, explicit severity/trigger/clear/delay,
native expression tests, duplicate/modified-rule protection and save readback. Initial configuration
requires tenant administration and native entity/source grants. Do not propagate alarms or create
notification recipients implicitly. Keep native alarm names stable across edits and preserve other
native metadata. Existing measurement display bands remain presentation only.

Diagnostics run on demand for one authorized asset. Inspect model, source timestamps, current report,
calculation metadata and review access/capacity independently of operational monitoring subscriptions.
Controlled synthetic script tests never forward their returned telemetry requests, provision chains
or claim Generator/restart acceptance. Preserve explicit missing/unavailable/incomplete results.

Asset recovery packages include saved Factory configuration and full loaded downtime evidence with
SHA-256 integrity checks. They are not raw telemetry, native-rule/account backups, signatures or a
live restore API. Preserve protected journals, calendars and finalized results. User selected a NAS
path for durable archives; the path is not available yet. Provide explicit mounted-directory archive
initialization, exclusive writes, checksum/readback receipts and no local fallback. Never remove
originals or enable retention cleanup merely because an export was prepared. Full database recovery
and retention pruning remain gated on a configured destination and a successful recovery drill.

Notifications and scheduled reports reuse native ThingsBoard administration and runtime. Provide
native rule inventory and explicit recipient/template/rule handoff through a separately signed-in
console. A browser-local public console origin must never receive the app token or stored credentials.
App PDF presentation preferences are not native report templates; do not claim scheduled app PDF
conversion/delivery until a compatible native template/API adapter and delivery acceptance exist.
No new backend, scheduler, presentation database, telemetry cache or equipment control is introduced.
See tools/monitoring-release/README.md for deployment, verification and remaining boundaries.

### Dense downtime review persistence — 2026-10-31 correction

Live review resume identified the old accumulated 2,000-event/day limit on M11. Support up to
10,000 exact frozen events per day in the matching frontend/proxy release. Keep bounded native
batch extraction, state-total/report matching, source timestamps, 62-day limit, 180,000 stored-byte
and 2 MiB full expanded-journal guards. Never merge/drop events to fit storage or bypass a full
journal. Prefer existing plain/v2 gzip storage; only when necessary use reversible schema-v3
`gzip-base64-event-tuples-v1` for exact native-generated event shapes. Preserve legacy IDs/extensions,
original key order and all annotations. Restore the existing SHA-256 event identity recipe during
decode; this is a transport codec, not frontend event generation or KPI logic. Public journals remain
schema-v1. Deploy compatible readers first and retain v3 decoding during rollback. Compression does
not replace NAS retention or establish live completion; resume and verify after proxy deployment.


### First-class dashboard library — approved 2026-11-01

Use Monitor · Dashboards · Assets · Analysis as the engineering main navigation. Dashboards
opens the unified library at `/dashboards`; preserve existing Site and asset deep routes,
asset defaults and saved definitions. Viewers retain assigned read-only access. The library
indexes caller-readable native FACTORY/MACHINE presentation metadata using paged Entity Data
queries, without per-asset telemetry loads or live subscriptions. Search and browser-local
favorites are presentation conveniences and never access grants.

Generic dashboards belong to an existing native FACTORY Site and remain in its SERVER_SCOPE
`presentation.siteDashboards`; no dashboard asset, database or parallel backend is introduced.
Require a configured, writable Site before creation. Reuse the existing Gridster editor and
registered measurement/camera sources. New dashboard schemaVersion 2 carries an explicit scope:
`{kind:'site'}`, `{kind:'area',areaId}`, or `{kind:'assets',assetIds}`. Area/asset references must
remain native Contains descendants of the owning Site. The collection remains schemaVersion 1.
Existing dashboard schemaVersion 1 retains its entire-Site semantics without migration. Older
clients reject version 2 rather than silently broadening scope; deploy compatible readers first.
Header location selection filters library discovery and never retargets fixed widget bindings.
Native authorization, viewer assignments, source permissions, optimistic preflight/readback,
limits and unsaved-draft guards continue to apply. Scope changes must reject existing bindings
that would leave the selected scope. No live grants are expanded.

### Separate asset configuration from dashboard engineering — approved 2026-11-01

The asset editor contains identification/properties, nameplate, measurements and typed
capabilities/calendar configuration. Remove dashboard lists, creation, defaults and embedded
read/editor canvases from its property tree. Dashboard engineering belongs to the first-class
Dashboards workspace. This supersedes earlier embedded-dashboard/tree behavior.

Keep existing asset-owned presentation definitions, IDs, geometry, bindings, viewer assignments,
explicit defaults and automatic view unchanged. This is a workflow separation, not a destructive
storage migration. New generic dashboards continue using existing Site presentation storage.
Manage existing asset-associated views at `/dashboards/assets/:assetId`; edit their layout at
`/dashboards/assets/:assetId/:dashboardId/edit`. Redirect old dashboard-engineering routes and
`edit?tab=dashboards` bookmarks, retaining create intent. Native asset edit guards still apply.

The monitoring asset menu exposes its permitted saved dashboards and relevant Site-owned views
whose native scope includes that asset. It provides links rather than retargeting bindings or
copying definitions. Viewers retain assigned read-only scope; underlying native source permissions
remain authoritative. The unified library can filter linked views by asset. Configuration controls
are hidden for viewers. Default asset landing behavior remains unchanged.

Asset dashboard writes update only presentation, comparing its expected loaded value before
writing and reading it back afterwards. Revalidate against current registered sources; do not
rewrite native identity, telemetry definitions, capabilities or calendar when editing a view.
Optimistic preflight is not an atomic CAS; one-editor POC limitations remain. Keep draft guards,
confirmed removal, failure recovery and default-to-automatic fallback when deleting the default.

### Monitoring overviews versus custom dashboards — approved 2026-11-01

Separate deterministic automatic Asset overviews from custom dashboard discovery. The Dashboards
library and Related dashboards asset menu list saved custom views only; do not delete automatic
views or their deep links. Keep existing Site/Area/Asset organization and presentation storage.
Use one Scope column with human-readable Site/Area/asset context instead of a separate Belongs to
column. Browser favorites never grant access, and hidden automatic favorites are not deleted.

The Asset overview tab explicitly selects the authorized generated `__automatic` view, independent
of whichever custom view is currently selected. Its active state must not label a custom dashboard
as the automatic overview. Related dashboards lists authorized custom asset and scoped Site views;
current custom selection remains recognizable. Hide the overview tab when a viewer assignment does
not permit it. Do not expand viewer grants or reset assigned/custom default landing behavior.
Existing explicit defaults, custom IDs, geometry, bindings, bookmarked routes and display rotations
remain compatible. Newly configured assets without custom defaults retain their generated overview.
Generate useful overviews progressively from saved capabilities rather than requiring optional
features to be configured. No telemetry/calculation change or presentation data migration is needed.

Custom asset-dashboard deep links select the Dashboards main task; explicit automatic and asset
root/default routes retain Monitor. Preserve legacy root landing semantics for saved custom defaults.

## Approved Operations workspace navigation — 2026-11-01

The user approved implementing `mockups/operations-workspace` in the actual application.
This revision supersedes older primary-navigation and dashboard-discovery presentation rules.
Use Operations / Reports / Setup. Setup is offered only with existing native engineering or
administrator grants; App settings remains an administrator account utility. Read-only custom
and generated views belong to Operations regardless of their existing URL or storage owner.

Operations has one collapsible native equipment navigator and a shared View selector. The
navigator selects Site/Area context or equipment; selecting equipment preserves its saved default.
The selector offers authorized generated/custom equipment views and existing read-only analytical
views. Browse all views opens the searchable existing catalogue, including generated overviews.
Selecting a location must not retarget any fixed saved dashboard scope or widget binding.
On narrow screens the navigator starts collapsed. Focused dashboard editing hides it.

Setup reuses the existing equipment directory, custom-view catalogue and native guarded editors.
Asset properties/capabilities remain in asset configuration; dashboard design remains separate.
Explicit Edit view and Configure asset actions capture a validated local return URL. Save/cancel
in the standalone dashboard editor returns there; asset configuration retains independent section
saves and a guarded Done action. Site editors opened from Setup return to that context after
save/cancel. Existing bookmarks, schemas, dashboard IDs, layouts, defaults, viewer assignments,
native authorization and source telemetry permissions remain authoritative and unchanged.
No migration, new backend, model storage, telemetry cache or industrial calculation is introduced.

### Dashboard discovery clarification — user workflow correction 2026-11-01

Keep Operations / Reports / Setup, but use explicit Dashboard terminology in the shared selector,
catalogue, creation and editing actions. Setup's presentation tab is Dashboards; retain the existing
section=views URL for compatibility. All dashboards is a visible catalogue action on monitoring
pages rather than an item hidden inside the selector. The fleet selector describes Display (Asset
tiles / Floor layout). Asset dashboard selectors contain only permitted dashboards. Timeline,
Alarms, Shift summary, Downtime reasons and Handover notes use a separate Investigate menu,
retaining existing route handling and native read/write policy. When investigating, provide an
explicit way to return to an allowed dashboard, including a viewer with only one assigned dashboard.
This supersedes the mixed dashboard/analytical View selector only. Preserve saved dashboard IDs,
defaults, layouts, assignments, permissions, bindings and data.

### Optional location filtering — user-approved 2026-11-01

Replace the shell's always-open/pinnable equipment tree with one optional Location filter. Normal
Operations, asset/dashboard readers, Reports and Setup lists use the full content width; do not
show an Equipment reopen button. With no location selected, lists include all caller-authorized
assets. Preserve existing saved tiles/floor preferences, dashboards and defaults. Show location as
secondary active-filter context rather than the main navigation or asset heading.

The on-demand location popup projects only caller-readable FACTORY Sites and nested AREA locations
from existing Contains metadata. Selection filters in place without navigating to a Site dashboard
or an asset. Show active scope and a clear action; never broaden an unavailable/empty location.
Filtering catalogue discovery never retargets a saved dashboard or its source bindings. Explicit
report asset links retain the existing outside-scope behavior. Keep authorized Sites & areas
management in Setup. Preserve native relationships, types, permission checks, viewer assignments,
saved data and calculations. This supersedes the previous shell equipment-navigator requirement
only; the asset configuration property tree and optional native hierarchy remain unchanged.

### Direct task navigation — user-approved 2026-11-01

The user approved replacing the confusing Operations / Reports / Setup presentation with direct
Overview / Assets / Dashboards / Reports destinations. This supersedes previous primary-task,
Setup and Investigate navigation rules only. Overview is the current fleet; Assets opens the
existing equipment directory with native creation/configuration actions and the administrator's
Sites & areas link. Dashboards opens the existing unified catalogue: names open read mode and
separate native-guarded Edit controls enter layout editing. App settings stays in the account menu.

Opening an asset retains its saved default and exposes Dashboard / Timeline / Alarms tabs. Keep
shift, downtime and notes under More with existing capabilities/permissions. Multiple allowed
dashboards keep their named selector inside Dashboard. Do not duplicate catalogue links beside a
first-class Dashboards destination. Read-only viewers retain assigned Overview, Dashboards and
Reports, without engineering controls. Explicit dashboard routes select Dashboards; asset-root
and asset-configuration routes select Assets (assigned Overview for viewers).

Retain old /setup bookmarks as guarded redirects to /machines or /dashboards for section=views.
Preserve other query context and existing validated edit returns. Never change native types,
relationships, saved dashboards/defaults, source bindings, viewer assignments, permissions,
calculations or data as part of this navigation correction. Location remains an optional filter.

### Approved asset dashboard launch revision — 2026-11-01

Asset configuration includes a Dashboard section that selects an existing saved dashboard as the asset-click destination, or None. Store a versioned navigation reference in `presentation.launchDashboard` (`schemaVersion: 1`, native `ownerType: MACHINE | FACTORY`, `ownerId`, `dashboardId`); explicit null means None. This is a reference only: preserve dashboard storage, fixed source scopes, native ownership and authorization. Do not copy layouts or grant source access through a link. Preserve prior saved custom defaults when the new field is absent, but do not automatically launch a generated asset dashboard. New assets start with None. Old explicit automatic-dashboard routes remain readable. Missing or inaccessible selected dashboards fail visibly without silently substituting another dashboard.

The Dashboards catalogue lists all saved dashboards authorized for the caller, regardless of Location or a related-asset query parameter. Generated overviews are not saved catalogue entries. Provide a separate Edit action that opens the main native-guarded dashboard editor. Asset configuration chooses navigation only; dashboard layout editing remains outside the asset editor.


### Reverted visual experiment — 2026-11-01

The user requested reverting the MachineMetrics-inspired redesign. Restore the preceding top bar, full-state-color tiles and existing asset switching. Preserve the prior explicit asset dashboard choice, saved dashboard catalogue, Edit actions, data and permissions.

### Overview card hierarchy refinement — 2026-11-02

Preserve the user-approved top bar. Overview cards retain full state colors; prioritize asset name and reported state in a shared primary area, with availability and source freshness as secondary footer details. Support existing densities and long names, remove redundant labels and retain stale/missing indicators. This changes the prior split-header tile presentation only, with no state derivation, KPI calculation, navigation, permissions or saved-data changes.

## Asset Trends investigation — approved 2026-11-02

Add Trends beside the existing asset Dashboard, Timeline and Alarms sections. Reuse the existing
MachineTimeline controller and synchronized Apache ECharts renderer through an opt-in diagnostic
presentation. The approved global top bar remains unchanged. Trends selects up to three registered
numeric measurements in a staged Material dialog; no arbitrary raw tag/source input or new asset
configuration is introduced. State is the existing normalized MACHINE machineState signal only.

Use caller-authorized, bounded history reads (up to 24 hours; newest 1,000 numeric samples per
measurement and 5,000 state samples) with visible truncation/error/gap evidence and a Load visible
detail action. Preserve actual source timestamps, units and precision; no resampling, conversion,
industrial-state inference or KPI calculation. CSV exports the visible loaded source observations
in long format with explicit truncation flags, without interpolation or synthetic rows. Trend links
carry the asset, fixed time range and registered measurement IDs; normal native access still applies.

Follow live uses the existing grouped ThingsBoardRealtime service and entity resolver for visible
signals only. Its bounded view-local sample arrays merge source-time observations with historical
results; they are not a second authoritative telemetry cache. Pause, zoom investigation, context
change and destruction stop the owning subscription/timer. Reconnection repairs the bounded history;
individual updates never reload the asset model or complete historical dataset. Native recorded
alarms use bounded existing reads and source timestamps; optional markers and ±5 minute focus do
not infer causation, downtime or alarm state history. No backend/proxy changes, native model writes,
saved dashboard migrations, permission changes or new top-level navigation are required.

## Branding logo formats and optional monogram — approved 2026-11-02

The browser-local branding settings accept uploaded SVG, PNG, JPEG and WebP logos up to 256 KB.
Render SVG only as a passive image resource, never inline SVG/HTML or an embedded object. Reuse
one logo-envelope validator and browser image decoder for upload validation and PDF rasterization.
Preserve source aspect ratio within bounded header/sign-in/preview dimensions. A saved empty
monogram explicitly hides its mark and placeholder spacing; it must not fall back to deployment
initials. Existing nonempty monograms and raster logos retain their settings and precedence.
No native asset data, branding permissions, storage version or connection settings change.

## Independent logo sizing — approved 2026-11-02

Branding may persist optional logoScale { topbar, login } percentages. Normalize missing legacy
values to 100/100 without altering the settings version or existing logo. Bound topbar to 50–150%
and login to 50–300%, finite integers. Reuse one passive BrandLogo presentation component in the
shell, sign-in and both live settings previews, with intrinsic aspect ratio and responsive bounds.
Never stretch/crop logos, resize monograms or change the approved navigation/header height. These
are display settings only; PDF logo layout remains controlled by its report template. Include sizes
in existing branding Save/Discard/Reset and unsaved-change tracking, independently of other sections.

## Brand-name visibility — approved 2026-11-02

Branding supports optional boolean showOrganizationName and showProductName, defaulting to true
for legacy settings. Apply these independent visibility choices to topbar, sign-in and settings
previews, without erasing the saved names or changing browser/report identity. Include them in
branding Save/Discard/Reset and unsaved-change handling. Omit empty text wrappers; logo-only headers
use compact brand width. If every branding element is hidden, remove the empty header brand link
and use a centered sign-in layout. Preserve accessible navigation and a named Sign in heading.

## Asset representation image — approved 2026-11-02

Asset details supports an optional uploaded raster image in the existing MACHINE SERVER_SCOPE
`presentation.image`. Reuse bounded local raster processing: PNG/JPEG/WebP input up to 10 MB,
25 megapixels, longest edge at most 1400 pixels and encoded data at most 100,000 characters.
Render as a passive image with contain fit; no external URL, active SVG, new asset, database or
camera source. Existing assets without an image stay valid. Preserve images through presentation
normalization and dashboard edits; portable commissioning templates omit instance imagery.
Upload/replace/remove are drafts until Save image. Reuse native engineering guards, existing
presentation preflight/readback, snackbar feedback and unsaved navigation protection. Save only
presentation, retaining dashboards, defaults, source configuration and other editor drafts.
New assets expose this optional editor after creation. This does not alter overview-card design.

## Asset images in floor markers — approved 2026-11-03

Existing SVG floor machine markers may opt into showAssetImage (boolean) in the bounded floorPlan
attribute. Resolve the image from that authorized MACHINE's presentation.image rather than copying
raster bytes into the floor layout. Read only visible opted-in machine presentations through the
existing caller-authenticated proxy, with bounded concurrency/timeouts and teardown cancellation.
Do not add telemetry sockets, grant access or create assets for images. Preserve marker names,
reported state, source timestamps, click navigation and resize/drag/undo behavior. Images keep
aspect ratio, with name/state on the state-colored marker below. Enabling proposes a readable
marker size as a normal layout draft; small or missing/unavailable images fall back to the standard
marker. Existing layouts without the option retain their prior appearance and geometry.

## Machine Replay — approved 2026-11-06

Add a read-only Replay mode inside the existing asset Trends workspace. Reuse its bounded native
history, configured numeric measurements, normalized state and recorded alarm creation timestamps.
A shared playhead, scrubber, play/pause, 1×/10×/60× speeds and previous/next recorded-event controls
inspect loaded observations only. Keep native source timestamps visible; never interpolate readings,
extrapolate numeric tails, fill missing history or infer state, causation, downtime or KPI values.
State visibility uses the existing historical presentation gap policy, never a new state engine.

Opening replay pauses live follow; returning to Follow live closes replay. Zoom/range/source changes,
hidden documents, long timer suspension and teardown pause playback. End-of-range stops explicitly.
Move only the lightweight ECharts playhead overlay during playback; do not reload history/models or
rebuild complete chart series per tick. Preserve existing sample-limit evidence, CSV semantics,
source authorization, saved dashboards, asset settings and the approved topbar. No replay persistence,
new telemetry cache, camera recording, backend service or native writes are introduced.
