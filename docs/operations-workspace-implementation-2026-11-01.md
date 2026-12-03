# Operations workspace implementation — 2026-11-01

Implemented the approved clickable concept in the existing Angular app, retaining all native
asset/dashboard routes, storage schemas and permission checks. No migration or live model writes.

- Operations / Reports / Setup task navigation, with Setup gated by existing native engineering
  grants. Existing read routes, including custom asset and Site views, remain under Operations.
- One shared View selector across shop floor, equipment, viewer landing and Site dashboards.
  Browse views reuses the metadata catalogue and includes generated overviews; Setup's Views
  section manages custom views. Viewer catalogue and equipment choices retain existing assignments.
- Collapsible caller-authorized equipment tree, Site default navigation, Area filtering and
  equipment default landing. Fixed dashboard scopes and source bindings are not rewritten.
- Setup reuses Equipment and Views, with existing native editors. Equipment rows configure;
  view rows edit; separate management retains default/duplicate/delete actions.
- Safe local return links retain exact operational view or Setup section. Existing draft guards
  remain active. Asset section saves stay independent; Done returns to the originating context.
- Equipment navigation is hidden in focused dashboard editing; mobile primary navigation and
  equipment collapse remain available. App settings and account/theme utilities remain separate.
- Reports now applies existing viewer equipment assignments before offering report choices.

## Verification

Production build passes, with existing size/CommonJS/template warnings. All 340 contract/model
checks pass, including navigation grouping, legacy routes and safe return URL tests. No budgets
were relaxed. Removed obsolete asset-tab styles to stay within the existing hard stylesheet budget.

Live administrator checks in the running app:

1. Alarms → Timeline using the View selector; exact route/query retained.
2. Configure equipment → unsaved temporary display-name edit → Done → Stay retains draft.
   Done → Leave without saving restores the exact originating timeline. Nothing saved.
3. Tree selection of M10 opens its existing automatic default.
4. Tree selection of M12 opens its existing Cameras custom default with its saved widgets.
5. Edit view hides equipment tree. Done restores the same M12 default.
6. Setup → Views → existing Cameras editor → Done returns to Setup's Views section.
7. Browse all views includes authorized generated and custom entries and existing default marks.
8. Site selection opens BMo's existing default; Area selection filters the shop floor.
9. Reports loads existing availability records and retains explicit equipment and 7/31-day URL scope.
10. Narrow viewport: mobile task menu works, equipment tree closes, Site widgets remain readable.
    Restored normal viewport afterwards.

Proof: `output/operations-workspace/actual-operations.png`.

Not claimed: fresh end-to-end checks with every restricted account, live save/delete tests, a full
accessibility audit, or production deployment. Readback/save/default/permission contract tests pass;
existing production records and native grants were not changed during this navigation verification.

## Restricted-account follow-up

Live access acceptance is now recorded in `navigation-access-audit-2026-11-01.md`: all four access
levels, including M10 and M11 independently. Fixed account-identity initialization timing, explicit
viewer alarm filtering, Site selector/catalogue scope consistency and restricted placement labels.
The follow-up production build and 348 tests pass. Native grants and saved records remain unchanged.
