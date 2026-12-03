# Navigation access audit — 2026-11-01

Live checks used the existing local Angular app and deployed TwynIX/ThingsBoard authentication.
No native grants, viewer profiles, assets, dashboards, defaults or operational data were written.
Test-account credentials were used transiently in the browser and were not saved in this repository.

## Live account matrix

| Access level/account | Observed equipment and views | Engineering/configuration boundary |
| --- | --- | --- |
| Tenant administrator | Existing three machines and native Site/Area hierarchy; App settings and Viewer assignments readable | Setup and App settings available |
| engineer@brunvoll.no | M10, M11, M12; Equipment setup and authorized M10 editor open | No App settings in account menu; direct `/configuration` denied; login return to `/connection` denied after authentication |
| manager@brunvoll.no | M10, M11, M12; four catalogue entries: three overviews and M12 Cameras; custom default opens read-only | Setup hidden and direct `/setup` denied; direct `/configuration` denied; direct M12 dashboard editor denied |
| m10@brunvoll.no | Only M10 in tree, catalogue and report choices; automatic default opens | Setup/configuration/edit controls hidden; direct own asset editor denied; direct M11 automatic dashboard returns Asset not found without foreign content |
| m11@brunvoll.no | Only M11 in tree and catalogue; automatic default opens | Setup/configuration/edit controls hidden; direct Viewer assignments administration denied; direct M10 report remains Requested asset unavailable with only M11 offered for recovery |

Native grants remain authoritative. These deployed users currently retain the legacy native-scoped
presentation behavior when no explicit viewer profile is saved. The audit did not create profiles
or broaden their native scope. Explicit profile narrowing, empty profiles and per-dashboard exclusion
are covered by model fixtures, including a profile that attempts to include a native-inaccessible asset.

Source/device and alarm permissions remain separate. Management/operator raw measurement widgets
and some alarm checks report unavailable under the existing native grants. This is not changed into
an equipment state, and no raw-device/alarm grant was added to suppress it. Restricted users do not
see inaccessible parent locations; absence of a readable parent does not mean physically unassigned.

## Issues fixed

1. Equipment navigation could start while a new token existed but account identity was still null.
   Viewer assignment initialization failed and the tree stayed at Locations unavailable until Retry.
   Navigation now includes user identity in its session key and waits for both token and identity.
   Subsequent M10/M11/management/engineer sign-ins populated the correct tree without Retry.
2. Standalone alarm inventory used native-readable assets without applying explicit viewer profile
   narrowing. It now waits for assignments, filters choices and rechecks the selected asset before
   the alarm request. Embedded alarm reads use the same defensive selected-asset check.
3. Site view selectors/direct routes did not apply the catalogue's viewer scope and bound-source
   filter. They now reuse the same metadata/index filtering and intersect it with native-readable
   equipment before offering or selecting a view. Hidden views do not change saved defaults.
4. Restricted accounts saw Unassigned when their native grants simply hid the real parent. This
   administrative placement label is now restricted to configuration administrators.

## Validation

- Production build passes with existing size/CommonJS/template warnings; budgets were not relaxed.
- All 348 contract/model tests pass (eight new role/scope cases).
- New fixtures cover all four access experiences, both operator inventories, native group-scoped
  editing, engineer administration denial, explicit dashboard narrowing, empty assignments and
  foreign Site bindings. Live sign-in checks verify the initialization-race correction.
- Account switching clears previous account navigation and viewer scope; no other operator's
  asset appeared in the subsequent operator's tree or catalogue.
- Evidence: `output/navigation-access-audit/engineer.png`, `management.png`, `m10.png`, `m11.png`,
  and `m11-catalogue.png`. M10's first image predates the administrative placement-label correction;
  subsequent live sign-ins verified the quiet corrected tree.

## Limits

This is navigation/read-access acceptance, not a destructive write or penetration test. No trial
asset/configuration mutation was submitted. Site restrictions with explicit profiles use fixtures;
these restricted live users do not have the necessary native Site grants for that scenario.
The existing unauthenticated `/connection` bootstrap remains available for choosing the local
login endpoint; an authenticated engineer is denied that route and the administrator App settings.
This does not turn browser-local connection preferences into a server-managed security boundary.

The original administrator session was restored after testing, with Factory scope, Floor layout
and collapsed equipment navigation. No connection, appearance, saved-view or native data was changed.
