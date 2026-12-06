# AVYRA LIVE Streaming & Real-Time Gifting — Frontend–Backend Integration Design

This document defines the exact integration architecture between the **AVYRA User Web App (`apps/user`)** and the **Backend / MediaMTX / Socket.IO Stack**, covering LIVE room lifecycle, WHIP/RTMP/HLS streaming, surface-enforced gift economy (`< 100` coins on Short Feed vs **all gifts** on LIVE), real-time gift animations & combos, multi-guest stage control, and cross-room PK battles.

---

## 1. Existing Frontend LIVE & Gift Modules

| Module Path | Responsibility |
| --- | --- |
| `apps/user/src/screens/LiveScreens.tsx` | `LiveFeedScreen`, `LiveDiscoveryScreen`, `LiveRoomView`, `GoLivePreviewScreen`, multi-guest grid, host moderation, polls, pinned notices, and gift goal progress |
| `apps/user/src/components/LiveHlsPlayer.tsx` | Adaptive WHEP (WebRTC ultra-low-latency) -> HLS (`hls.js`) -> native video playback with automatic reconnect |
| `apps/user/src/services/browserBroadcast.ts` | Browser `getUserMedia` / `getDisplayMedia` -> MediaMTX WHIP (`POST /whip`) publishing |
| `apps/user/src/components/LiveInteractionLayer.tsx` | Floating likes & synchronized PK gift streak popups (`useLiveBattleFeed`) + WebAudio spatial SFX |
| `apps/user/src/components/LivePkSuite.tsx` | Split-screen PK Battle banner, Power Surge meter (`2×` bonus window), battle history & tutorial modals |
| `apps/user/src/components/GiftAnimationStage.tsx` | Three.js WebGL 3D procedural stage (`Gift3DModels.ts`) + `GiftScreenMotionChoreography` overlay |
| `apps/user/src/components/GiftVisualDesigns.tsx` | Custom SVG gift emblems & per-gift TikTok-style screen choreography registry (`getGiftAnimationMeta`) |
| `apps/user/src/engine/GiftAnimationEngine.ts` | Priority queue, 8s combo window escalation (`comboCount`), audio cue timing & reduced-motion throttling |
| `apps/user/src/engine/businessRules.ts` | Client mirror of surface rules (`isGiftEligibleForSurface`) & LIVE access eligibility (`followers > 1,000`) |
| `apps/user/src/services/platformClient.ts` | REST client for `/api/v1/live/rooms`, `/api/v1/battles`, `/api/v1/recordings`, and MediaMTX probe |
| `apps/user/src/services/coreApi.ts` | Authenticated core REST client (`/api/v1/gifts/*`, `/api/v1/live/sessions/:id/gifts`, `/api/v1/wallet/*`) |

---

## 2. End-to-End LIVE Streaming & MediaMTX Lifecycle

```
Creator UI (GoLivePreview)          Backend API (/api/v1/live)           MediaMTX Media Server
──────────────────────────          ──────────────────────────           ─────────────────────
1. Check getLiveAccessEligibility
   (followers > 1,000 & active)
2. POST /live/rooms ──────────────▶ Validate eligibility + create
                                    room + signed streamKeyToken
                                    ◀── { room, ingestCredentials:
                                          whipPublishUrl, rtmpUrl,
                                          whepPlaybackUrl, hlsUrl }
3. Publish WebRTC WHIP OR OBS RTMP ─────────────────────────────────────▶ Authenticate stream key
                                    ◀── Webhook: on_publish(path, key) ── Validate streamKeyToken
                                    Transition room -> LIVE (verified)
4. Emit room:live to Discovery ◀── Broadcast live room card + playback URLs
5. Viewer opens LiveRoomView ───────────────────────────────────────────▶ WHEP (sub-1s) or HLS fallback
6. Host clicks End Stream ────────▶ POST /live/rooms/:id/transition
                                    { nextState: 'ENDED' }
                                    Emit room:ended + save VOD metadata
```

### Key MediaMTX Integration Rules
1. **Never expose raw stream keys in room listings**: `/api/v1/live/rooms` returns `streamKeyMasked` only; `rawStreamKeyToken` is returned solely to the authenticated host on `POST /live/rooms` or `POST /live/rooms/:id/rotate-key`.
2. **MediaMTX Webhook Authentication**: MediaMTX `runOnReady` / external auth HTTP hook verifies `token` against Redis/DB before allowing publish on `/live/{roomSlug}`.
3. **Playback Fallback Order in `LiveHlsPlayer.tsx`**:
   - First attempt **WHEP** (`whepPlaybackUrl`) for sub-second WebRTC interaction during PK battles.
   - Automatic fallback to **HLS** (`hlsPlaybackUrl`) when behind restrictive NATs or mobile networks.

