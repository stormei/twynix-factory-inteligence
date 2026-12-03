# Monitoring release hardening — 2026-10-31

This increment extends the existing Angular app and TwynIX policy. It adds no scheduler,
calculation runtime, database or equipment control. Native ThingsBoard remains authoritative.

## Implemented surfaces

- Measurement editor → Configure alarm: one native machine-owned numeric alarm per saved
  measurement, external Device/Asset argument, explicit trigger/clear threshold, delay and
  severity. Native TBEL expression testing precedes save; preflight/version/readback protect
  edits. Modified or duplicate rules fail closed. Entity View sources are deliberately unsupported.
  The app does not infer thresholds from a display band, normalize units or copy raw telemetry.
- App settings → Diagnostics (also asset actions): persisted model, source freshness, current
  availability, current/daily chain configuration, downtime access and bounded capacity.
  Calculation validation uses fixed synthetic fixtures through the native script-test endpoint;
  it does not publish the returned telemetry request or change a chain.
- App settings → Backup & recovery: complete loaded asset configuration and downtime journal
  export with SHA-256 integrity verification and bounded file inspection. This is an asset archive,
  not a database backup, signed proof, raw-history export, retention purge or automatic restore.
- App settings → Notifications & schedules: caller-authorized native notification inventory,
  protected local console-origin setting and native recipient/template/rule links. Reporting
  setup stays native; app PDF templates are not silently converted into native report templates.

## Proxy deployment

Inspected local TwynIX HEAD: ca0dfb1. It already includes bounded journal compression and
existing caller-token authorization. `twynix-proxy.patch` adds exact POST /api/alarm/rule to
its shared TENANT_ADMIN management policy, coordinated dense-day capacity and a reversible
storage codec (see the dense-day correction below). Ordinary authenticated reads and the existing
native alarm script-test route are reused. No delete, arbitrary notification write or
scheduler API is opened. Native ThingsBoard still validates target/source permissions.

Apply after checking the deployed checkout baseline:

```sh
git apply --check /path/to/factory-inteligence/tools/monitoring-release/twynix-proxy.patch
git apply /path/to/factory-inteligence/tools/monitoring-release/twynix-proxy.patch
npm test
```

Then deploy manually through the existing proxy procedure. This task does not push or deploy
proxy main. The prepared policy tests run with:

```sh
node --test tools/monitoring-release/proxy/measurement-alarm-policy.test.cjs
```

## Repeatable runtime validation

App settings → Diagnostics → Calculation validation runs three native controlled fixtures:
complete scheduled day, missing observations, holiday. Each result is retried to verify
idempotent output. Scripts are generated from the exact shipped prepare/integrate sources:

```sh
node tools/monitoring-release/build-validation.mjs
```

Broader existing current/daily/shift/downtime fixture suites can be run with:

```sh
node tools/monitoring-release/verify-runtime.mjs
```

Set TB_PROXY_URL, TB_USERNAME and TB_PASSWORD in the process environment. They are never
written into reports or files. The wrapper suppresses child output and reports suite status.
These are script-engine tests only, not proof of scheduled runtime or recovery.

## Required deployment acceptance

1. Record exact ThingsBoard build and proxy Git SHA. Back up the deployment before changes.
2. On an explicitly selected pilot asset, verify save/reopen state mapping and all source grants.
3. Observe current-day calculation timestamp advancement over multiple real ticks.
4. Observe daily/shift finalization across the actual boundary and expected closure grace.
5. In a maintenance window, restart ThingsBoard, then prove checkpoint recovery, no duplicate
   durations and correct catch-up. Never restart the production service just for a UI review.
6. Generate a chosen finalized downtime day; verify totals, assign/correct a real authorized
   reason, reopen its audit history, then test stale revision/idempotent retry and viewer denial.
7. Alarm acceptance: choose deliberate pilot thresholds, verify native rule save/reopen, real
   create/clear behavior and authorized acknowledgement. Delays and hysteresis need real-engine
   acceptance; a successful script test does not prove time-dependent rule evaluation.
8. Configure SMTP/other delivery in native ThingsBoard. Choose recipient groups and asset scope,
   test delivery explicitly, and enable only the intended notification rule.
9. Create a native report template using finalized scalar reports. Select its execution user,
   timezone and recipients. Do not sum current-day cumulative snapshots. Verify a generated
   report before enabling its native schedule. Native Reporting compatibility is unverified;
   the browser-local app PDF layout is a different format and is not a scheduled template.

## Retention and restore boundaries

Keep downloaded archives in protected external backup storage and verify their hashes after
copying. They contain non-public asset configuration and downtime author/reason evidence.
Keep multiple dated copies; test reading one from the backup destination. Nothing is pruned
by export. Compression is bounded; no silent audit eviction is allowed.

