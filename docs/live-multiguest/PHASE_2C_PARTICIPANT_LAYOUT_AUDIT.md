# TIKNP LIVE Phase 2C — Participant Layout Audit

**Date:** 2026-11-27
**Phase:** 2C — Real-Time Multi-Guest LIVE Participant Synchronization (Frontend)
**Mode:** STRICT AUDIT ONLY — no application code modified
**Scope:** `apps/user/src/features/live/components/LayoutSelector.tsx`, `ParticipantList.tsx`, `ParticipantTile.tsx`, `LiveRoomPage.tsx`

---

## Required Layouts

| Layout | Grid Columns | Required? |
|--------|-------------|-----------|
| 2 participants | 2 columns | YES |
| 4 participants | 2 columns | YES |
| 6 participants | 3 columns | YES |
| 9 participants | 3 columns | YES |
| 16 participants | 4 columns | YES |

---

## Current Implementation

### LayoutSelector (`LayoutSelector.tsx`)

| Aspect | Detail |
|--------|--------|
| Layouts supported | `['2', '4', '6', '9', '16']` — all 5 required layouts present |
| UI | Dropdown trigger button showing current layout (e.g. "16 grid participants") |
| Items | Each layout renders as `{label: "N grid participants", onClick: () => handleSelect(N)}` |
| Callback | `onChange(layout: LiveLayout)` called on selection |
| Backend persistence | NONE — `onChange` does not call `liveApi.updateCapacity()`. Layout changes are not sent to backend. |
| LiveRoomPage wiring | `onLayoutChange={() => {}}` — complete no-op (`LiveRoomPage.tsx:466`) |

**Finding L01:** Layout selection UI exists but changes are not persisted to backend. `updateCapacity` API exists (`liveApi.ts:137-140`) but is never called.

**Severity:** HIGH

### ParticipantList Grid (`ParticipantList.tsx`)

| Aspect | Detail |
|--------|--------|
| Grid mapping | `GRID_COLS: Record<LiveLayout, string>` — `'2': 'grid-cols-2'`, `'4': 'grid-cols-2'`, `'6': 'grid-cols-3'`, `'9': 'grid-cols-3'`, `'16': 'grid-cols-4'` |
| Grid class | Applied as `grid ${cols} gap-3` on participant container |
| Empty state | "No participants yet" when `participants.length === 0` |
| Overflow | No explicit overflow handling. CSS grid with `gap-3` will wrap or overflow container depending on parent sizing. |
| Participant ordering | `participants` array order as returned by backend `listParticipants` — ordered by `joined_at ASC` (per backend service). Frontend does not re-sort. |
| Host/guest distinction | `ParticipantTile` shows role badge and "HOST" overlay on tile. |
| Empty slots | No empty slot rendering. Grid shows only actual participants. With 16 layout and 3 participants, only 3 tiles render, rest of grid is empty space. |

**Finding L02:** Grid column mapping matches required layouts. No overflow behavior for partial grids (e.g. 3 participants in 16-layout leaves 13 empty cells). No empty slot placeholders.

**Severity:** MEDIUM

### ParticipantTile (`ParticipantTile.tsx`)

| Aspect | Detail |
|--------|--------|
| Tile size | Fixed `w-20 h-20` (80px) avatar container |
| Video indicator | `VideoOff` overlay when `mediaState.video === false` |
| Audio control | MicOff icon button, toggles via `onToggleMedia` |
| Video control | VideoOff icon button, toggles via `onToggleMedia` |
| Remove button | Shown only when `isHostViewer && participant.role !== 'host'` |
| Role badge | HOST/CO-HOST/MOD/GUEST with color variants |
| State text | Shows `participant.state` (e.g. "active", "left") |
| Loading state | `Loader2` spinner when `loading` prop true |
| Video track rendering | NONE — avatar placeholder with `src={null}`. No actual video stream. |

**Finding L03:** Tile is a static status card, not a video tile. No media stream rendering, no active speaker indicator, no speaking indicator.

**Severity:** LOW (Phase 2C does not require 16-person media forwarding per task constraints)

### ParticipantList Header

