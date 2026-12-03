# Machine cameras

Register a camera in the machine editor's **Cameras** section. Add/Configure opens a modal to select an authorized TwynIX camera and set its display name, refresh interval and image fit. Save cameras persists the typed `capabilities.cameraMonitoring.cameras` model attribute on the MACHINE and verifies readback. Changes remain drafts until saved; Discard restores the saved configuration.

The automatic Machine overview generates a viewer per saved camera. Custom Camera widgets select only cameras registered to their machine and persist `cameraSourceId` in presentation. They inherit the registered camera's source, refresh and fit; provider URLs and credentials never enter the Factory model. Removing a camera used by a saved or draft dashboard is blocked until those widgets are removed. Earlier prototype direct widget bindings migrate into registrations and references on explicit save.

The standalone Angular viewer adapts TwynIX Studio's snapshot/fit/enlargement workflow through authenticated `/api/cameras` and `/api/cameras/:id/snapshot`. Registration is not an access grant: TwynIX authorizes each camera request. Cameras are not telemetry measurements and add no telemetry subscriptions.

Polling pauses for hidden/offscreen views; teardown/source changes cancel requests and revoke blob URLs. Enlarged views share the mounted image/poller. Failed refreshes retain the last image with a warning. Receipt time is not capture time. Builder previews are placeholders and make no snapshot requests. Streaming, PTZ, playback and provisioning remain in TwynIX.

Reference: local Studio `src/app/screen/widgets/camera/camera.component.ts`, `camera.widget.ts`, and `src/thingsboard.service.ts` under `/Users/eivindstormyr/angularProjects/twynix-studio`. The deployed catalog returned three authorized cameras; Hikvision snapshots work, while both Shinobi routes currently return HTTP 502.

Validation: production build and 127 contract tests pass. Tests cover registered references, automatic generation, invalid settings/secrets, duplicate sources, legacy migration and dangling-reference prevention.

Browser acceptance (2026-10-02): saved Machine03's migrated HikCam01 registration and verified readback success. The existing Camera view renders the same source; its widget properties list only the machine's single registered camera. The automatic Machine overview includes a generated HikCam01 viewer. Configure camera opens the authorized catalog/settings modal; referenced-camera removal is disabled. Screenshot: `docs/screenshots/machine-camera-configuration.jpg`.

Camera presentation refinement (2026-10-02): shared framed snapshot surface with a compact icon toolbar, distinct fill-frame and fullscreen controls, quiet receipt footer and theme-aware focus/hover states. Fullscreen opens an edge-to-edge Material modal with the camera name, close button, refresh and image-fit controls. Escape closes it and Material restores focus. The modal reuses the existing viewer's image and polling; no second snapshot request loop or browser fullscreen permission is introduced.
