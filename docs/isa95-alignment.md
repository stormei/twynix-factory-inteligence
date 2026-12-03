# ISA-95 alignment: equipment organization

This application uses a deliberately small, ISA-95-inspired equipment organization profile. It does not implement the complete ISA-95 / IEC 62264 information model, B2MML, OPC UA companion model or MES/ERP connector. No compliance or certification claim is made.

## Meaning and authoritative storage

ThingsBoard remains the system of record. Native `FACTORY → AREA → MACHINE` assets and `Contains` relations remain the local asset hierarchy. For deployments using these types, FACTORY can represent a Site and AREA an Area. A MACHINE may implement an equipment role, but a physical machine is not automatically classified as a Work Unit. Enterprise, Work Centre and Work Unit asset types are not introduced in this release.

Machines may carry optional `identity.equipmentContext` grouping identifiers for their operational organization. These describe an externally meaningful role path, suitable for directory filtering and eventual reporting/integration. They are metadata, not another hierarchy database; editing them does not create, move or delete ThingsBoard `Contains` relations. Where a site/area is represented by a ThingsBoard asset, use its stable technical identifier consistently. The native relation editor does not rewrite these optional external identifiers or infer containment from text. Do not populate identifiers from customer branding or telemetry source names.

```json
{
  "equipmentContext": {
    "enterprise": "EXAMPLE",
    "site": "PLANT-01",
    "area": "MACHINING",
    "workCenter": "LINE-01",
    "workUnit": "CNC-POSITION-07"
  },
  "externalReferences": [
    { "system": "ERP", "scope": "equipment", "id": "CNC-POSITION-07" },
    { "system": "ERP", "scope": "physicalAsset", "id": "ASSET-48291" }
  ]
}
```

The above is a fragment of the existing structured SERVER_SCOPE `identity` attribute. No extra per-property ThingsBoard attributes or backend are required. Fields are optional, case-sensitive, trimmed identifiers of at most 128 characters. Blank editor fields are omitted. A machine can have at most 20 external references; each must contain a system, identifier and scope, and exact duplicates are rejected. External references do not grant access or establish a connection to those systems.

`equipment` identifies an operational role/position. `physicalAsset` identifies installed hardware. Manufacturer, model and serial number describe physical identity separately. Do not infer a role ID from a serial number or replace native ThingsBoard IDs. Equipment replacement and assignment history need a dedicated future workflow.

## User workflow

1. Open a machine's Machine details editor.
2. Optionally enter Enterprise, Site, Area, Work centre and Equipment role ID.
3. Add named external references, choosing Equipment role or Physical asset.
4. Save machine details. Reopening restores organization and references.
5. Use organization filters on Machines or Overview. Filters are derived from metadata available in the current query result. An ancestor change resets descendant selections; identical area/work-centre identifiers in different sites remain separate.

Existing machines require no migration and remain visible under unfiltered views. The grouped ThingsBoard Entity Data query retrieves `identity` as a SERVER_ATTRIBUTE alongside derived state telemetry. Telemetry-only updates preserve existing context; an explicit cleared identity replaces it. Malformed grouping metadata does not interrupt realtime. Filtering is client-side over the existing first-100-machine query window, not a claim of tenant-wide reporting/pagination. Overview summary counts follow the selected organization.

Reports and Insights are not extended with fabricated availability metrics. When a logical-history API and approved planned-time basis exist, reporting should reuse this equipment context. State normalization, `machineActive`, and availability calculations remain in ThingsBoard TBEL.

## Future integration gates

- Validate real site/area asset relations and operational grouping identifiers with a customer before hierarchy provisioning.
- Add work-centre or enterprise assets only when a navigation/integration requirement needs them.
- Define a specific ERP/MES exchange contract, permissions and identifier ownership before adding a connector.
- Keep planned-time, production orders, personnel, material tracking and full OEE outside the current feature.

## References

