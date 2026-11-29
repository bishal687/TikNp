# TIKNP_LIVE_PHASE_1_FRONTEND_AND_MEDIA_FLOW_DESIGN.md

**TikNP LIVE — Phase 1: Frontend and Media Flow Design**
**Status:** Design only — no frontend code, component, route, or media client changes.
**Scope:** React 19 + Vite frontend integration, participant grid layouts (2/4/6/9/16), media client abstraction (WHIP/WHEP vs LiveKit SDK), reuse of existing shell/theme/routes.
**Phase 1 boundary:** Specification only. Implementation happens in later phases. No code changes now.

---

## 1. Design principles

| Principle | Statement |
|-----------|-----------|
| Reuse existing shell | Keep `apps/user` route tree (`/live`, `/live/studio`, `/live/:id`), Tailwind 4 theme, existing component structure |
| Abstract media client | Hide WHIP/WHEP (MediaMTX) vs LiveKit SDK behind an adapter; migrate room page first, keep discovery/studio working |
| Layouts 2/4/6/9/16 | Client-side grid driven by SFU participant list; host pin, speaker highlight |
| Additive UI | New participant/invite/moderation/gift panels additive; existing single-publisher room preserved behind feature flag |
| No mock data | UI wired to real backend APIs and Socket.IO; no hardcoded participant counts |

---

## 2. Source references

- Phase 0 System Audit section 2: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_SYSTEM_AUDIT.md` (existing LIVE frontend)
- Phase 0 Database and API Gap Analysis section 4: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_DATABASE_AND_API_GAP_ANALYSIS.md` (proposed API/event contracts)
- Phase 1 Media Architecture Decision: `TIKNP_LIVE_PHASE_1_MEDIA_ARCHITECTURE_DECISION.md`
- Phase 1 Backend and Realtime Design: `TIKNP_LIVE_PHASE_1_BACKEND_AND_REALTIME_DESIGN.md`
- Frontend LIVE feature: `apps/user/src/features/live/`
- Frontend routes: `apps/user/src/app/App.tsx` (lines 90-92)
- Pages: `LiveDiscoveryPage.tsx`, `LiveCreatorStudioPage.tsx`, `LiveRoomPage.tsx`
- API client: `apps/user/src/features/live/api/liveApi.ts`
- Types: `apps/user/src/features/live/types/live.types.ts`
- Hooks: `useLiveSessions.ts`, `useLiveSession.ts`, `useLiveSocket.ts`
- WebRTC: `webrtc/webrtc-publisher.ts`, `webrtc/webrtc-player.ts`, `webrtc/ice-configuration.ts`
- LiveKit client SDK docs: https://docs.livekit.io/client-sdk/introduction
- LiveKit React components: https://docs.livekit.io/react-components/overview

---

## 3. High-level frontend architecture (Mermaid)

```mermaid
flowchart TB
    subgraph Routes["React Router routes (apps/user/src/app/App.tsx)"]
        RD[/live → LiveDiscoveryPage]
        RS[/live/studio → LiveCreatorStudioPage]
        RR[/live/:id → LiveRoomPage]
    end

    subgraph Components["LiveRoomPage components"]
        RG[Participant Grid (2/4/6/9/16)]
        RP[Participant Tile ×16]
        RC[Chat Panel]
        RV[Viewer Count]
        RM[Moderation Toolbar]
        RGift[Gift Panel]
        RLayout[Layout Selector]
    end

    subgraph MediaAdapter["Media client adapter (abstract)"]
        MAWHIP[WHIP publisher (MediaMTX) - existing]
        MAWHEP[WHEP player (MediaMTX) - existing]
        MALK[LiveKit client SDK - new]
    end

    subgraph Hooks["React hooks"]
        HLS[useLiveSession]
        HSS[useLiveSessions]
        HSK[useLiveSocket]
        HMA[useMediaAdapter - new]
    end

    subgraph API["REST + Socket.IO"]
        LAPI[liveApi.ts]
        LSIO[Socket.IO /live]
    end

    RD --> LAPI
    RS --> LAPI
    RR --> RG
    RG --> RP
    RG --> RLayout
    RR --> RC
    RR --> RV
    RR --> RM
    RR --> RGift
    RG --> MALK
    RG --> MAWHIP
    RG --> MAWHEP
    HMA --> MALK
    HMA --> MAWHIP
    HMA --> MAWHEP
    HLS --> LAPI
    HSK --> LSIO
    RC --> LSIO
    RV --> LSIO
    RM --> LAPI

    style MALK fill:#f3e5f5,stroke:#7b1fa2
    style RG fill:#e3f2fd,stroke:#1565c0
```

