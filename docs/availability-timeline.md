# Availability timeline widget

Add **Availability timeline** from the custom dashboard palette. This alternative leaves the existing donut widget and automatic dashboards unchanged. Its configured signal must be the owning MACHINE's normalized StateMonitoring signal.

The compact header uses the same validated current-day ThingsBoard `availabilitySummary` as the existing widget: percentage, durations, coverage and update time. It does not calculate a KPI from chart bands. The independent recorded-state range offers 15 minutes, 1 hour, 8 hours and 24 hours, with bounded raw history and explicit sample-limit/failure messages.

`vis-timeline` 8.5.4 renders read-only canonical-state bands. Drag to pan, Ctrl-scroll or use keyboard-accessible buttons to zoom, Reset to restore the query window, and select a band to inspect its recorded bounds. Zoom never changes data requests or the KPI denominator. Missing observations use the existing state-history presentation policy and are not authoritative downtime events. No alarm or schedule data is fabricated.

The Angular wrapper loads lazily and destroys its timeline on teardown. CSS uses shared light/dark tokens. Latest values and history use existing grouped realtime and ThingsBoard API services. No new backend, state engine or storage was added. Layout is saved under the existing MACHINE presentation attribute; temporary expansion leaves saved geometry unchanged.

Validation: production build and 130 contract tests pass, including normalized-signal binding, persistence round trip and immutable read expansion. A widget was added to Machine03's Camera view for comparison without changing the default dashboard or existing widgets.

Live follow (2026-10-02): while visible in the foreground, the timeline smoothly advances a fixed-width viewport with the clock. Pause freezes rendered bands and stops viewport animation; incoming telemetry remains in the existing parent state, and the KPI remains live. Resume renders current observations and returns to the live window. Pan/zoom pauses automatically for inspection. Range changes begin a new live window. Animation respects reduced-motion preferences, pauses offscreen/background and is cleaned up on destruction. Advancing the clock does not manufacture state observations or calculate availability.

Live-tail correction (2026-10-02): the final band now carries the latest reported state to the moving edge rather than leaving blank space. Latest machine telemetry supplies the tail even when the last observation is outside the chosen history range. Earlier historical gaps remain explicit. The source timestamp is shown; after five minutes the indicator reads Last known state. This visual holding policy does not change authoritative availability or create recorded telemetry. Incremental vis DataSet updates extend only the current band's end during clock movement; Pause freezes this extension.
