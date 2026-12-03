# Operator downtime reasons

The asset Details menu offers Downtime reasons: a focused queue of server-frozen stops
from the most recent seven available completed daily reports in a bounded ten-day read.
Needs reason is the default; All stops includes prior classifications and their audit
history. A short reason and optional note use the existing revision-safe dialog. No
frontend state/stop calculation or current-day event generation was added.

## Authorization and deployment

Current inspected upstream: `270cb2a5107e8eea511778e28cfd92a4d5237ef5`.
`tools/operator-reasons/twynix-proxy.patch` is the combined deployment patch for this
revision. It includes the pending viewer workspace extension; do not also apply the
older `tools/viewer-workspace/twynix-proxy.patch`. Run `git apply --check`, apply and
run the proxy's existing `npm test`, then follow the existing manual deployment process.
If a deployed checkout differs, inspect/merge the patch rather than forcing it.
The original local proxy checkout has not been modified, committed or pushed.

In App settings → Viewer assignments, select a user and asset, then explicitly enable
Assign downtime reasons. Newly expanded delegations receive a named confirmation.
Existing native role/entity permissions must allow reading that MACHINE and its report.
Do not give operators generic ASSET WRITE_ATTRIBUTES to enable this feature.

The optional per-asset canAnnotateDowntime flag is stored in the canonical USER profile.
The dedicated save route requires native tenant WRITE and same-tenant validation.
Generic profile replacement is blocked. The downtime access endpoint distinguishes
annotation from preparation; preparation remains administrator-only. Runtime reason
requests verify native asset read access, current profile scope, finalized report
fingerprint and expected event revision. They reject spoofed actor/time/boundaries and
append the trusted native user/server timestamp. Delegated writes use the existing
proxy server credential only for this journal append; evidence/readback use the caller.
No credentials reach the browser and no native role grants are broadened.

Old proxies keep operator review read-only and preserve the existing administrator flow.
Deploying code does not itself grant any account annotation rights.

## Limits and acceptance

Only prepared completed-day stops are classifiable. Current-shift/live stop reasons need
an authoritative incremental event contract before implementation. M11's previously
reported 180,000-byte journal limit remains unchanged; generation/corrections fail visibly
at capacity rather than deleting evidence. Storage, report revisions and one-process lock
limits follow the existing downtime journal. Direct privileged ThingsBoard writes can
bypass proxy policy; this is an operational audit history, not a tamper-proof ledger.

Production Angular build and app/model tests pass. The proxy suite passes native grant,
explicit delegation, tenant/asset scope, denied preparation, revocation, spoofed payload,
conflict/idempotency and readback tests. Live operator writes still require deployment
and explicit per-account/per-asset approval; no live reasons or delegations were changed.

### User activation decision

On 2026-10-07 the user explicitly chose to keep all viewers read-only for now. No test
user was granted annotation access. The permission controls are reserved for a later
explicit activation decision; the current viewer stop queue remains inspection-only.

Live browser checks confirmed the M10 operator can open Details → Downtime reasons and
inspect the explicit read-only/missing-preparation state. Its authorized deep link was
rechecked after fixing an initialization race in viewer-profile readiness; scope now waits
for the active read and aborts on an account change. No reason was invented for real stops
and no account's delegation was saved. The prepared suite reports 248 app tests and 79
proxy tests passing; the combined patch passes clean application checks at the inspected
upstream revision. Live delegated writes remain intentionally unactivated.