---

## 4. Layout grid specification

| Layout | Max participants | Grid pattern | Host position |
|--------|-----------------|--------------|---------------|
| 2 | 2 | 1×2 or 2×1 | left/top |
| 4 | 4 | 2×2 | top-left |
| 6 | 6 | 2×3 or 3×2 | top-left |
| 9 | 9 | 3×3 | center |
| 16 | 16 | 4×4 | top-left |

- Host tile can be pinned (large) with remaining guests in smaller tiles.
- Active speaker highlighted (LiveKit active speaker event or audio level).
- Empty tiles hidden when participant count < layout capacity.
- Layout selector stored per-session; default 16 for interactive rooms, grid adapts to actual count.

---

## 5. Media client abstraction (adapter pattern)

### 5.1 Adapter interface (TypeScript contract)

```typescript
interface MediaAdapter {
  publish(sessionId: string, track: MediaStreamTrack, options: PublishOptions): Promise<void>;
  subscribe(sessionId: string, participantId: string, trackKind: 'video'|'audio'): Promise<MediaStream>;
  unpublish(sessionId: string): Promise<void>;
  unsubscribe(participantId: string): Promise<void>;
  setMediaState(mediaState: { video: boolean; audio: boolean }): Promise<void>;
  getIceServers(): Promise<RTCIceServer[]>;
  on(event: string, handler: Function): void;
  disconnect(): void;
}
```

### 5.2 Adapter implementations

| Adapter | Backend | Used for | Status |
|---------|---------|----------|--------|
| `WhipWhepAdapter` | MediaMTX | Single-publisher broadcast (host WHIP, viewer WHEP/HLS) | Existing (`webrtc-publisher.ts`, `webrtc-player.ts`) |
| `LiveKitAdapter` | LiveKit SFU | 16-person interactive room (per-participant publish/subscribe) | New (LiveKit client SDK) |

### 5.3 Media flow per participant

```mermaid
sequenceDiagram
    participant U as User (React room page)
    participant MA as Media Adapter
    participant BE as Backend (NestJS)
    participant SFU as LiveKit SFU
    participant MM as MediaMTX (broadcast only)

    autonumber
    U->>BE: GET /live/sessions/:id/playback
    BE-->>U: playback URLs + participant list + sfuToken
    U->>MA: select adapter (LiveKit for interactive, WHIP/WHEP for broadcast)

    alt Interactive room (LiveKit)
        U->>MA: publish(track, { participantId, sfuToken })
        MA->>SFU: WebRTC publish audio/video
        SFU-->>MA: selective forwarding of other participants
        MA-->>U: MediaStream per remote participant
        U->>BE: Socket.IO live.participant.joined events
    else Broadcast (MediaMTX)
        U->>MA: WHIP publish to live/{public_id}
        MA->>MM: WebRTC offer/answer + ICE
        MM-->>MA: media relay
        U->>MA: WHEP read from live/{public_id}
        MA->>MM: WebRTC recvonly
        MM-->>MA: media stream
    end

    U->>MA: setMediaState({video:false})  // mic/cam toggle
    MA->>SFU: mute/unmute track
    MA-->>U: media-state updated
```

---

## 6. Page-level media flow

### 6.1 LiveDiscoveryPage (`/live`)
- Browse public LIVE sessions; no media connection until user joins a room.
- Reuses existing `liveApi.ts` list endpoint; viewer count from Socket.IO.
- No participant grid (discovery only).