---

## 3. Server-Authoritative Gift Rules & Catalog Sync

### Surface Eligibility Policy (Must Match Client & Server)
| Surface | Allowed Coin Range | Who Is Eligible | Server Endpoint |
| --- | --- | --- | --- |
| **Short Feed (`short_feed`)** | **`1 <= coinCost < 100`** (`1–99` coins only) | **All creators** (no follower bypass) | `POST /api/v1/posts/:postId/gifts` or `POST /api/v1/gifts/send` (`surface: 'short_feed'`) |
| **LIVE Rooms (`live`)** | **ALL enabled gifts (`1` to `5,000+` coins)** | All active LIVE rooms | `POST /api/v1/live/sessions/:sessionId/gifts` (`surface: 'live'`) |

> **Critical Validation Guard**: The backend gift send service MUST inspect `surface` + `gift.coinCost`. If `surface === 'short_feed'` and `gift.coinCost >= 100`, reject with HTTP `400 Bad Request` (`"Short Feed only allows gifts under 100 coins"`).

### Full Gift Catalog Codes (`apps/user/src/data/seedData.ts`)
Ensure backend catalog seed (`gifts` table) includes all **37 gift `code` entries** so `coreApi.resolveGiftIdByCode(code)` resolves every client gift without `null`:

- **Short Feed & LIVE (`coinCost < 100`, 22 gifts)**:
  `g_chiya` (1), `g_paper_plane` (3), `g_momo` (5), `g_love_heart` (10), `g_rose` (10), `g_boba` (12), `g_selroti` (15), `g_laphing` (20), `g_marigold` (25), `g_khukuri` (30), `g_yomari` (35), `g_shooting_star` (45), `g_teej_madal` (45), `g_flying_kiss` (50), `g_dhaka` (50), `g_holi_abir` (65), `g_scooter` (69), `g_lantern` (75), `g_tihar_diyo` (88), `g_trophy` (89), `g_bouquet` (95), `g_love_letter` (99).
- **LIVE Exclusive (`coinCost >= 100`, 15 gifts)**:
  `g_sarangi` (100), `g_tika_jamara` (108), `g_chhath_arghya` (125), `g_damaru_trishul` (150), `g_dj_booth` (199), `g_yacht` (299), `g_superbike` (399), `g_supercar` (500), `g_promise_ring` (520), `g_palace` (1000), `g_love_wings` (1314), `g_helicopter` (1500), `g_everest` (2500), `g_phoenix` (3500), `g_galaxy` (5000).

### Atomic Ledger & Idempotency Flow
1. Client generates `idempotencyKey = crypto.randomUUID()` per dispatch inside `AVYRAContext.sendGift`.
2. Backend opens a PostgreSQL serializable/row-locked transaction:
   - Verifies unique `(senderId, idempotencyKey)` has not already settled.
   - Locks sender wallet row (`SELECT ... FOR UPDATE`), verifies `coinBalance >= totalDebit`.
   - Computes server-side creator credit vs platform split (`computeGiftCoinSplit` policy).
   - Inserts immutable double-entry rows into `wallet_ledger` and `gift_transactions`.
   - Increments `live_rooms.giftGoalCurrent` and (if `battleId` active) applies surge multiplier to `pk_battles.challengerScore` / `defenderScore`.
3. Backend publishes real-time payload to Redis Pub/Sub -> Socket.IO `/live` room so **all viewers + host** trigger `giftAnimationEngine.enqueue(...)` simultaneously.

---

## 4. Real-Time Socket.IO `/live` Namespace Contract

### Connection & Room Lifecycle
- **Namespace**: `wss://<api-host>/live` (auth handshake passes JWT `auth: { token }`)
- **Client -> Server Events**:
  - `room:join` `{ roomId: string }` -> joins Socket room `live:${roomId}`, returns hydrated snapshot `{ viewerCount, pinnedNotice, slowChatMode, activePoll, supportersTop10, activeBattle }`
  - `room:leave` `{ roomId: string }`
  - `chat:send` `{ roomId: string, text: string, clientMessageId: string }` -> server enforces slow-mode cooldown, mute list, and profanity/spam filter
  - `reaction:like` `{ roomId: string, count: number, emoji?: string }` -> throttled/batched every `500ms` into `reaction:burst`
  - `stage:request_seat` / `stage:respond_seat` / `stage:toggle_mute` (host-verified RBAC)
  - `poll:create` / `poll:vote`