- [ISA: ISA-95 standard](https://www.isa.org/standards-and-publications/isa-standards/isa-95-standard)
- [OPC Foundation: ISA-95 summary](https://reference.opcfoundation.org/specs/OPC-10030/4.2), including the distinction between role-based equipment and physical assets.

## Verification — 2026-09-29

Production build and 51 contract tests pass. Existing bundle/style warning budgets remain. Live verification through the configured TwynIX proxy saved temporary organization metadata and both reference scopes on Machine03, navigated away and reopened the saved values, filtered the directory to 1 of 3 machines, and scoped Overview counts while state telemetry continued updating. An incomplete external-reference draft did not block a measurement save; the draft was preserved and discard restored the saved reference rows. Temporary organization/reference metadata was subsequently cleared, saved, and verified absent from the directory filters; all three original machines remain visible. No site/area relations were provisioned or changed. This confirms the existing identity read/write and grouped SERVER_ATTRIBUTE query paths for this deployed environment, not complete standards conformance or compatibility with other platform versions.

## Native location workspace — 2026-10-06

The approved hierarchy is now Site → optional nested Areas → Machines. FACTORY is displayed as Site, preserving existing native types. AREA may represent a factory floor, production area, warehouse, utilities or another area; levels are not mandatory. Native Contains relations are authoritative, with one containment parent intended per area/machine. SERVER_SCOPE `areaProfile: {schemaVersion: 1, purpose: "Production"}` stores area purpose; allowed values are Production, Warehouse, Utilities and Other.

Assets links to `/organization` (Sites & areas). Administrators create sites/areas and move existing machines/areas through compact dialogs. A location filter in Overview and Assets includes all descendants of the selected container. It is separate from optional equipmentContext metadata filters. Location selection is session-local, not persisted in existing saved views. Applying an existing saved view clears the native location scope.

Hierarchy reads use authorized Entity Data directory pages, up to 10,000 returned asset rows, and batches of four container relation reads. No telemetry subscriptions are added. Unknown relation endpoints are omitted from the visible tree; conflicting multiple parents/cycles produce a warning. Operations reject self/ancestor placement and inaccessible existing parents. Access does not inherit through containment.

Create/move requires tenant administrator experience plus existing native grants. Native writes are not transactional: moves add/confirm the new relation before removing old parents, then read back exactly one parent. A failure may retain both parents; the UI reports partial save and requires refresh/review. Concurrent writers can still race after preflight; this remains a single-editor POC, not an atomic server hierarchy service. Sites and areas each consume one native ThingsBoard asset.

Production build and 234 tests pass. Live sign-in timed out, so native hierarchy creation, relation move/readback, deployed proxy DELETE compatibility and role denial have not yet been accepted against the running service. No native assets or relations were changed during verification. Reports are not yet scoped by the native hierarchy; their existing filters remain in place.

### Collapsible location navigation — 2026-10-06

Sites & areas reuses the shared Studio-style workspace shell. Its Locations header provides an accessible Collapse/Expand control; collapse leaves a 44 px reopening rail and expands the content. The tree remains mounted so selection and expanded branches survive toggling. On narrow screens the navigation stacks above the content and collapses to its header. Production build passes; live visual verification was interrupted by a browser-control timeout.

### Shared monitoring navigator — 2026-10-06

Overview, Assets and standalone machine dashboards now share one collapsible Locations tree in the shell. Site/area clicks open and scope Overview by native descendants; machine clicks open that machine's default dashboard. All locations resets scope. Overview/Assets share this in-memory selection; current saved-view/reset actions explicitly clear it. Remove the duplicate native location dropdown and everyday Sites & areas link. Administrators reach the organization workspace through Manage locations in the tree footer. Optional external equipmentContext filters remain separate, shown only when configured.

The global tree is hidden during asset/dashboard engineering and operator display. The local property tree remains in asset configuration. Clickable native ancestor breadcrumbs open the relevant overview scope; hidden/inaccessible ancestors are omitted rather than invented. Unknown or unavailable selected scope returns no matches, never all machines. Authorized hierarchy metadata is loaded once per authenticated connection context and refreshed explicitly; it is not a telemetry cache. Sign-out/account/connection changes clear metadata and selection; stale asynchronous reads are rejected against the calling token and connection.

Future subtree access uses native ThingsBoard asset/user entity groups and roles, not a frontend tree ACL. A container grant must not automatically grant every descendant; establish explicit machine access and necessary read-only container metadata. Raw source telemetry grants remain separately required. No user permissions were changed in this increment. Reports retain their existing independent scope. Existing floor-plan graphics do not imply Contains assignments; unassigned machines remain visible at the root until an administrator assigns them.

Live navigation checks for this increment: authenticated as the existing tenant administrator; loaded M10/M11/M12 and the existing Shop floor site through the configured proxy; verified collapse/reopen, selected the native site, navigated to Assets, and opened M10's default dashboard directly from the tree. The existing machines have no native Contains assignment to Shop floor, so they remain at the root; floor graphic placement is not a containment relation. No native hierarchy writes or user grants were changed. Build and 234 tests pass. Nested containment/cycle behavior is covered by model tests; real create/move and restricted-user hierarchy acceptance remains pending.

## Navigation revision — 2026-10-07

The global Site/Area/Machine sidebar has been removed at the user's request. Overview,
Assets and standalone dashboards use top navigation and asset selectors. Hierarchy-based
breadcrumb links and implicit location filtering are removed so an invisible selection
cannot hide assets. Native containment and optional equipment context remain intact;
administrators can reach Sites & areas from App settings. The asset configuration tree
is separate and remains available.
