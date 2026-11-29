# LIVE

| Route | Component | Guard | Data |
|---|---|---|---|
| `/live` | `LiveDiscoveryPage` | — | **Live** |
| `/live/studio` | `LiveCreatorStudioPage` | ✓ | **Live** |
| `/live/:id` | `LiveRoomPage` | — | **Live** |

Services: `apps/user/src/features/live/api/liveApi.ts` — a typed wrapper over `/live/sessions*`.

## Session lifecycle exposed by the client

`liveApi` maps one method per backend transition. The lifecycle the UI can drive:

```
create (POST /live/sessions)
   → prepare  (POST …/prepare)
   → start    (POST …/start)
   → stop | end | cancel
```

Additional endpoints: `/publisher/verify`, `/connection-status`, `/report-connection`, `/playback`, `/join`, `/leave`, `/heartbeat`, `/viewers/count`, `/chat/messages` (GET + POST), `/live/creator/me`, `/live/creator/me/history`.

Backend and infrastructure detail lives in `docs/live-infrastructure/` and `docs/live-mediamtx/`.

## `/live` — Discovery

Grid of active sessions from `GET /live/sessions`.

## `/live/studio` — Creator studio

Guarded. Drives create → prepare → start, and surfaces publisher verification plus connection status. Ends a session through stop/end/cancel depending on the state the backend reports.

The endpoint set implies MediaMTX-backed publishing (WHIP/WHEP style). See `docs/live-mediamtx/` before changing the transport.

## `/live/:id` — Room

Joins with `POST …/join`, leaves with `POST …/leave`, and keeps presence alive with `POST …/heartbeat`. Viewer count from `GET …/viewers/count`; chat via `/chat/messages`.

## Known gaps

- **No documented reconnect policy in the UI.** The API exposes `report-connection` and `connection-status`; how aggressively the page retries is not specified here — verify in `LiveRoomPage` before asserting behaviour.
- **No chat moderation controls in the room.** Moderation of live content is not present in this component set.
- **No `/live/create`, `/live/end`, `/live/cohost` or `/live/broadcast` routes.** Older documentation listed them; they do not exist. Creation and ending are state inside `/live/studio`.

## Editing rules

The LIVE surface has its own infrastructure documentation. A design change here must not alter:
- the publish/playback transport,
- session state transitions,
- the meaning of `cleanupWarning` on stop/end/cancel.
