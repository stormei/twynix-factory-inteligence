# Security

This document defines contribution expectations and records inspected boundaries. It is not a security certification. Native ThingsBoard authorization and the existing TwynIX proxy remain the server boundary; [MASTER_PROMPT.md](../MASTER_PROMPT.md) governs security-sensitive exceptions.

## Preserve these controls

- Session tokens remain in memory in `core/auth/auth-session.ts`; browser-local connection/branding settings contain no credentials.
- `auth.interceptor.ts` attaches the caller token only to explicit application API namespaces, excluding login. Connection changes require session reset; draft endpoint tests must not receive the previous endpoint's token.
- Presentation grants come from merged native permissions and actual group membership. Missing permission lookup grants no editing. Role display labels, location membership, dashboard assignments and source references do not grant access.
- Raw Device/Asset/Entity View sources and cameras need independent native authorization. Do not broaden shared Kepware source access to make a widget render.
- Existing bounded validators, write preflight/readback, trusted server actor/time, journal revisions, retry IDs and immutable annotation history remain authoritative. Optimistic preflight and single-process locks are not distributed atomicity.
- Viewers remain read-only unless an approved exception applies. Do not activate downtime delegation on a live account without the later explicit user/asset approval required by the master contract.

These are source/contract observations. Actual deployed policy, origin handling and denied-operation acceptance require separate validation.

## Review and incident handling

Review authentication, authorization, source isolation, input bounds, request routing, active content, exports, dependency lifecycle scripts, sensitive error disclosure and resource use for affected changes. Security-critical changes require qualified human review. Stop and disclose any conflict with the architecture or unauthorized security behavior change; do not silently weaken protections.

Do not paste credentials or sensitive industrial data into public issues or AI prompts. Report suspected vulnerabilities privately to the repository owner through an approved private channel; use a private GitHub security advisory only if the owner has enabled it. No reporting address or incident response service is configured by this document. Record sanitized reproduction, affected revision, impact and proposed containment. Credential rotation and production containment are owner-controlled actions.

## Known risks and required evidence

| Priority                | Observation                                                                                                                                              | Required follow-up                                                                                                                                                                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High                    | Exact deployed ThingsBoard build, proxy SHA and end-to-end server authorization are not established by local tests.                                      | Record deployed versions and verify administrator/restricted/viewer allow/deny scenarios with authorized pilot data.                                                                                        |
| Medium                  | Legacy telemetry WebSocket transport includes a session token in the query string (`thingsboard-realtime.ts`).                                           | Verify HTTPS/WSS and redact query strings/tokens in reverse-proxy, access, tracing and error logs. Current logging exposure is NOT VERIFIED; this upgrade does not replace the working protocol.            |
| Medium                  | The committed LAN proxy configuration uses HTTP for local development.                                                                                   | Verify TLS, origin/CORS/WebSocket policy, network exposure, request limits and production headers through existing deployment procedures. Do not treat the dev proxy as production hardening.               |
| Medium                  | Journal capacity, optimistic writes and single-process concurrency are bounded POC mechanisms.                                                           | Prove conflicts/partial failures and recovery; design multi-instance locking/archival only under separate approved scope.                                                                                   |
| Medium                  | Asset archives/checksums are not full database backups or authenticated signatures.                                                                      | Configure the authorized NAS destination and demonstrate recovery. Preserve original evidence until retention is separately approved.                                                                       |
| Remediated dependencies | The eleven baseline package findings were addressed on 2026-12-04; final full and production-subset npm audits returned zero findings at all severities. | See [remediation evidence](dependency-security-verification-2026-12-04.md). Local scans are dated evidence, not production certification; retain real CI audit gates and verify hosted checks before merge. |
| Unassessed              | Historical secrets and deployment resource limits require dedicated evidence.                                                                            | Run approved scanners and evaluate findings; a missing/failed scanner is NOT VERIFIED, never a clean bill of health.                                                                                        |

See [reuse evidence](twynix-reuse.md), [operator reasons](operator-downtime-reasons.md), [release hardening](release-hardening-2026-10-31.md) and [release operations](../tools/monitoring-release/README.md) for specific constraints and dated observations.

The owner-approved [dependency remediation plan](features/dependency-security-remediation.md)
retains the baseline findings and exposure assessment. Its [final verification report](dependency-security-verification-2026-12-04.md)
records installed versions, tests, both zero-finding scans and the remaining operational limits.

## CI and dependency hygiene

Keep workflow permissions read-only unless a specific job needs more, pin third-party actions, and never expose secrets to untrusted PR execution. Do not use `pull_request_target` to execute contributor code with privileged tokens. No deployment credentials are needed for offline build/tests. Review lockfile changes and scan results; never disable tests/security checks merely to pass.

`npm run check:secrets` is an offline, limited high-confidence signature check of current text files; it does not inspect Git history or binary contents. A passing signature check does not establish that all secrets are absent. `npm run audit:dependencies` queries the configured npm registry and is separate from the ordinary offline aggregate; record registry failures and actual vulnerability findings.

External scanner uploads, paid services, remote security settings and production configuration require explicit approval. Document whether a scan is local, registry-backed or uploads source; private/on-premises constraints take precedence. Checked-in workflow files alone do not establish remote enforcement.

Main branch protection is now active under the owner-approved [solo workflow](DEVELOPMENT.md#solo-workflow-and-main-protection), verified by API readback on 2026-12-04. It requires a PR and both app-bound GitHub Actions checks, including for administrators, with zero required approving reviews. The owner retains explicit merge authorization; no agent may treat zero reviews as permission to merge, weaken checks or add bypasses. The linked development section owns the complete settings table and dated evidence. Other native GitHub security features, private vulnerability reporting and historical secret scanning are not established by this protection change.
