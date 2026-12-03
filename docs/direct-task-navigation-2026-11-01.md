# Direct task navigation

## Approved structure

- Overview: current authorized fleet and optional location filter.
- Assets: equipment directory, creation/configuration and authorized Sites & areas management.
- Dashboards: read catalogue with separate Edit and Manage actions and native writable-Site creation.
- Reports: existing historical reports and period selection.

Read-only users retain assigned Overview, Dashboards and Reports without asset engineering or
application settings. Asset-root links preserve saved defaults. Local Dashboard / Timeline / Alarms
tabs replace Investigate; More retains existing shift, downtime and notes. Multiple allowed dashboard
choices remain inside Dashboard. Remove duplicate inline catalogue shortcuts.

Old Setup URLs remain guarded and redirect to Assets or Dashboards for section=views. Preserve other
query context and safe editor returns, including /machines as an explicit local return target.
No native data/default/schema/relationship/grant/assignment or calculation migration occurs.

## Verification

Production build and 349 tests pass. Route tests cover one active destination per direct/legacy
asset-dashboard/editor path, rejected external/editor-loop return URLs, and native access fixtures
for administrator, engineer, management and both assigned operators. The count changed from 350
because three obsolete navigation tests were replaced by two broader route/access tests.

Live administrator checks: four main destinations; Assets directory and Sites & areas entry; M12
opens its existing Cameras default with the same four widgets; Timeline and Dashboard tabs retain
the asset/default; catalogue names open read mode; Edit Cameras opens the separate editor and Done
returns to /dashboards without a save. No configuration, creation, deletion or permission write was
submitted. Current native deployment/source access remains authoritative.

Legacy bookmark checks also passed after native sign-in: /setup redirects to /machines and
/setup?section=views redirects to /dashboards. Catalogue Cameras opens read mode; its separate Edit
action opens the builder. Current session is left on Assets. No live restricted-account sign-in
was repeated for this correction; native-boundary fixtures pass and the existing guards remain.
