# Workflow reliability refinement — 2026-10-05

This pass followed the user's request for continued UX/workflow improvement within a 60-minute limit. It strengthens the existing monitoring product rather than adding another builder or calculation platform. Commercial parity is an acceptance target, not an established result.

## Implemented

1. **Reports initialize predictably.** Switching report views during the authorized asset-directory load no longer cancels initialization and leaves an empty asset selection. Setup checks run independently of history and only for users who can provision availability. Empty read-only reports describe missing results without suggesting administrative work.
2. **Comparison links preserve intent.** URLs retain selected assets, date, sort and return context. Explicit empty or inaccessible selections never silently expand to other assets. Native authorized inventory remains the boundary, with the existing maximum of 20 selected assets.
3. **Downtime detail can be prepared for one day or the missing range.** Day selection includes completed report dates whose detail is not generated. Pausing waits for the current server batch to finish saving, then stops further requests. Saved progress remains available for resumption; each day has a 100-batch limit. Navigation ignores a late response belonging to the former asset, without aborting an ambiguous server write.
4. **Review states are accurate.** Ready days, assigned intervals, processing and missing detail are separate. A ready day with no downtime does not claim fully assigned events. A missing day never presents a confirmed no-downtime result. Empty ready scopes use a quiet confirmation instead of empty tables and charts. Capacity failures preserve prior detail and provide an actionable explanation.
5. **Notes support handover work.** A focused, collapsible composer preserves an unsaved draft. Open/resolved handovers are explicit, with scope/search controls and clear-filter recovery. Existing write permissions, audited storage and draft navigation protection remain in place.
6. **Daily PDF export uses the shared preview.** Export freezes the selected rows while generation runs and opens the existing rendered preview with explicit Download. Report values, branding and evidence rules remain unchanged.
7. **Shift history recovers cleanly.** Reads have a 20-second timeout, cancel on scope change/destruction, and expose Retry. Failures do not masquerade as empty results. Wide tables are focusable for keyboard scrolling.
8. **Sign-in cannot spin indefinitely.** Login requests time out after 15 seconds and restore an enabled Sign in action with a connection-recovery message. Leaving the page cancels the subscription. Credentials are not persisted.
9. **Charts resize safely and fail honestly.** A shared resize observer ignores hidden/unchanged dimensions and batches resize work into an animation frame, cleaning up on destruction. Lazy-load failures expose actual current numeric values or existing report evidence, rather than leaving blank chart surfaces. No sample value substitutes for live data.

## Architecture and scope

ThingsBoard remains authoritative for state, availability reports and frozen downtime intervals. This pass adds no frontend KPI calculation, telemetry cache, parallel backend or permissions. Management and Operator remain read only. The proxy source was inspected at `270cb2a5107e8eea511778e28cfd92a4d5237ef5`; no proxy code or deployment changed in this pass. The accepted full-color Overview tiles remain unchanged.

## Verification

- `npm test`: **201 passing tests**, including safe comparison scope, zero-downtime counts, handover filtering, bounded pause/resume, navigation during an in-flight batch, capacity failure and resize cleanup.
- `npm run build`: successful production build. Existing bundle/component-style budget and pdfmake CommonJS warnings remain.
- Early authenticated browser review reached native M10 downtime review and verified ready-day counts without a false fully-assigned label.
- After the connection became unavailable, the updated 15-second sign-in recovery was verified in the live Angular application. The dev server remained available; its proxy log reported `ETIMEDOUT` to `192.168.1.155:8787`. A bounded unauthenticated check to ThingsBoard at `192.168.1.148:8080` also timed out.
- Final authenticated acceptance of the updated comparison/PDF, per-day preparation, notes writes/conflicts and restricted-account workflows remains pending connection recovery. Automated tests and build success do not establish those live integrations.

## Remaining commercial acceptance work

1. Resolve the already-observed 180,000-byte `downtimeReview` journal capacity on M11 with an agreed retention/archive design. This pass does not evict evidence or increase storage limits.
2. Complete native write/readback/conflict tests for handovers and downtime reasons, plus per-day pause/resume against the deployed proxy.
3. Test Reports/comparison/PDF, keyboard navigation, dark theme and narrow screens with representative populated native data and all access levels.
4. Establish load/latency targets with a representative shop floor, monitor production failures and prove restoration/upgrade behavior before claiming commercial readiness.

See [the preceding commercial workflow pass](commercial-workflow-refinement.md) and [the shared product design guide](product-design.md).