### 6.2 LiveCreatorStudioPage (`/live/studio`)
- Protected route (host only).
- Metadata form, device preview (`getUserMediaSafe`), local video element.
- WHIP publish via MediaMTX adapter (existing) — single publisher.
- Start/stop/end/cancel session; device switching (`replaceTrack`).
- Audio level meter (Web Audio API analyser).
- Future: switch to LiveKit adapter behind feature flag for interactive studio.

### 6.3 LiveRoomPage (`/live/:id`)
- Viewer room: join session, participant grid, chat, viewer count, reconnection UI.
- Two modes:
  - **Broadcast mode** (existing): WHEP playback of host MediaMTX path; viewer is read-only.
  - **Interactive mode** (new, feature-flagged): LiveKit adapter; up to 15 guests publish + subscribe; layouts 2/4/6/9/16.
- Layout selector drives grid re-render.
- Moderation toolbar (mute/kick/ban) visible to host/co-host/moderator.
- Gift panel (future, Phase 6).

---

## 7. Component inventory (new vs existing)

| Component | File | Status | Purpose |
|-----------|------|--------|---------|
| LiveDiscoveryPage | `apps/user/src/features/live/pages/LiveDiscoveryPage.tsx` | Existing | Browse sessions |
| LiveCreatorStudioPage | `apps/user/src/features/live/pages/LiveCreatorStudioPage.tsx` | Existing | Host studio |
| LiveRoomPage | `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Existing | Viewer room (extend) |
| ParticipantGrid | new | New | Grid layout 2/4/6/9/16 |
| ParticipantTile | new | New | Per-participant video + controls |
| LayoutSelector | new | New | Layout dropdown |
| ModerationToolbar | new | New | Mute/kick/ban controls |
| GiftPanel | new | New (Phase 6) | Gift send UI |
| useMediaAdapter | new | New | Adapter selection hook |
| LiveKitAdapter | new | New | LiveKit client SDK wrapper |
| WhipWhepAdapter | existing | Existing | MediaMTX WHIP/WHEP wrapper |

---

## 8. API contracts consumed (from Phase 1 Backend doc)

| Endpoint | Method | Used by | Purpose |
|----------|--------|---------|---------|
| `/live/sessions/:id/participants` | GET | LiveRoomPage | Participant list + count + capacity |
| `/live/sessions/:id/participants` | POST | ModerationToolbar | Add participant (host/moderator) |
| `/live/sessions/:id/participants/:id` | PATCH | ModerationToolbar | Role/media state change |
| `/live/sessions/:id/participants/:id` | DELETE | ModerationToolbar | Kick/leave |
| `/live/sessions/:id/participants/:id/media-token` | POST | LiveKitAdapter | Per-participant SFU token |
| `/live/sessions/:id/capacity` | POST | ModerationToolbar | Update capacity (host/admin) |
| `/live/sessions/:id/playback` | GET | LiveRoomPage | Playback URLs (broadcast mode) |
| `/live/sessions/:id` | GET | LiveRoomPage | Session metadata |

---

## 9. Socket.IO events consumed (from Phase 1 Backend doc)

| Event | Direction | Used by | Purpose |
|-------|-----------|---------|---------|
| `live.participant.joined` | S→C | ParticipantGrid | Add participant tile |
| `live.participant.left` | S→C | ParticipantGrid | Remove participant tile |
| `live.participant.updated` | S→C | ParticipantTile | Role/media change |
| `live.participant.media-state` | S→C | ParticipantTile | Mic/cam toggle |
| `live.layout.changed` | S→C | ParticipantGrid | Re-layout grid |
| `live.capacity.reached` | S→C | LiveRoomPage | Show "room full" banner |
| `live.session.capacity-exceeded` | S→C | LiveRoomPage | 17th reject notice |
| `live.session.joined` | S→C | LiveRoomPage | Join confirmation |
| `live.viewer.count.updated` | S→C | Viewer count | Audience count |
| `live.chat.message` | S→C | Chat Panel | Incoming chat |

---

## 10. State management

| State | Store | Source |
|-------|-------|--------|
| Session metadata | `useLiveSession` hook | REST GET + Socket.IO `live.session.updated` |
| Participant list | Local React state (room page) | Socket.IO participant events |
| Layout selection | Local React state + URL param | `live.layout.changed` |
| Media state (mic/cam) | Local + backend `live_participants.media_state` | `setMediaState` + `live.participant.media-state` |
| Viewer count | `useLiveSocket` hook | `live.viewer.count.updated` |
| Chat messages | Local state | REST history + Socket.IO `live.chat.message` |

No global store (Redux/Zustand) introduced in Phase 1; keep existing hook-based state.

---

## 11. Security requirements (frontend)

| ID | Requirement |
|----|-------------|
| FSEC-1 | SFU tokens stored in memory only; never in localStorage/sessionStorage |
| FSEC-2 | Tokens not logged in browser console or network traces |
| FSEC-3 | Layout/capacity changes validated by backend; client cannot bypass capacity |
| FSEC-4 | Moderation actions (mute/kick/ban) require host/co-host/moderator role enforced server-side |
| FSEC-5 | Client trusts backend participant list as source of truth; no client-authoritative participant count |

---

## 12. Failure scenarios

| Scenario | Detection | Mitigation |
|----------|-----------|------------|
| LiveKit adapter load failure | SDK import error | Fall back to broadcast mode (MediaMTX WHEP); show feature unavailable |
| WebRTC publish failure | ICE failure / SFU reject | Retry with backoff; full reconnect; show error UI |
| Participant count > grid capacity | Layout mismatch | Auto-select smallest fitting layout; hide empty tiles |
| Socket.IO disconnect | `disconnect` event | Reconnect (5 attempts); re-join room; resync participant list |
| 17th participant reject | `409 capacity_exceeded` | Show "room full" banner; disable join button |
| MediaMTX version unknown | Cannot verify 1.21.3 vs 1.15.0 | Mark UNKNOWN; do not assume in UI behavior |
| TURN not configured | ICE connectivity failure on restricted NAT | STUN-only fallback; relay media may fail; document known gap |

---

## 13. Acceptance criteria (Phase 1 design)

| # | Criterion |
|---|-----------|
| AC-1 | Frontend architecture documented: route reuse, component inventory, media adapter abstraction |
| AC-2 | Layout grid 2/4/6/9/16 specified with host pin and active speaker highlight |
| AC-3 | Media adapter interface (publish/subscribe/setMediaState/disconnect) specified |
| AC-4 | LiveKitAdapter and WhipWhepAdapter implementations specified |
| AC-5 | Page-level media flows for discovery, studio, room documented |
| AC-6 | API contracts consumed from backend documented |
| AC-7 | Socket.IO event contracts consumed documented |
| AC-8 | State management (hook-based, no new global store) specified |
| AC-9 | Frontend security requirements FSEC-1..5 documented |
| AC-10 | Failure scenarios with detection/mitigation documented |
| AC-11 | No frontend code changes made in this design phase |

---

## 14. Migration / rollback strategy

- **Feature flags:** Interactive room mode, LiveKit adapter, participant grid, moderation toolbar all behind feature flags.
- **Rollback:** Disable interactive room flag → room page falls back to existing MediaMTX WHEP broadcast (already working).
- **Additive UI:** New components additive; no existing page removed or modified unless approved.
- **No rollback requires modifying Phase 0 audit documents.**

---

## 15. Open unknowns (do not assume)

1. **MediaMTX authoritative version:** 1.21.3 vs v1.15.0 — UNKNOWN.
2. **LiveKit client SDK version:** Not yet selected; confirm before implementation.
3. **TURN deployment:** coturn or managed TURN — UNKNOWN; affects ICE config in frontend.
4. **Dual route tree (`App.tsx` vs `app/App.tsx`):** Only `app/App.tsx` registers LIVE routes; cleanup/maintenance risk noted but out of Phase 1 scope.

---

**End of Phase 1 Document 3 — Frontend and Media Flow Design. Design only; no changes made.**