A full recovery requires the deployment's ThingsBoard/PostgreSQL backup plus proxy config,
secrets, image/version manifests and storage volumes. Use the vendor-supported backup/restore
procedure for the actual deployment topology. Restore to an isolated environment first and
verify grants, native rules, calendars, history and journal decoding before switching service.
Do not paste an archive into generic SERVER_SCOPE writes: downtime journals are protected;
calendar revisions and already-finalized reports must remain consistent. File verification does
not authorize overwriting native state. No database restore or retention purge is implemented
by this frontend increment.

Unfinished: safe server-side archive/prune/restore lifecycle, tested deployment backup recovery,
native scheduled delivery integration/acceptance, Generator restart acceptance and live reason
write/conflict tests. These must not be marked complete from compilation, fixtures or UI presence.

## Preferred NAS archive workflow

The user selected a NAS path on 2026-10-31; the mount is not available yet. No destination
has been fabricated and no retention cleanup is enabled. Once the administrator has mounted
and verified the intended NAS directory, use the existing Node runtime:

```sh
MONITORING_ARCHIVE_DIR=/mounted/nas/monitoring node tools/monitoring-release/nas-archive.mjs init
MONITORING_ARCHIVE_DIR=/mounted/nas/monitoring node tools/monitoring-release/nas-archive.mjs put /path/to/downloaded-asset-archive.json
MONITORING_ARCHIVE_DIR=/mounted/nas/monitoring node tools/monitoring-release/nas-archive.mjs verify
```

The destination directory must already exist. Initialization writes a marker; every subsequent
operation requires that marker. There is no local fallback if the path/mount is missing. Keep
the marker on the NAS volume, not on the underlying local mountpoint. The tool does not establish
that a mounted filesystem is actually remote or that the NAS has offsite redundancy: verify
mount configuration operationally before initialization and after reconnect.

Files use exclusive creation, fsync, full byte SHA-256/readback and a matching receipt. Repeated
identical uploads are idempotent; differing existing files and symlinks fail closed. Input files
and native records are never removed. A crash can leave an incomplete file/receipt, which must
be inspected rather than overwritten automatically. Receipts provide integrity detection, not
signatures or immutable compliance evidence. Restrict directory ACLs and include the NAS in the
organization's backup/retention policy.

A verified configuration archive is still not a tested database restore. Full deployment backups
must include ThingsBoard's database and matching proxy/runtime configuration. Archive pruning and
restoration into live protected journals remain intentionally unavailable until durable storage
and a recovery drill are established.

## Dense-day correction found during live acceptance

Resuming M11's unfinished 2026-10-30 detail reproduced `Downtime event limit reached.`
The deployed guard is 2,000 accumulated events per day. The coordinated patch raises the
accumulated-day bound to 10,000 and updates frontend validation/reference limits. Per-batch
native TBEL remains unchanged and bounded to 1,000 observations with the existing carryover;
no interval is merged, resampled, discarded or regenerated by Angular.

Raising the count alone would exceed the existing stored-byte guard for high-entropy SHA IDs.
The new codec first retains plain schema-v1 storage or existing schema-v2 gzip when they fit.
Only if necessary, envelope schema-v3 `gzip-base64-event-tuples-v1` stores reversible native
interval tuples. Native event IDs are restored using the existing, fixed SHA-256 identity recipe:
JSON [periodId, reportRevision, start, end, state]. Only exact native-generated records are
packed; legacy IDs, unknown extra fields, all annotations and original key order are retained.
Both proxy and browser decode back to identical public schema-v1 journals. This is persistence
encoding, not an industrial calculation, event extraction or audit rewrite.

The 180,000 stored-byte, 2 MiB full expanded-journal and 62-day guards are unchanged. Packed
expansion is also bounded before allocation/hash work. A 10,000-event controlled fixture was
1,329,135 bytes decoded and 66,430 bytes stored, with exact JSON/readback equality and stable IDs.
Cases exceeding any guard still fail without removing prior evidence. Archives/NAS remain needed
for long-term retention: compression is not unbounded storage.

Deploy the compatible frontend first, then the combined proxy patch and normal manual restart.
Do not roll back to an envelope-v3-unaware reader after packed data has been saved. Retain a
compatible decoder during rollback. After deployment, resume the selected unfinished day and
verify READY totals/reason history; do not regenerate or delete the existing journal.

Verification now includes 325 app tests and 18 isolated proxy persistence/management/query tests,
plus the two focused policy tests. The isolated route tests use mocked ThingsBoard transport;
they do not establish live dense-day completion or real reason-write acceptance.