- **Server -> Client Broadcast Events**:
  - `room:presence` `{ roomId, viewerCount }`
  - `chat:message` `{ id, senderId, senderUsername, senderName, text, isGift, giftEmoji?, createdAt }`
  - `gift:animation` (consumed directly by `giftAnimationEngine.enqueue(...)` + `liveBattleFeed.publishGiftStreak(...)`):
    ```json
    {
      "eventId": "evt_01J...",
      "roomId": "room_uuid",
      "giftCode": "g_superbike",
      "giftName": "Cyber Sport Bike",
      "giftEmoji": "🏍️",
      "quantity": 1,
      "totalCoins": 399,
      "receiverCreditedCoins": 359,
      "senderUsername": "aarav_ktm",
      "recipientName": "Sita Gurung",
      "recipientUsername": "sita_vibes",
      "comboCount": 3,
      "pkMultiplierApplied": 2,
      "pkSide": "host",
      "sentAtMs": 1765000000000
    }
    ```
  - `pk:state` `{ battleId, state, hostScore, opponentScore, remainingSec, surgeMultiplier, winnerSide }`
  - `room:ended` `{ roomId, reason, endedAt }`

---

## 5. Cross-Room PK Battle State Machine

1. **Challenge**: Host A calls `POST /api/v1/battles` (`{ challengerRoomId, defenderRoomId, mode, durationSec }`). Backend emits `pk:invite` to Host B's Socket room.
2. **Accept**: Host B calls `POST /api/v1/battles/:id/respond` (`{ accept: true }`). Backend sets `startedAtMs`, `endsAtMs`, locks multi-guest seats (`pkLockedSeats: true`), and emits `pk:started` to both rooms.
3. **Power Surge Window**: Final `30s` (or server-configured `surgeLastSec`) activates `2×` or `3×` score multiplier on incoming gifts. Client shows `PkPowerSurgeMeter`; **backend alone computes final weighted score** from `gift_transactions`.
4. **Completion**: Server timer or `POST /api/v1/battles/:id/complete` settles `winnerSide` (`'A' | 'B' | 'DRAW'`), increments win streak, and broadcasts `pk:ended` so both rooms render `PKBattleWinnerCelebration`.

---

## 6. Frontend–Backend Integration Gap Checklist

| Area | Current Frontend Behavior | Required Backend Action to Go 100% Live |
| --- | --- | --- |
| **Socket.IO `/live` client** | `AVYRAContext` & `liveBattleFeed` rely on optimistic updates + polling (`getLiveChat`) | Add `socket.io-client` subscriber in `apps/user/src/services/liveSocket.ts` wiring `gift:animation`, `chat:message`, `room:presence`, `pk:state` |
| **37-Gift DB Seed** | All 37 gifts + 3D/SVG choreography live in `seedData.ts` & `GiftVisualDesigns.tsx` | Seed the 10 new gift `code`s (`g_superbike`, `g_scooter`, `g_helicopter`, `g_phoenix`, `g_dj_booth`, `g_trophy`, `g_shooting_star`, `g_paper_plane`, `g_bouquet`, `g_boba`) into backend `gifts` table |
| **Short Feed `< 100` Guard** | Enforced in `businessRules.ts`, `SendCoinsBottomSheet`, and `AVYRAContext.sendGift` | Enforce `gift.coinCost < 100` when `surface === 'short_feed'` inside `GiftsService.sendGift` |
| **MediaMTX WHIP/WHEP** | `browserBroadcast.ts` + `LiveHlsPlayer.tsx` ready with URL fields | Configure MediaMTX `mediamtx.yml` webhook URLs and STUN/TURN (`coturn`) credentials for mobile WebRTC |
| **Multi-Guest Seat Sync** | Local state in `LiveRoomView` (`stageRules`, `pendingRequests`) | Persist guest seat roster in Redis `live:room:{id}:seats` with host-only approval endpoints |
| **Gift Combo Authority** | `GiftAnimationEngine` tracks 8s local combo window | Track `(roomId, senderId, giftCode)` 8s sliding window in Redis `INCR` + `EXPIRE 8` and include `comboCount` in `gift:animation` broadcast |
