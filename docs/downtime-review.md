# Downtime review

Reports → Downtime review lists a selected machine's completed-day scheduled losses, sorted by duration or time, with an Unassigned filter and 50-row pages. A modal assigns Maintenance, Waiting for material, Setup, Breakdown or Other, an optional note, and exposes revision history. Failed saves retain the draft. Clearing a reason appends a revision; it does not delete history. Insights ranks classified and unassigned durations for the selected completed-day range and links back to review. CSV exports intervals and their latest reason evidence.

## Authoritative boundaries

`tools/downtime-review/build-spec.mjs` derives the fixed TBEL from the existing daily calculator. It uses the same calendar windows, excluded breaks, canonical states and sample expiry. Same-state adjacent scheduled pieces merge in TBEL; missing/expired coverage and breaks do not bridge. All non-RUNNING canonical states can contribute scheduled downtime. Do not use the frontend state chart's adaptive continuity heuristic for these events.

The TwynIX extension reads an existing finalized report and its unchanged calendar, orchestrates batches of at most 1000 raw observations, and executes only the shipped TBEL. It never accepts arbitrary scripts, event bounds, calendar overrides or percentages from callers. Completed server-emitted intervals are transported into the journal, with only the last interval carried into the next TBEL invocation; the deployed script argument limit is 100000 symbols. The exact finalized report fingerprint, period/calendar revision and per-state/totals must match before a day becomes READY. Mismatched history cannot replace the report. No telemetry or rule chain is changed.

## Persistence, authorization and audit

The MACHINE's separate `downtimeReview` SERVER_SCOPE attribute stores a versioned journal, frozen events and append-only reason revisions. Trusted server metadata comes from `/api/auth/user`, not request headers or frontend usernames. Every reason write verifies the source report fingerprint and expected event revision, then reads the journal back. Idempotent request IDs permit retry after an uncertain response. Generic SERVER_SCOPE writes to this attribute are rejected by the patched proxy. Native ThingsBoard permissions apply through the caller token; no service/admin token escalation.

POC scope: TENANT_ADMIN preparation/writes; existing ThingsBoard-authorized attribute reads remain available to viewers. One proxy process with per-machine locks is supported; multi-process/replica atomicity is not established. This is operational revision history, not a tamper-proof compliance ledger: a privileged direct ThingsBoard administrator can bypass the proxy. Protect direct administrative access and configure ThingsBoard audit retention separately. Journal limits are 62 days, 2000 intervals per day and 180000 serialized bytes; the limit fails visibly, with no automatic eviction. Archival, broader operator roles, edited-report migration and retention are later explicit gates.

## Deployment

Current inspected upstream: `22133f9e18a9a0883ae9b5ff7480916a3d65898e`. The prepared change is in `tools/downtime-review/twynix-proxy.patch` (app registration, protected attribute writes, local-route prefix, route module, fixed TBEL spec and tests). Apply it to that revision, run `npm test`, then update the running proxy using the existing deployment. No new permanent service is introduced. Until that deployment, the frontend shows verified detail read-only and disables preparation/annotation actions. Refresh the review after updating the proxy.

`tools/downtime-review/verify-live-transport.cjs` is a temporary acceptance harness importing the actual TwynIX route module, not a production backend. Environment-only credentials and a checkout path are required. It creates only validated review attributes on the selected MACHINE. Do not run it with unreviewed changes. The harness closes its temporary listener after the acceptance run.

## Verification

Machine03, September 30: 774 server-produced scheduled intervals, 10726.576 downtime seconds, matching the finalized daily report. The acceptance harness saved READY detail with zero annotations. No classification was invented for real equipment. The original availability report and installed Generator chains were unchanged. TBEL tests also pass 75% complete-day fixtures, closure delay, missing coverage, breaks, expiry gaps, repeated samples, cross-batch continuation and retry. Proxy endpoint tests cover authenticated/authorized access, trusted audit fields, conflicts, idempotence, clearing and concurrent lock ownership. Frontend model tests reject overlapping/malformed events and invalid audit histories. Live reason-write UI activation still requires deployment of the prepared proxy extension.

### Updated deployment package — 2026-10-03

Use `tools/monitoring-operations/twynix-proxy.patch` on current inspected upstream `0c0633b89af559818b1a5fc8732287c81da31c76` for a fresh deployment. It includes this extension and machine notes. Do not apply both patches. The original revision-specific patch above remains historical evidence. See [monitoring-workflows.md](monitoring-workflows.md).

## Capacity correction — 2026-10-08

The reported failure comes from the 180,000-byte proxy journal guard. Preserve evidence;
do not delete reviews to make generation succeed. `tools/downtime-storage/twynix-proxy.patch`
adds lossless gzip/base64 persistence above the plain-JSON limit, while retaining the same
protected asset attribute, native writes and decoded readback. API results and decompressed
journal stay schema-v1. Factory attribute reads now decode both representations. Bound stored
size to 180,000 bytes and decompressed size to 2 MiB; day/event limits remain. No automatic
eviction, recalculation or archival is introduced. Loaded JSON diagnostics no longer claim
expanded size equals the on-asset stored size.

Verified upstream HEAD remains 270cb2a. Patch apply check, 73 proxy tests, 260 app tests and
production build passed. Preparation and reason-write tests retain older records, migrate
large journals and retry without duplication. Live service has not been changed. Deploy the
matching frontend and proxy, then retry generation; calendar/report fingerprint conflicts
remain independent and must not be bypassed. Old decoder-free versions cannot read migrated
schema-v2 envelopes, so retain compatible decoding during rollback. See the package README
for deployment, scope and remaining capacity/retention limitations.

## Dense-day correction — 2026-10-31

Live M11 October 30 resume reached the 2,000 accumulated-event limit. The prepared combined release
supports 10,000 exact events per day while retaining byte/period/report guards. It adds lossless
schema-v3 tuple encoding only when plain/v2 gzip cannot fit; legacy identities, key ordering and
annotations remain intact and public data is decoded schema-v1. Frontend must support v3 before
proxy deployment. No records are evicted and no actual dense day is accepted until the running
proxy is updated and READY readback verified. See tools/monitoring-release/README.md for codec,
rollout/rollback, acceptance and the pending NAS archive destination.
