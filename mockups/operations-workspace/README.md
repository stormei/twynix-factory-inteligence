# Operations workspace — clickable navigation concept

A standalone prototype for evaluating the proposed Operations / Reports / Setup structure.
It does not change Angular routes or connect to ThingsBoard, TwynIX, telemetry or live accounts.
All readings, reports, events and permissions are simulated fixtures, visibly labelled in the UI.
Role switching is a prototype control, not an access-control implementation.

Start from the project root:

```sh
python3 -m http.server 4305 --bind 127.0.0.1 --directory mockups/operations-workspace
```

Open http://127.0.0.1:4305/. The static preview is also self-contained for opening index.html.
Inter is bundled locally. There are no network scripts, external images or credentials.

## Design to evaluate

- One Operations workspace, equipment context on the left and one consistent View selector.
- Site/Area/equipment navigation changes context and selects that context's Overview.
- Overview, Timeline, Alarms and named custom views share the same selector.
- Browse all views searches permitted views; selecting one establishes its fixed context.
- Reports retain equipment and period when drilling into Operations and returning.
- Setup and explicit Configure equipment / Edit view are reserved for the simulated engineer.
- Editing hides equipment navigation and restores the exact originating page, context and view.
- Cancel/navigation protects changed drafts; Save changes affects preview memory only.
- Read-only operator opens assigned M11; manager sees the site and reports.
- Collapsible equipment navigator, light/dark preview, desktop/mobile layout and native dialogs.

## Clickable journeys

1. **Operator:** select Operator in the bottom preview control. Use View to switch Overview →
   Alarms → Timeline → Maintenance. Browse all views must contain M11's views only. There is no
   Setup or configuration action.
2. **Manager:** select Manager. Open M11 from the floor or tree. Open Reports, select M12 and
   Last 31 days, choose Investigate, then Back to report. Equipment/period must remain selected.
3. **Engineer:** select Engineer. Open M11, configure equipment, change a name, Cancel and confirm
   discard. Reopen, change and Save; return to the originating Operations view. Select Maintenance,
   Edit view, add/reorder a sample widget and change its title. Save/Cancel returns to Maintenance.
   Setup provides centralized Equipment and Views lists using those same editors.

Widget dragging is illustrative and supports left/right keyboard reordering. Numeric values and
charts remain static examples. Name/description and widget drafts can be saved in memory; the
remaining configuration sections illustrate placement rather than provisioning behavior. PDF export
is a labelled handoff, not an implemented export. Reload clears changes; Reset restores fixtures.
This is not a production router, native authorization implementation, KPI engine or full editor.

## Reference principles

- Tulip: engineering/configuration is distinct from shop-floor use:
  https://support.tulip.co/docs/shop-floor-management
- MachineMetrics: floor overview → equipment investigation → designed views:
  https://docs.machinemetrics.com/docs/product-guides/dashboards/

The functional organization is inspired by those workflows. No vendor assets, templates or product
code are included. The live monitoring architecture, permissions, defaults and saved data stay intact.

## Production gate

Evaluate these three journeys with users before replacing live navigation. Any production change
must retain native source authorization, viewer assignments, generated views, existing custom
defaults, saved layouts, calendars, deep links and unsaved-work guards. Fixed view bindings must
never silently retarget when equipment context changes. This prototype does not approve a schema
migration, new backend, control/RPC or new calculation architecture.

## Browser checks completed

- Operator: only M11 in the equipment navigator; no Setup or configure action; Alarms opens
  through the same View selector. Browse all views contains M11 overview/Maintenance/Temperatures
  and excludes other equipment and workshop views.
- Manager: M12 / Last 31 days → Investigate → Back to report restores M12 / Last 31 days.
- Engineer: equipment name draft → Cancel → Discard returns to the original M11 overview;
  saving a description in memory also returns there. Maintenance → Edit view → add Gauge →
  bind Power updates the sample to 2.1 kW. Save returns to Maintenance with the edited widget.
- Browse all views → Workshop status establishes Site/BMo context rather than rebinding M11.
- Phone-width (390px) read-only overview has no horizontal page overflow; navigation collapses.
- Desktop light/dark surfaces, state labels and editor/return modes inspected.
- Final preview reset to Engineer / BMo / Shop floor, with temporary viewport override removed.
- JavaScript syntax and Prettier formatting checked. No Angular build was required: no application
  source, live model, role, credential or operational configuration was changed.

Screenshot: `output/operations-workspace-concept/shop-floor.png` in the project root.
