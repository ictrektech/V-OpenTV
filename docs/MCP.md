# OpenDesign account status from MCP

The repository's `.mcp.json` starts `mcp/index.ts` over stdio. This process calls the local provider service directly, so Studio can be closed. For Streamable HTTP, start Studio and connect to `http://127.0.0.1:41730/mcp` on the default port. Both transports use the same provider code as `POST /api/account/login` and `GET /api/account/status?refresh=true`.

1. Call `opentv_doctor` with `{}`. It reports the local workspace, FFmpeg/FFprobe, configured model providers, and `account` status (`signedIn`, `mode`, `pending`). When signed out, follow `accountHint`.
2. Sign in to OpenDesign or add your own API key from Studio **Settings → Model Providers** (`/settings/providers`). MCP tools do not start browser sign-in or return authorization links. Keep credentials out of chat.

`signedIn` refers to OpenDesign. The mode is `none`, `byok` (an enabled provider has a key), `opendesign`, or `hybrid` (both). State checks refresh local credentials and never return secrets.

If HTTP cannot connect, start Studio or switch to stdio. If the local provider service is unavailable, check the installation of `@powerformer/vela-cli` and your network availability, then retry.
