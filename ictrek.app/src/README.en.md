# V-OpenTV

Open-source AI short-drama, motion-comic and infinite-canvas video studio. Script breakdown, character locks, image/video generation and FFmpeg subtitle assembly live in one workspace.

- **Entry**: the "V-OpenTV" page in the VOS sidebar, opened in a same-origin iframe.
- **Projects**: workspaces live in the app's private `/data/projects` storage and survive upgrades; each VOS user only sees and edits their own projects, assets, drafts, materials and interactive stories.
- **Sign-in**: VOS OIDC Fastpath signs in silently inside the same-origin portal iframe; the server verifies every request token against `/v1000/oauth2/userinfo`.
- **Models**: configure an OpenDesign account or any OpenAI-compatible / third-party video provider key in app settings; creating projects, editing canvases and using local templates work without any key.
- **Export**: final video assembly and subtitle burn-in use the FFmpeg binary bundled in the image.

## Offline startup

Once installation has completed and the image is present locally, booting or restarting the app offline reuses that image without contacting the external registry; on cold boot Docker recreates the runtime directory without waiting for the platform to create it first.

## First run

1. Open the app and pick a template or create a project.
2. Configure an available model provider in Settings (optional).
3. Add nodes to the canvas, run a workflow and export the result.

## Notes

- Model provider configuration, API keys, user preferences, custom templates and custom skill registrations are also isolated per VOS account.
- The UI language follows the VOS portal locale by default and reacts live to portal changes; picking a specific language overrides it, and System restores following.
- When anonymous usage telemetry is disabled, the app sends no telemetry requests.

## NAS output

- Bind a default output folder under Settings → NAS output. Only folders granted to V-OpenTV via VOS Data Access Authorization (public folders and your user data folder) appear; read-only folders cannot be bound.
- In the project Asset Library drawer, click the save icon on an asset card to copy it to the default NAS folder. Existing filenames are never overwritten.
- If no folders appear, grant read/write permission to V-OpenTV in VOS Data Access Authorization.
