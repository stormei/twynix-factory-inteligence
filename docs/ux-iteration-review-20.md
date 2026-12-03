# Twenty further UX cycles — 2026-10-05

Continue the established quiet industrial workspace. Each cycle follows source/UI review, a focused improvement plan, implementation and verification. Do not change permissions, backend calculations or telemetry storage. This pass targets filter recovery, asset actions, QUDT/telemetry browsing, timeline selection, calendar safety, notes, PDF validation, dashboard editing and sign-in feedback.

## Cycle log

1. **Overview filter context.** Generic Search results hid the actual criterion after closing controls. Plan/implementation: show the search term as a compact filter chip, while keeping state/organization context separate and preserving existing reset behavior. Validation: TypeScript check; live search review included in final browser pass.

2. **Find stale assets.** Freshness was visible but not selectable in the asset directory. Add a separate Missing / stale data filter, including missing/future timestamps, and allow it in saved views. Keep the reported industrial state unchanged. Validation: TypeScript; no new queries or state inference.

3. **Asset action discovery.** Configure asset appeared late with no feedback during native access checks. Show a disabled Checking configuration access row while resolving permission; clear it on completion. No optimistic permission grant. Validation: TypeScript and existing native authorization behavior.

4. **Saved-view overwrite intent.** Entering an existing name silently replaced it under Save view. Make that action say Update view before submission. New names still say Save view; storage and preset values stay unchanged until clicked. Validation: TypeScript.

5. **Unit-browser recovery.** A zero-result QUDT search offered no recovery and two Quantity kind labels were ambiguous. Add Clear filters to the empty result, Escape clears search without closing the modal, and distinguish the filter label from selected quantity metadata. Validation: TypeScript; selection remains explicit.

6. **Unit-selection consistency.** The unit count could imply every result was shown, and choosing within a kind filter could default to a different compatible kind. State 200 of N when capped; prefer the explicitly filtered compatible kind; name the unit symbol in Select. Validation: TypeScript; canonical QUDT IDs and compatibility checks are retained.

7. **Source-search recovery.** Search could look like an empty inventory or a total load failure after a partial directory response. Show matching/loaded counts, distinguish No matching sources from No accessible sources, and offer Clear search. Preserve partial-read warnings and authorized inventory scope. Validation: TypeScript.

### 8. Telemetry key recovery

Failed key loading previously offered no retry. Added Retry keys and search recovery without requiring another source selection. TypeScript check passed.

### 9. Source-switch safety

Old source keys and late preview responses could appear under a newly selected source. Clear keys during loading, invalidate older value requests, and restore configured keys only for their configured source. Confirmation waits for loading; selection rejects obsolete keys. TypeScript check passed.

### 10. Picker keyboard recovery

Escape now clears an active telemetry search while keeping the picker open. A second Escape with an empty search closes normally. QUDT follows the same pattern. TypeScript check passed.

### 11. Timeline measurement discovery

Long measurement lists lacked search. Added search when more than five numeric measurements exist, matching names and IDs with clear-search recovery. The existing three-lane limit remains visible and enforced. TypeScript check passed.

### 12. Timeline pending feedback

Refresh could repeatedly restart pending historian reads. Its icon now shows activity and stays disabled until state and measurement requests finish. Range selection still cancels obsolete reads. TypeScript check passed.

### 13. Calendar mode clarity

The saved calendar incorrectly invited dragging despite immutable revisions. Saved views now identify the saved revision; only a draft advertises shift dragging. TypeScript check passed.

### 14. Calendar save consistency

Draft mutation controls looked available during saving although handlers rejected them. Add/edit/remove controls now reflect the pending state; new-revision creation also guards an existing draft. Calendar view navigation remains available. TypeScript check passed.

### 15. Notes failure versus empty state

A failed notes request previously also claimed there were no notes. Suppressed misleading empty states on errors, identify retained results after refresh failure, and disable refresh during requests. Hide the open-handover filter when there are no notes. TypeScript check passed.

### 16. Note composition feedback

The composer gave no indication of its character limit and always used Add note for handovers. Added an accessible character count and a context-specific Add handover action. Existing permissions and journal writes are unchanged. TypeScript check passed.

### 17. PDF title validation

Blank/whitespace titles could only fail after saving or preview generation. Added required title validation beside the field and disabled invalid saves. Invalid title previews now clear without duplicating a global validation error. The persisted template validator remains authoritative. TypeScript check passed.

### 18. Widget palette recovery

A zero-result widget search offered no recovery. Added Clear search in the empty state and Escape to reset the query. Existing palette collapse and cog-only properties behavior is preserved. TypeScript check passed.

### 19. Dashboard validation at the source

Blank names and widget titles only produced a distant save warning. Required fields now expose inline errors and accessible invalid state. Saving an invalid widget opens its properties so the user can correct it immediately. Existing model validation still runs before persistence. TypeScript check passed.

### 20. Sign-in field feedback

Credentials remained editable during a pending sign-in, and field errors were not associated with their inputs. Pending fields are now read-only; required errors have accessible associations and username capitalization/spelling assistance is disabled. No credential storage or authentication behavior changed. TypeScript check passed.

## Verification and limits

All twenty cycles received a TypeScript check. The final Angular production build passed after template/style repairs, and the full existing test suite passed: 174 tests, zero failures. Existing initial-bundle/component-style budget warnings and pdfmake CommonJS warnings remain. No dependencies, permission grants, calculations, asset configuration or live rule chains were changed by this pass.

Browser-verified against localhost and the existing TwynIX connection:

- Sign-in reaches the authenticated overview; pending credentials are read-only.
- Overview search shows its actual criterion and Escape restores all assets.
- Missing / stale data is selectable in the asset directory; zero matches offer Clear filters. Asset configuration remains accessible through native-authorized actions.
- QUDT distinguishes the quantity filter, offers zero-result recovery, and Escape clears then closes; the selected unit is named on its confirmation action.
- Telemetry search counts/recovery work. Switching from the configured device to another device clears key selection and disables confirmation until a key is explicitly selected. No binding was saved.
- Saved calendars identify a saved revision rather than inviting draft-only dragging.
- Timeline refresh shows a disabled pending state, then returns to its enabled state when requests complete.
- Whitespace report titles show inline validation and disable Save; Discard restores the saved template.

The deployed proxy returns an updated-proxy requirement for shared notes. Therefore note writes/resolve and retained-note failure behavior were source/build reviewed, not verified against live journal writes. Existing downtime-journal integration is also still deployment-dependent. No forced request failures, calendar saves or dashboard saves were performed; widget-palette/title changes were source/build reviewed because the inspected asset has only its automatic dashboard. No new dashboard was persisted just to exercise the editor. Long-list timeline search needs an asset with more than five numeric measurements for live acceptance.

Screenshot: `output/ux-twenty-cycle-review.png`. The accepted full state-color tiles remain unchanged. The temporary verification tab was closed; the user's original tab remains open.
