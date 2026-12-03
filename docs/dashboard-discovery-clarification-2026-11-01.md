# Dashboard discovery clarification

User feedback identified that renaming dashboards to Views and mixing analytical pages into the
same selector obscured the existing dashboard feature. Keep the three primary tasks, but restore
explicit dashboard language and visible discovery.

All dashboards now opens the existing authorized catalogue directly from monitoring controls.
Setup's existing section=views tab is labelled Dashboards. Catalogue heading, search and creation
use Dashboard terminology. Asset dashboard choices contain dashboards only; Investigate provides
existing Timeline, Alarms, Shift summary, Downtime reasons and Handover notes routes. During an
investigation, a dashboard is not falsely marked as displayed. A single assigned viewer dashboard
is a return button rather than a static label while investigating. Fleet tiles/floor use Display.

No schemas, defaults, saved definitions, bindings, grants, assignments or calculations change.
Existing native reads, route handlers and draft guards remain authoritative.

Validation: production build and 349 existing tests pass. Live administrator checks confirm Setup's
Dashboards tab, opening the existing Cameras dashboard, separate dashboard/investigation controls,
Timeline navigation and returning to the saved default through the dashboard selector. Live viewer
acceptance of the single-dashboard return branch remains untested in this refinement.
