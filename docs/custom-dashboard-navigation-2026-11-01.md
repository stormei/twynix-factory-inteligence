# Automatic monitoring and custom dashboard navigation

Approved 2026-11-01. The dashboard library and Related dashboards menu now list only saved
custom views. Automatic Asset/Site projections, saved definitions, defaults, IDs, favorite IDs,
viewer assignments and bookmarked routes remain intact; no presentation data is rewritten.
The single Scope column identifies Site, Area, named asset or selected-asset count, replacing
Belongs to. On mobile, scope appears beneath the dashboard name.

Asset overview explicitly selects the authorized generated view and receives the active marker
only for that view. Related dashboards contains permitted custom asset and relevant Site views.
Existing custom landing defaults remain honored. Unassigned automatic views are not offered to
viewers. Generated views remain progressive projections of saved configuration, without a new
commissioning gate or industrial calculations. Custom deep links select the Dashboards main task;
asset root/default and explicit automatic routes remain Monitor. Legacy default asset-root links
retain their landing behavior even where the saved default is custom.

Validation: production build and 339 model/contract tests pass. Live administrator checks cover
the custom-only library, readable Scope, preserved Cameras default, direct custom → automatic
navigation, Related dashboards without generated duplicates, Timeline → automatic return and
asset-filtered custom discovery. No live configuration write or grant change was performed.
Restricted-account live acceptance remains separate from existing assignment-model tests.
