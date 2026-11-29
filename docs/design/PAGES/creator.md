# Creator Tooling

| Route | Component | Guard | Data |
|---|---|---|---|
| `/upload` | `Upload` | ✓ | **Live** (`hooks/useVideoUpload`) |
| `/upload/edit` | `EditPost` | ✓ | Live |
| `/studio` | `Studio` | ✓ | Live |
| `/studio/analytics` | `ContentAnalytics` | — | ⚠️ **Demo** (13-line stub) |
| `/earnings` | `Earnings` | ✓ | **Live** |
| `/earnings/payouts` | `PayoutHistory` | ✓ | ⚠️ **Demo** |
| `/earnings/withdraw` | `Withdrawal` | — | Static |

Earnings routes are documented in [wallet.md](wallet.md#financial-rules--do-not-re-derive-in-the-ui) because they share the financial rule set. This file covers publishing and analytics.

## `/upload`

Four-step wizard driven by `useVideoUpload`, composed from `components/upload/`:

| Step | Component | Responsibility |
|---|---|---|
| Select | `VideoDropzone` | File pick, type/size validation |
| Preview | `VideoPreview` | Local playback before publish |
| Details | `VideoDetailsForm` | Caption, hashtags, visibility |
| Progress | `UploadProgress` | Byte-accurate upload + processing/publishing phases |

State machine: `idle → uploading → processing → publishing → success | error` (`isPublishing` covers the middle three).

Guests who reach the route are shown a "Log in to upload" state that opens the auth modal with a return path — they never see a broken form.

The progress UI reflects **real upload progress** (`uploadedBytes`), not a simulated timer.

## `/upload/edit`

Post-publish editing. Guarded identically to `/upload`.

## `/studio`

Creator home: recent content, performance summary, shortcuts into analytics and earnings.

## `/studio/analytics`

`ContentAnalytics` is a **13-line demo stub**: four hardcoded KPI tiles (`45.2K` views, `12s`, `8.4%`, `1.2K` shares) with the on-screen text "Content analytics (demo)" and "Demo data only." It is not wired to any endpoint.

It is also **unguarded**, unlike `/studio`. Analytics for a creator is arguably sensitive; verify intent before changing either the guard or the data source — a real implementation needs a backend analytics endpoint that does not exist yet.

## Design notes

- Upload and analytics pages use the shared `ui.tsx` primitives (`Button`, `EmptyState`, …), so typography changes there follow `docs/design-system/TIKNP_GLOBAL_TYPOGRAPHY_UPGRADE.md`.
- Progress and dropzone states must remain accessible: the dropzone must be operable by keyboard, and progress must expose an accessible value rather than being colour-only.

## Known gaps

- **`/studio/analytics` is a demo stub** (above).
- **No resume-on-failure** for interrupted uploads documented in the hook.
- No client-side transcoding or client-side thumbnail generation; processing is server-side.
