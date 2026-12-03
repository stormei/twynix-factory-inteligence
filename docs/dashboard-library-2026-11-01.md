# Dashboard library acceptance — 2026-11-01

The main navigation now exposes Monitor, Dashboards, Assets and Analysis. The root dashboard
route lists existing asset dashboards alongside Site-owned generic dashboards. Existing deep
links, asset defaults, native permission checks and saved definitions are retained.

New generic dashboards require a configured writable Site. The existing Gridster builder
supports entire-Site, native Area or selected-asset scopes. Definitions remain in the owning
Site's presentation attribute; no extra dashboard asset or new storage service is introduced.
Version-1 definitions retain their entire-Site scope. Version-2 definitions carry explicit scope.

## Evidence

- Production build succeeds, with existing bundle/style/CommonJS warnings.
- 333 model/contract tests pass. Coverage includes directory queries, legacy metadata/defaults,
  scoped membership, fixed bindings, viewer assignments, invalid scopes and absent attributes.
- Live administrator browser lists eight existing automatic/custom dashboards from native Site
  and asset metadata without false missing-attribute failures.
- Search narrows the library; clearing restores the list. An existing asset overview opens from
  the library with the reported current state and established dashboard components.
- New dashboard modal lists real writable Sites and native machines. A selected-M10 draft
  opens the reused editor, and its widget Asset selector offers M10 only.
- Navigating away from changed drafts opens the existing unsaved-changes dialog. Verification
  drafts were discarded and no Site presentation/default was changed.
- Responsive verification at 390px keeps dashboard owner/scope visible beneath the name, with
  secondary desktop columns hidden. Desktop viewport restored and library left open.
- Screenshot: output/dashboard-library-2026-11-01/library.png.

## Remaining acceptance

Automatic approval review rejected persisting the verification dashboard, because implementation
permission did not cover creating that specific live configuration. No workaround was attempted.
Live version-2 save/readback/reopen therefore remains unverified. Model validation passes and the
existing preflight/readback save path is reused. This session did not retest each live role or
change any native grant. Existing source authorization and deployment acceptance gates still apply.
