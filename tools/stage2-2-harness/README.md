# Stage 2.2 Controlled Publisher/Viewer Harness (test-only)

Isolated verification harness for TikNP Live Stage 2 runtime evidence.

- **Not production code.** Not part of Creator Studio or production WebRTC UI.
- Uses real authenticated backend APIs, real MediaMTX v1.21.3 WHIP/WHEP signaling, and headless browser WebRTC with **synthetic fake-device media tracks** (`--use-fake-device-for-media-stream`) to generate actual WebRTC publish/read traffic.
- Does **not** modify session state directly in DB/Redis and does **not** log publishing/JWT secrets.

Run from repo root:
`node tools/stage2-2-harness/run.mjs`

Outputs sanitized evidence JSON/log snapshots under `tools/stage2-2-harness/evidence/`.