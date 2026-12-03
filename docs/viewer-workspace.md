# Viewer workspace delivery

The viewer flow now includes shared presentation assignments, dashboard discovery,
measurement access inspection, active alarm counts, a current-shift summary, and
selected-asset display rotation. Engineering navigation remains separate.

## Deployment

Apply `tools/viewer-workspace/twynix-proxy.patch` to the TwynIX proxy. The patch was
source-checked against `0c0633b89af559818b1a5fc8732287c81da31c76`; it adds
`GET /api/factory/viewer-workspace` and
`PUT /api/factory/viewers/:userId/workspace` before the generic route policy.
It reuses existing authentication and the existing server credential for the narrowly
scoped own-profile read. No general USER attribute write route is opened.

Run `node --test src/factory-viewers.test.cjs` in the patched proxy and redeploy through
the normal deployment workflow. If the deployed source differs, inspect the diff rather
than forcing the patch. The local proxy checkout has not been modified or deployed.

Configure profiles at App settings → Viewer assignments. These settings choose what
is presented; ThingsBoard role/entity-group grants independently control access.
Explicitly saving an empty asset list removes presentation assignments. No saved
profile preserves the native-authorized legacy experience. Each selected asset must
have at least one assigned dashboard. Landing selection must belong to that list.
Rotation operates within the current asset, requires at least two assigned dashboards,
and starts only after entering display mode.

## Native source access

Measurement access inspection checks the current user's registered sources and exports
an administrator key-access plan. The measurement picker supports ENTITY_VIEW sources.
For a shared device, create a key-restricted Entity View, grant native read access to it,
and rebind the measurement. Do not grant the entire raw device to fix a single key.
No grants or Entity Views were created in this delivery. Management access to M11's raw
spindleSpeed remains a native configuration task. ENTITY_VIEW latest/history/realtime
support still needs acceptance against a real configured view (the live directory was
empty during verification).

## Current shift

Calendar → Current shift availability exposes the existing verified provisioning flow
using `public/availability-current-shift-v1.json`. The chain has nine nodes and publishes
`currentShiftAvailability`, scalar duration keys, a validity flag, and a percentage only
when valid. It keeps an incremental checkpoint with replay/lateness protection.
Viewer Details → Shift summary shows that result and separately loads completed shifts.
No active shift produces no snapshot; a prior shift does not become today's current KPI.

The generated TBEL passed native read-only script fixtures for elapsed time, excluded
breaks, overnight shifts, checkpoint reuse, and both Oslo DST transitions. The new chain
has not been activated on live assets; use the Calendar provisioning control after review.

## Acceptance

- Production Angular build and contract tests pass.
- Five proxy tests cover native permission gating, same-tenant scope, canonical validation,
  save/readback, conflict handling, and caller-only service reads.
- Shared assignment persistence and rotation require the proxy update and a live profile.
- Alarm failures remain explicit; the counts are bounded polling, not a second realtime engine.
- Native permissions, source restrictions, and existing state normalization are unchanged.

Live browser acceptance confirmed the administrator user/asset/dashboard selectors and
landing draft, management's three-asset directory, dashboard preview modal, measurement
access inspection, and current-shift empty state. This management account's alarm count
checks returned unavailable; native alarm read permissions must be verified before that
badge can provide a count. No assignments or native grants were changed during UI checks.
Current values/subscriptions in Shift summary are independent of the completed-shift
history query; an older HTTP result cannot overwrite a newer realtime snapshot.

## Operator reason extension

For new deployments, use the combined `tools/operator-reasons/twynix-proxy.patch` against
upstream `270cb2a5107e8eea511778e28cfd92a4d5237ef5` instead of the older standalone
viewer patch. Optional per-asset canAnnotateDowntime is an explicit constrained write
delegation; all dashboard selection remains presentation only. See
`docs/operator-downtime-reasons.md` for authorization, confirmation and live acceptance.
