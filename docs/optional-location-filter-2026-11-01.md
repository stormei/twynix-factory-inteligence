# Optional location filtering

Replace the shell's equipment tree and pin/reopen controls with the existing header location
selector. Sites and Areas remain native organization metadata managed through Setup. Asset property
trees inside configuration are unchanged.

The selector uses an explicit filter-only mode: project only readable Sites and Areas, choose
without router navigation, keep active scope visible, and clear without retargeting a saved
dashboard. Normal unfiltered tiles show All assets; filtered lists show Assets. Floor/tiles settings,
dashboard layouts/defaults, Contains relations, authorization and calculations are unchanged.

Validation: production build and 350 tests pass, including a new location-only projection test for
nested Areas, source immutability and restricted hierarchy preservation. Live administrator checks
confirmed no sidebar, Sites/Areas-only popup, Site selection remaining on /overview, correct empty
scope, clear recovery, and Setup's authorized Sites & areas link. Selecting BMo-Facility while
Cameras was open retained the exact M12 dashboard URL, selected dashboard and widgets. No native
writes were submitted. The final overview is unfiltered with the popup closed.
