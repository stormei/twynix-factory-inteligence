# Asset Trends verification — 2026-11-02

Scope: existing M11 registered spindleSpeed measurement through the configured ThingsBoard/TwynIX
services. Native asset, source, dashboard and permission configuration were not modified.

| Check | Evidence |
| --- | --- |
| Bounded one-hour history | CSV contained 1,000 numeric observations, rev/min units, UTC source timestamps and history_limited=true. Partial history disclosure retained the query limit. |
| Zoom controls | Two Zoom in actions changed the displayed range from one hour to 06:36:48–06:51:48 Europe/Oslo. |
| Load visible detail | Requeried that 15-minute window; partial-history notice cleared. |
| Zoomed CSV | Parsed downloaded file: 450 finite numeric samples, unique source timestamps, every sample inside the selected range, history_limited=false. |
| Live updates | Following a new window initially ending at 07:15:11 received an observation at 07:15:30.523, after the initial history request's upper bound. No periodic measurement-history polling was added. |
| Pause | Two separately downloaded CSV files for the frozen 07:03:16–07:18:16 capture were byte-identical (449 samples). Opening and cancelling a changed measurement selection preserved the capture. |
| Download behaviour | Real mounted link exposes the generated Blob and filename; retrieved actual CSV bytes through the browser link and parsed them independently. No long-lived download-event wait needed. |
| Empty state / error handling | Empty visible sample sets disable export; no configured live signals return an actionable warning instead of a permanently connecting view. Source-resolution failure stops live follow and offers retry. |

Production build passes with the repository's existing bundle/style/CommonJS warnings. All 356
contract tests pass. No proxy deployment or data migration is required.

Limits: this live asset supplied one numeric measurement and no recorded alarms in the checked
windows. Multi-measurement synchronization and alarm rendering retain the existing chart/API
implementation; no synthetic readings or production alarms were created. Physical network-loss
recovery was not induced. Browser-mediated link retrieval confirms export bytes, but OS-specific
save-dialog behaviour was not independently checked on other browsers.

Final regression limitation: after the last guard/error-handling correction and successful production
build, the native sign-in request timed out through the configured proxy. The last navigation
regression attempt therefore stopped at sign-in. The real-data CSV/live/pause/zoom evidence above
was obtained successfully before that timeout. No authentication persistence or proxy policy was
changed to work around it.
