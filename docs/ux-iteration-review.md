# Ten UX iteration cycles — 2026-10-05

Scope: improve existing monitoring workflows without changing authorization, telemetry, calculations or saved layouts. Each cycle reviews a concrete issue, implements a focused change and verifies it. Native downtime journal deployment remains a separate integration prerequisite.

1. **Overview search and terminology.** Search lacked native search behavior and an easy keyboard reset; organization controls had a vague label. Use a search input, Escape to clear only search, and consistent Organization/Refresh assets labels. Verify template bindings and application type check; browser review follows compilation.

2. **Saved-view truthfulness.** A selected preset remained labelled after users changed its filters, while selecting the empty option did nothing. Show Custom view when criteria differ and make the placeholder non-actionable; keep saved presets intact and account-scoped. Verify TypeScript and the existing storage boundary.

3. **Asset directory recovery.** Directory failures left users without an action. Add Retry to initial and retained-row errors. Cancel the old grouped feed before subscribing again; keep last readings and normal teardown. Type check verifies the subscription lifecycle change.

4. **Reading freshness.** Asset rows showed a reported state without flagging old/future timestamps. Add Stale data, Check timestamp or No timestamp beneath the state as needed, using the same three-minute/one-minute-future presentation limits as Overview. A local clock updates labels only and is destroyed with the page. State values and subscriptions are unchanged. Type check passes.

5. **Report context changes.** Day/reason/unassigned criteria could follow users into another asset, range or report view and silently hide results. Reset those contextual criteria when changing scope, while keeping investigation return links and same-scope Refresh intact. Recreated queues read current URL context rather than an obsolete initial day. Type check passes.

6. **Export matches the review.** Downtime CSV ignored active filters. Export all matching rows across pages in the chosen order, with an explicit Export filtered CSV label and asset/day filename. Insights still exports its complete reason-analysis scope. Reuse frozen events and audited annotations; no duration recalculation. Type check passes; existing multi-day filter tests cover selection.

7. **Protect downtime-reason drafts.** Cancel, backdrop and Escape discarded edits without warning. Route all dismissals through the existing unsaved-change confirmation, block dismissal while saving and preserve read-only Close behavior. Dialog subscriptions clean up on destroy. Type check passes; live annotation testing remains blocked by the deployed journal endpoint.

8. **Dashboard properties keyboard flow.** Opening the overlay left keyboard focus on the canvas. Move focus to its close control after render and restore the originating cog on Close/Escape. Preserve the non-modal overlay, unchanged canvas width and existing drag/keyboard movement. Correct a duplicated source label. Type check passes; browser check exercises open/close without saving.

9. **Alarm recovery and honest empty states.** A failed request also displayed No alarms and stale pagination totals. Hide successful-result chrome on errors, reset counts on a new query, and expose directory loading while disabling conflicting selectors. Empty directories now say No accessible assets. Refresh remains available after failure; native alarm filters and acknowledgement permissions remain unchanged. Type check passes.

10. **Measurement display feedback.** Changing decimal places did not affect the editor's visible reading, making display defaults hard to judge. Format numeric previews with the same precision defaults as numeric dashboard widgets; preserve text, missing/nonfinite data, units and source timestamp. Flag future source timestamps rather than claiming a just-updated reading. Type check passes; browser verifies precision editing without persisting test changes.

## Final acceptance

All ten cycles have concrete code changes and individual TypeScript checks. Run Angular production compilation, contract/model tests and authenticated browser review of Overview, Assets, Reports, alarm recovery, measurement preview and dashboard property focus. Do not claim journal writes verified while its proxy endpoint remains unavailable. Preserve existing operational calculations, grants and saved dashboards.

Verification result: production build passed; all 174 contract/model tests passed. Existing bundle/style-budget and PDF CommonJS warnings remain. Authenticated browser review verified Overview Escape reset, existing preset selection and Custom view after changing criteria, live asset rows, daily/downtime navigation, empty native alarm results, widget-property focus entry and Escape restoration, and live measurement precision changing from zero to four decimals then Discard restoring zero. A temporary empty dashboard used to inspect the builder was removed from configuration and the original automatic default restored. No preview widgets or measurement edits were saved. Error/old-timestamp paths were inspected in source and compiled, not induced against the live service. Downtime reason dismissal/export require a journal with events for full live acceptance.
