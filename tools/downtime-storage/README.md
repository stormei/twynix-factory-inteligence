# Lossless downtime journal storage

Prepared against verified upstream main `270cb2a5107e8eea511778e28cfd92a4d5237ef5`
(2026-10-08). This is an additive fix to existing downtime routes, not a replacement backend.

Apply `twynix-proxy.patch` in that proxy checkout, run its tests and deploy through the
existing procedure. Publish the matching Factory frontend before enabling backend encoding.
Published to upstream main as `c703f52` on 2026-10-08. Pull main and redeploy using
the existing procedure; do not apply this patch again. The user deploys the LAN proxy
manually, and the running service has not been changed by this task.

Journals at or below 180,000 JSON bytes remain schema-v1 plain data. Larger journals save
as a lossless gzip/base64 schema-v2 envelope in the same protected SERVER_SCOPE attribute.
The native HTTP write remains below the proxy's 256 KiB Axios body cap. Decoded journal
readback confirms all data, and the API returns schema-v1 objects. The Factory frontend
supports both native attribute representations, with bounded browser decompression.
Stored envelope stays limited to 180,000 bytes and expanded content to 2 MiB. The existing
62-day / 2,000-events-per-day limits remain. This reduces wasted storage, but does not
provide unbounded retention, archival, deletion or a database. No annotations are removed.

After deployment retry Generate missing detail. Existing processing checkpoints may resume
only if the saved calendar/report fingerprints still match; this fix does not bypass those
checks or resolve changed-calendar conflicts. Inspect a completed day and reason revisions.
Do not roll back to a proxy/frontend that cannot decode compressed schema-v2 journals once
one has migrated. A deployment rollback needs compatible decoder support; do not manually
replace or delete operational attributes.

If the scoped-operator extension has already been applied, retain its `c.persist(...)` write
path instead of the upstream caller-token `c.post(...)` line in this patch. The storage
helper is the same; never remove its grant rechecks. The existing prepared operator patch
was not deployed by this task and viewers remain read-only.

Evidence: 260 app tests and production build pass; 73 proxy tests pass, including migration,
preparation beside a large saved journal, reason append/readback, retry/idempotence and
no-write capacity failures. Browser decoding tests preserve all events/audit data and reject
corrupt envelopes and decompression bombs. Synthetic 240 KB journal compressed to 19 KB.
Actual LAN generation following deployment remains unverified.
