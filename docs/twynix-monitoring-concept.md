# Focused machine monitoring concept

Latest approved direction: 2026-10-16 measurement-only equipment extension, retaining the 2026-10-06 focused monitoring foundation. This supersedes the earlier same-day multi-domain SVG/HMI migration proposal.

Deliver a standalone, white-labelable monitoring product for small machining workshops. TwynIX Studio remains the broad engineering platform. Keep the strong shared idea: register measurements, display metadata, properties, calendars and cameras once on the machine; generate useful monitoring views from that configuration. Custom dashboards remain optional engineering work.

## Product boundary

The user reaffirmed on 2026-12-02 that TwynIX HMI remains a separate product. Continue improving
this focused monitoring application; no HMI editor/runtime migration or equipment control is added.

Focus on machine availability, state history, downtime investigation, native alarms, registered measurements, cameras and reports. Preserve existing dashboards and factory floor layouts. Pause new SVG/HMI migration, generic advanced twin editor work and a new presentation database. No RPC/equipment control or full OEE/performance/quality calculations.

ThingsBoard owns assets, permissions, relations, telemetry, alarms and calculations. Existing TwynIX proxy access remains authoritative. Angular presents and configures; it never derives industrial state. Bounded ThingsBoard history remains the current POC source, with IoTDB intended for long-term history. Branding stays independently configurable.

## Organization and workflow

Use Site → optional nested Areas → Machines. A small workshop can place machines directly in a site; a larger deployment can use floor and production-area levels. Warehouses, utilities and other areas use the same AREA type with an explicit purpose. Native FACTORY assets appear as Sites without a destructive type migration.

Approved 2026-12-01 navigation: Monitor / Dashboards / Reports, with Configure as an engineering
utility and App settings in the administrator Account menu. Monitor offers Tiles/List/Floor layout
from one existing authorized inventory. Its Location picker is a local, optional list filter;
it does not scope Reports, Configure or the dashboard catalogue. Sites and nested Areas remain
in configuration with native Contains relations and grants. Asset pages retain identity while
switching Dashboard/Timeline/Trends/Alarms/Notes. Explicit opening-dashboard references, legacy saved
custom defaults, None and fixed dashboard source bindings are preserved. See
`navigation-model-2026-12-01.md` for the approved interaction model.

Containment does not grant access. The four existing access experiences and native grants remain unchanged. Creation and moves initially belong to tenant administrators. Native relation edits are multiple requests with preflight/readback and explicit partial-failure recovery, suitable for one editor at a time; no atomicity or concurrent-editor guarantee is claimed.

## Current acceptance

The hierarchy implementation builds and the 234-test suite passes, including cycle, placement and descendant scope cases. Live sign-in through the configured proxy timed out during verification. Native create, move, readback and denied-operation acceptance remains required before calling the hierarchy production-ready. No dummy native assets were created.

Next: validate the real workshop organization with one chosen site and its areas, then verify scoped monitoring and administrator/non-admin workflows on the deployed service. Add enterprise/work-centre modeling or ERP/MES exchange only for a demonstrated requirement. This is ISA-95-inspired organization, not a standards compliance claim.


## Measurement-only equipment extension — 2026-10-16

Tanks, environmental points, meters and general assets may register measurements and dashboards
without state or availability. New assets start with a small starter selector and a monitoring
purpose. Type is descriptive; state/activity/camera capabilities remain optional. Configured
machine features cannot be removed by changing this setup intent. Existing models without a
purpose retain the machine workflow, with no native-type or saved-layout migration.

The compatibility profile still stores equipment as native MACHINE. An environmental point may
belong beneath an existing AREA through native Contains. This is the supported way to monitor a
room/area in this iteration; direct editing of telemetry definitions on the AREA container is not
yet exposed. No additional generic asset schema or location permission inheritance is introduced.

Common measurement presets supply QUDT metadata after source selection and unit confirmation.
Automatic dashboards inherit ranges/precision/units, and saved templates retain that metadata.
Energy presets display source readings only; consumption calculations, tariff/solar features and
new alarm-rule provisioning remain outside this change.

### Navigation revision approved 2026-11-01

The approved clickable Operations workspace is now the navigation reference: Operations / Reports /
Setup, one equipment tree, one View selector and a searchable view catalogue. Engineering uses
Setup's Equipment / Views sections. Generated overviews and custom views are Operations choices;
saved source bindings, defaults and authorization remain unchanged. This replaces earlier global
navigation decisions only, and does not expand monitoring into a generic application/HMI platform.