| Aspect | Detail |
|--------|--------|
| Count display | `{participants.length} / {capacity} video participants` |
| Capacity source | From `liveApi.listParticipants()` response `data.capacity` |
| At-capacity alert | Shows when `participants.length >= capacity` |
| Invite button | `!isHostViewer` — shown to NON-host viewers (logic issue; should be for managing roles only) |
| LayoutSelector | Rendered in header with `sessionId`, `currentLayout={layout}`, `onChange={onLayoutChange}` |

**Finding L04:** Invite button visibility logic is inverted — shows to non-host viewers who cannot add participants.

**Severity:** MEDIUM

---

## Layout Behavior When Participants Join/Leave

| Scenario | Current Behavior | Required Behavior |
|----------|-----------------|-------------------|
| Participant joins | Local state not updated (no socket). REST `refresh()` would reload but is not triggered by socket. | Socket `participant:joined` adds tile; grid reflows automatically |
| Participant leaves | Local state not updated. | Socket `participant:left` removes tile; grid reflows |
| Capacity change | Not persisted to backend. Local `capacity` state from REST only. | Socket `participant:capacity-reached` updates capacity; UI shows alert |
| Layout change | No-op in LiveRoomPage. | Call `liveApi.updateCapacity()`, update local layout, grid reflows |

**Finding L05:** No real-time layout response to participant join/leave. Grid only updates on manual REST refresh.

**Severity:** CRITICAL (when combined with missing socket integration)

---

## Responsive Behavior

| Breakpoint | Current Behavior |
|------------|-----------------|
| Desktop (lg+) | Two-column page: video (1fr) + sidebar (360px). ParticipantList in sidebar card `h-[520px] lg:h-[calc(100vh-180px)] lg:sticky lg:top-6` |
| Mobile | Single column. ParticipantList below video in same grid. |
| Grid responsiveness | Grid uses fixed `grid-cols-N` classes. No responsive column adjustment based on screen width. Tile size fixed at 80px. |

**Finding L06:** No responsive grid adaptation. Same column count on mobile and desktop. Fixed tile size may not fit narrow screens.

**Severity:** MEDIUM

---

## Active Speaker / Speaking Indicator

| Feature | Status |
|---------|--------|
| Active speaker highlight | NOT IMPLEMENTED |
| Speaking indicator (audio level) | NOT IMPLEMENTED |
| Tile emphasis on speak | NOT IMPLEMENTED |

**Finding L07:** No active speaker or speaking indicator support.

**Severity:** LOW (not required for Phase 2C synchronization scope)

---

## Video Aspect Ratio and Tile Sizing

| Aspect | Detail |
|--------|--------|
| Tile container | `w-20 h-20` fixed square (80px) |
| Aspect ratio | Square tiles, no video aspect ratio handling |
| Object-fit | Not applicable (no video rendering) |
| Tile scaling | No scaling based on layout or container size |

**Finding L08:** Fixed square tiles. No video aspect ratio. No dynamic tile sizing.

**Severity:** LOW

---

## Layout Summary

| ID | Severity | Finding |
|----|----------|---------|
| L01 | HIGH | Layout changes not persisted to backend (`onLayoutChange` no-op) |
| L02 | MEDIUM | No empty slot placeholders; partial grids leave empty space |
| L03 | LOW | Tile is status card, no video stream rendering |
| L04 | MEDIUM | Invite button shown to non-host viewers (inverted logic) |
| L05 | CRITICAL | No real-time grid response to participant join/leave (no socket) |
| L06 | MEDIUM | No responsive grid adaptation; fixed tile size |
| L07 | LOW | No active speaker / speaking indicator |
| L08 | LOW | Fixed square tiles, no aspect ratio handling |

---

## Files That Would Change for Layout (Phase 2C)

| File | Expected Change |
|------|----------------|
| `ParticipantList.tsx` | Consume shared participant state; apply socket events; wire `onLayoutChange` to `updateCapacity` |
| `LayoutSelector.tsx` | May need to call `liveApi.updateCapacity` directly or via callback |
| `LiveRoomPage.tsx` | Implement `onLayoutChange` and `onToggleMedia` callbacks |
| `ParticipantTile.tsx` | No change required for Phase 2C (status card sufficient) |

---

## What Must Not Change

- Existing WHIP publisher functionality
- Existing WHEP viewer functionality
- Existing MediaMTX integration
- Existing grid column mapping (2→2, 4→2, 6→3, 9→3, 16→4)
- Existing `LiveLayout` type (`'2' | '4' | '6' | '9' | '16'`)
