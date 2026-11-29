# Settings and Help

| Route | Component | Guard | Data |
|---|---|---|---|
| `/settings` | `Settings` | ✓ | **Live** |
| `/settings/blocked` | `Blocked` | — | ⚠️ **Demo** (`data/demo` users) |
| `/settings/report` | `ReportUser` | — | **Static** (dialog only) |
| `/settings/guidelines` | `Guidelines` | — | Static |
| `/settings/privacy` | `PrivacySecurity` | — | **Static** (local form) |
| `/settings/security` | `Security` | — | **Static** (local form) |
| `/help` | `Help` | — | Static |

## `/settings` — account settings

Reads `GET /users/:username` for profile fields and `GET /users/me/privacy` for the privacy block. Writes:
- `PATCH /users/me/profile` — name, bio, location, website
- `PATCH /users/me/privacy` — `privateAccount`, `messages`, `comments`, `duet`, `mentions`, `showActivity`

Note the privacy toggle keys are part of the API contract; renaming one in the UI requires the matching backend change.

## Pages that only look wired

Only `/settings` itself talks to the backend. The sub-routes are local UI:

- **`/settings/blocked`** imports `users` from `src/data/demo` — the block list is not real.
- **`/settings/privacy`** (`PrivacySecurity`) is a `useState` form with `Button`/`Input`; it does **not** call `PATCH /users/me/privacy` (that lives on `/settings`).
- **`/settings/security`** is a local `Button`/`Input` form with no submit handler.
- **`/settings/report`** only renders `ReportDialog`; whether the dialog persists anything depends on the dialog implementation.

Do not present these as functioning settings screens.

## Route-guard inconsistency

Only `/settings` itself is guarded. The sub-routes are **not**:

| Route | Guarded |
|---|---|
| `/settings` | ✓ |
| `/settings/privacy` | ✗ |
| `/settings/security` | ✗ |
| `/settings/blocked` | ✗ |
| `/settings/report` | ✗ |
| `/settings/guidelines` | ✗ |

The auth page links to `/settings/guidelines` and `/settings/privacy` in a new tab, which is why they must remain reachable while signed out. That justifies the unguarded *legal* pages; it does **not** justify leaving `/settings/security` and `/settings/blocked` open. Treat this as an open security question rather than a settled decision.

## `/settings/report`

Opens `components/ReportDialog.tsx`. The dialog reports against a user or content target. There is **no focus trap** in the shared `Dialog`, so keyboard focus can escape — a known gap in `COMPONENTS.md`.

## `/help` and `/settings/guidelines`

Static content pages. `/help` renders support/FAQ copy; `/settings/guidelines` doubles as the Terms destination linked from signup and from the auth footer.

## Known gaps

- Privacy and security editing exists in **two places** — a real implementation on `/settings` and inert forms on `/settings/privacy` and `/settings/security`. The duplication should be collapsed onto the live implementation.
- Sub-route guards are inconsistent (table above).
- Security/privacy changes have no confirmation step or session re-verification.
- No account-deletion flow is reachable from these pages.
