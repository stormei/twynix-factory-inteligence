# TwynIX Studio design reuse

Approved by the user on 2026-10-05: use TwynIX Studio's design and look and feel, reusing applicable components.

## Source and boundaries

Inspected `/Users/eivindstormyr/angularProjects/twynix-studio`, HEAD `7a11ee6f67587cd99896434bbf17dd8b7f814553`, including its current uncommitted UI files and `docs/twynix-ui-contract.md`. The working files, not HEAD alone, supplied the reference. Studio was read only. Studio uses Angular 21.2; Factory remains independently buildable on Angular 22.2 with its existing Material/CDK packages.

Copied the standalone presentation components from Studio's `src/app/shared/components`:

- `twynix-tree-row/twynix-tree-row.component.ts` → Factory `src/app/shared/ui/twynix-tree-row`. The existing Material tree still owns expansion, selection and asset navigation.
- `twynix-dialog/twynix-dialog.component.ts` → Factory `src/app/shared/ui/twynix-dialog`. Asset deletion uses this shell with its existing confirmation and API behavior; verification only opened and dismissed the confirmation.

Reused Studio's `src/styles` primitives for buttons, forms, icons, layout and cards, plus navigation, tree, list, dialog and editor patterns. Factory keeps these in `src/styles/twynix`. Shared light-theme token values and header styling were aligned with Studio. Existing Factory dark/state tokens and configurable brand colors remain authoritative. Factory-specific Material label/title adapters live separately in `_studio-adaptations.scss` so the copied patterns can be compared and refreshed.

## Applied surfaces

- Compact navy header, orange selected-navigation marker, Studio blue palette, Inter typography and compact page headings.
- Flat asset/configuration workspaces and property tree, with shared selected-row cues.
- Shared list/table geometry on Assets, Reports and comparison tables.
- Common Material dialog frame and controls, including existing pickers and creation dialogs that use the default dialog configuration.
- Studio editor command styling on the existing Gridster dashboard builder; properties remain an overlay and focused editing retains the full canvas.
- An explicit TwynIX Studio appearance preset alongside the eight existing palettes; the preset follows the existing Save theme workflow.

Do not import Studio's AAS model, HMI command system or coupled submodel editor components. Pure SVG presentation utilities can be reused through Factory viewport adapters. Factory's telemetry bindings, machine state/availability calculations, authorization, per-section saves, draft protection and custom dashboard geometry remain unchanged. Existing state-colored Overview tiles remain in place.

## Verification

Production build and all 201 contract/regression tests pass. Browser verification uses the actual ThingsBoard-backed app and covers Overview, the asset directory and editor, reused tree/dialog interactions, dashboard editing, report presentation, dark mode and narrow-screen navigation. The empty dashboard used for the editor check was restored out of the asset presentation by a guarded write and readback; the original default was preserved. No asset deletion or runtime calculation changes are part of this work. Existing production bundle budget and PDF CommonJS warnings remain; this design change does not establish full backend/fleet acceptance.

## Toolbar, SVG and twin-workspace reuse — 2026-10-05

The local Studio source was reinspected, including its screen, dashboard and twin toolbars, twin-shell workspace, ruler utility and viewport/group-movement helpers. The full editors depend on Studio services and AAS/HMI behavior, so Factory uses the following bounded adapters:

| Studio reference | Factory reuse | Boundary |
| --- | --- | --- |
| Screen/dashboard/twin toolbar templates and styles | `shared/ui/twynix-editor-toolbar` | Shared projected command surface used by Gridster dashboard and SVG floor editors. Existing components own commands, permissions, draft history and saves. Responsive wrapping preserves access to commands. |
| Twin editor's collapsible navigation/workspace | `shared/ui/twynix-asset-workspace` | Hosts the existing Material asset tree and Factory section editors. Collapsing preserves the mounted tree; focused dashboard editing hides it and uses the full workspace. |
| `screen/utils/ruler.util.ts` | `shared/svg/ruler.util.ts` and `twynix-svg-rulers.ts` | Reuses Studio's native SVG ruler algorithm. Typed options, finite-dimension guard, theme colors and pointer-transparent overlay are Factory adaptations. |
| Studio viewport behavior | `shared/svg/editor-viewport.ts` | Maps Factory's existing SVG viewBox to fixed screen rulers, including centered letterboxing, zoom and pan. No second canvas engine or global Studio screen services. |

The floor toolbar adds a Rulers toggle in edit mode. Rulers are editor view state only; they do not change the saved floor plan or telemetry. Observers disconnect with the component. Source Studio files remain untouched.

Validation: production build succeeds with existing bundle/style and PDF CommonJS warnings; all 204 contract tests pass, including viewport alignment and invalid-dimension cases. Browser checks cover asset navigation collapse/restore, dashboard tree navigation, the shared floor toolbar, ruler zoom and canvas selection through the overlay. These checks did not save or delete asset/floor data. Dashboard toolbar integration compiles; this pass did not create a temporary dashboard to test its persistence.

## Digital nameplate and QR reuse — 2026-10-05

Inspected local Studio HEAD `7a11ee6` and its working-tree nameplate editor and `shared/components/qr-code-image/qr-code-image.component.ts`. Adapted the local `qrcode` PNG generator, four-module quiet zone, medium error correction, asynchronous render identity and printable label preview. The Factory adapter also ignores completion after destruction and exposes render readiness. The focused editor lives in the existing asset tree; it does not import Studio AAS models/runtime or create a second asset editor/backend.

Persist optional versioned extensions in `identity.nameplate` through existing Factory saves/readback. Manufacturer/designation/serial number use the shared physical identity and are edited through Asset details. Independent draft/save/discard and route protection preserve other section edits. Commissioning templates strip instance nameplates. QR labels distinguish the product URI from the authenticated dashboard URL; their selected export destination/origin is not saved as product identity. Provide PNG QR, self-contained SVG label and AAS Submodel JSON draft downloads.

Semantics reference [IDTA 02006-3-0, November 2024](https://industrialdigitaltwin.org/wp-content/uploads/2024/11/IDTA-02006-3-0_Submodel_Digital-Nameplate.pdf). This first field set omits required AddressInformation, markings and multilingual authoring; export is explicitly a draft/subset rather than a conformance claim. No AAS registry/public resolver, backend routes or proxy changes are required.

Validation: production build and 212 contract tests passed; existing style budgets/CommonJS warnings remain, with qrcode also producing a CommonJS optimization warning. Browser checks confirmed label rendering in light/dark modes, shared identity navigation, exact draft retention, discard, guarded departure and invalid-year rejection. Both actual browser-rendered QR images decoded to their intended dashboard/URN payloads using `tools/nameplate/verify-qr.mjs`. No synthetic nameplate was saved to the live asset; new-field live save/reopen and native-role write acceptance remain unverified. The in-app browser download-event observer timed out, so native file-download acceptance remains to be checked in a standard browser. Screenshot: `output/asset-nameplate-editor.png`.
