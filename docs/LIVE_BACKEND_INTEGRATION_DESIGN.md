# AVYRA LIVE Streaming & Real-Time 4-Tier Gifting — Frontend–Backend Integration Design

This document defines the exact integration architecture between the **AVYRA User Web App (`apps/user`)** and the **Backend / MediaMTX / Socket.IO Stack**, covering LIVE room lifecycle, WHIP/RTMP/HLS streaming, surface-enforced 4-tier TikTok-style + Nepal gift economy (`1` to `44,999` coins, strictly `< 100` coins on Short Feed vs **all 55 gifts unlocked** on LIVE), lower-left combo banners + 3-second radial combo chaining, coin-weighted priority-queue 3D takeovers, multi-guest stage control, and cross-room PK battles.

---

## 1. Frontend LIVE & Gift Architecture Modules

| Module Path | Responsibility |
| --- | --- |
| `apps/user/src/screens/LiveScreens.tsx` | `LiveFeedScreen`, `LiveDiscoveryScreen`, `LiveRoomView`, `GoLivePreviewScreen`, multi-guest grid, host moderation, polls, pinned notices, and gift goal progress |
| `apps/user/src/components/LiveHlsPlayer.tsx` | Adaptive WHEP (WebRTC ultra-low-latency) -> HLS (`hls.js`) -> native video playback with automatic reconnect |
| `apps/user/src/services/browserBroadcast.ts` | Browser `getUserMedia` / `getDisplayMedia` -> MediaMTX WHIP (`POST /whip`) publishing |
| `apps/user/src/components/LiveInteractionLayer.tsx` | Floating likes & synchronized PK gift streak popups (`useLiveBattleFeed`) + WebAudio spatial SFX |
| `apps/user/src/components/LivePkSuite.tsx` | Split-screen PK Battle banner, Power Surge meter (`2×` bonus window), battle history & tutorial modals |
| `apps/user/src/components/GiftComboHUD.tsx` | Non-blocking portaled HUD rendering **Lower-Left Slide-In Combo Banners** (`×N`) and **Bottom-Right 3-Second Radial Combo Button** for Tier 1–2 gifts |
| `apps/user/src/components/GiftAnimationStage.tsx` | Three.js WebGL 3D procedural stage (`Gift3DModels.ts`), Tier 4 gold top takeover banner (`👑 VIP TAKEOVER`), and `GiftScreenMotionChoreography` |
| `apps/user/src/components/GiftVisualDesigns.tsx` | Custom SVG gift emblems & per-gift choreography registry (`GIFT_ANIMATION_META_MAP`, 55 gifts) |
| `apps/user/src/engine/Gift3DModels.ts` | Procedural Three.js 3D builders (`buildMoneyGunScene`, `buildRocketScene`, `buildSunglassesScene`, `buildLionScene`, `buildUniverseScene`, vehicle/heritage builders) |
| `apps/user/src/engine/GiftAnimationEngine.ts` | Coin-weighted priority queue (`computePriorityScore`), Tier 1–2 combo banner + 3s radial combo window (`useGiftComboHud`), and Tier 3–4 full-stage sequencer |
| `apps/user/src/engine/businessRules.ts` | Surface enforcement (`isGiftEligibleForSurface`), `getGiftAnimationTier`, `estimateGiftNpr` (`0.85 NPR/coin`), `getGifterLevelInfo` (`Lv.1–Lv.35`), and LIVE access rule (`followers > 1,000`) |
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

## 3. Server-Authoritative 4-Tier Gift Economy & Complete 55-Gift Catalog

### Surface Eligibility Policy (Must Match Client & Server)

| Surface | Allowed Coin Range | Who Is Eligible | Animation Dispatch Behavior | Server Endpoint |
| --- | --- | --- | --- | --- |
| **Short Feed (`short_feed`)** | **`1 <= coinCost < 100`** (`1–99` coins only, 28 gifts) | **All creators** (no follower bypass) | Tier 1–2 non-blocking combo banner + 3s radial button (or `3D` preview modal) | `POST /api/v1/posts/:postId/gifts` or `POST /api/v1/gifts/send` (`surface: 'short_feed'`) |
| **LIVE Rooms (`live`)** | **ALL 55 gifts (`1` to `44,999` coins)** | All active LIVE rooms | Tier 1–2 -> non-blocking combo HUD; Tier 3–4 -> coin-weighted priority-queue 3D overlay/takeover | `POST /api/v1/live/sessions/:sessionId/gifts` (`surface: 'live'`) |

> **Critical Validation Guard**: The backend gift send service MUST inspect `surface` + `gift.coinCost`. If `surface === 'short_feed'` and `gift.coinCost >= 100`, reject with HTTP `400 Bad Request` (`"Short Feed only allows gifts under 100 coins"`).

### Nepal NPR Coin Packages (`COIN_PACKAGES`)

| Package Code | Name | Base Coins | Bonus Coins | Total Coins | Price (NPR) | Badge |
| --- | --- | --- | --- | --- | --- | --- |
| `pkg_100` | Chiya Pack | 100 | 0 | 100 | NPR 100 | — |
| `pkg_500` | Momo Pack | 500 | 50 | 550 | NPR 450 | Most Popular |
| `pkg_1000` | Thamel Pack | 1,000 | 150 | 1,150 | NPR 800 | +15% Bonus |
| `pkg_2000` | Pokhara Pack | 2,000 | 350 | 2,350 | NPR 1,500 | Best Value |
| `pkg_5000` | Annapurna Pack | 5,000 | 1,000 | 6,000 | NPR 3,500 | +20% Bonus |
| `pkg_10000` | Everest VIP | 10,000 | 2,500 | 12,500 | NPR 6,500 | Creator Tier |
| `pkg_25000` | Sagarmatha Sovereign | 25,000 | 6,000 | 31,000 | NPR 15,500 | +24% VIP |
| `pkg_50000` | AVYRA Universe Vault | 50,000 | 15,000 | 65,000 | NPR 29,999 | Universe VIP |

- **Blended Nepal Gift Valuation**: `NEPAL_BLENDED_NPR_PER_COIN = 0.85` (`estimateGiftNpr(coinCost) = max(1, round(coinCost * 0.85))`).
- **Coin Purchase Rule**: `computeCoinPurchaseBreakdown` tracks a transparent 10% platform fee on gross NPR purchases; provider gateway fees & local taxes remain isolated fields.

### 4-Tier Animation & Drawer Architecture

| Tier | Coin Range | Panel / Surface | UI Presentation & Queue Behavior |
| --- | --- | --- | --- |
| **Tier 1 · Micro & Combo Stickers** | `1–20` coins (14 gifts) | Short Feed & LIVE | Non-blocking lower-left slide-in banner (`×N` bounce) + 3-second floating bottom-right radial countdown combo button |
| **Tier 2 · Interactive & AR FX** | `21–99` (14 gifts, Short Feed & LIVE) + `100–199` (7 gifts, LIVE Only) | Short Feed (`<100`) / LIVE (`100–199`) | Fast screen & AR burst cue + lower-left combo banner (and 3s radial button when `comboEligible: true`) |
| **Tier 3 · Mid-Screen 3D Overlay** | `200–999` coins (7 gifts) | **LIVE Exclusive** | Transparent 3–5s WebGL 3D choreography (`pointer-events-none` LIVE backdrop), priority queued above Tier 1–2 |
| **Tier 4 · Full-Screen Cinematic** | `1,000–44,999` coins (13 gifts) | **LIVE Exclusive** | Full-viewport 3D takeover + gold top announcement (`👑 VIP TAKEOVER · {coins} 🪙`) + strict coin-weighted Priority Queue |

### TikTok Panel Groups & Gifter Levels

- **Drawer Panel Tabs (`GiftPanelGroup`)**:
  - `classic` (**Classic**) — Timeless roses, ice cream, vehicles, and luxury sovereign gifts
  - `interactive` (**Interactive AR**) — Shooting stars, pichkari/confetti, Neon DJ/Sunglasses AR, Money Gun, Rocket
  - `team` (**Team / Fan**) — Fan Club (`Heart Me Fan`), `Pixel GG`, `Team Bracelet`, `Clutch MVP Trophy`, `Celebration Cake Stage`
  - `festival` (**Nepal & Festival**) — Chiya, Momo, Sel Roti, Yomari, Madal, Dashain Tika, Chhath Arghya, Pashupati Damaru, Patan Palace, Sagarmatha, Thunder Garuda
- **Gifter Level Progression (`getGifterLevelInfo`)**:
  - `Lv.1` Chiya Supporter (`0+`) -> `Lv.3` Kathmandu Fan (`100+`) -> `Lv.5` Pokhara Patron (`500+`) -> `Lv.10` Himalayan Ace (`2,500+`) -> `Lv.15` Patan Royalty (`10,000+`) -> `Lv.25` Everest Sovereign (`35,000+`) -> `Lv.35` Universe Legend (`100,000+`).

### Complete 55-Gift Catalog Codes (`apps/user/src/data/seedData.ts`)

Ensure the backend `gifts` table seeds every `code` below so `coreApi.resolveGiftIdByCode(code)` resolves 100% of client dispatches without returning `null`:

#### Tier 1 (`1–20` Coins — Short Feed & LIVE, 14 Gifts)
| `code` | Name | Coins | ≈ NPR | Panel Group | `comboEligible` |
| --- | --- | --- | --- | --- | --- |
| `g_rose` | Laligurans Rose | 1 | 1 | `classic` | `true` |
| `g_chiya` | Himalayan Chiya | 1 | 1 | `festival` | `true` |
| `g_ice_cream` | Himalayan Kulfi | 1 | 1 | `classic` | `true` |
| `g_heart_me` | Heart Me Fan | 1 | 1 | `team` | `true` |
| `g_gg_pulse` | Pixel GG | 1 | 1 | `team` | `true` |
| `g_paper_plane` | Paper Jet | 3 | 3 | `classic` | `true` |
| `g_momo` | Chicken Momo | 5 | 4 | `festival` | `true` |
| `g_finger_heart` | Finger Heart | 5 | 4 | `classic` | `true` |
| `g_love_heart` | Heart Pulse | 10 | 9 | `classic` | `true` |
| `g_friendship_band` | Team Bracelet | 10 | 9 | `team` | `true` |
| `g_boba` | Iced Boba & Matcha | 12 | 10 | `classic` | `true` |
| `g_selroti` | Sel Roti & Achar | 15 | 13 | `festival` | `true` |
| `g_laphing` | Boudha Laphing | 20 | 17 | `festival` | `true` |
| `g_perfume` | Himalayan Musk | 20 | 17 | `classic` | `true` |

#### Tier 2 — Short Feed & LIVE (`21–99` Coins, 14 Gifts)
| `code` | Name | Coins | ≈ NPR | Panel Group | `comboEligible` |
| --- | --- | --- | --- | --- | --- |
| `g_marigold` | Marigold Garland | 25 | 21 | `festival` | `true` |
| `g_khukuri` | Khukuri Charm | 30 | 26 | `interactive` | `true` |
| `g_yomari` | Steamed Yomari Platter | 35 | 30 | `festival` | `true` |
| `g_shooting_star` | Shooting Star | 45 | 38 | `interactive` | `true` |
| `g_teej_madal` | Teej Crimson Madal | 45 | 38 | `festival` | `true` |
| `g_flying_kiss` | Flying Kiss | 50 | 43 | `interactive` | `true` |
| `g_dhaka` | Dhaka Topi Crown | 50 | 43 | `festival` | `true` |
| `g_holi_abir` | Holi Pichkari & Abir | 65 | 55 | `festival` | `true` |
| `g_scooter` | Thamel Street Moto | 69 | 59 | `interactive` | `true` |
| `g_lantern` | Swayambhu Lanterns | 75 | 64 | `festival` | `true` |
| `g_tihar_diyo` | Tihar Diyo & Rangoli | 88 | 75 | `festival` | `true` |
| `g_trophy` | Clutch MVP Trophy | 89 | 76 | `team` | `true` |
| `g_bouquet` | Velvet Rose Bouquet | 95 | 81 | `classic` | `true` |
| `g_love_letter` | Love Letter | 99 | 84 | `classic` | `true` |

#### Tier 2 — LIVE Exclusive (`100–199` Coins, 7 Gifts)
| `code` | Name | Coins | ≈ NPR | Panel Group | `comboEligible` |
| --- | --- | --- | --- | --- | --- |
| `g_sarangi` | Sarangi Encore | 100 | 85 | `festival` | `true` |
| `g_confetti_blast` | Confetti Cannon | 100 | 85 | `interactive` | `true` |
| `g_tika_jamara` | Dashain Tika & Jamara | 108 | 92 | `festival` | `false` |
| `g_chhath_arghya` | Chhath Surya Arghya | 125 | 106 | `festival` | `false` |
| `g_damaru_trishul` | Pashupati Sacred Damaru | 150 | 128 | `festival` | `false` |
| `g_sunglasses_ar` | Neon Sunglasses AR | 199 | 169 | `interactive` | `true` |
| `g_dj_booth` | Neon DJ Drop | 199 | 169 | `interactive` | `false` |

#### Tier 3 — LIVE Exclusive Mid-Screen 3D Overlay (`200–999` Coins, 7 Gifts)
| `code` | Name | Coins | ≈ NPR | Panel Group | 3D Scene Model |
| --- | --- | --- | --- | --- | --- |
| `g_yacht` | Phewa Yacht | 299 | 254 | `classic` | `buildYachtScene` |
| `g_birthday_stage` | Celebration Cake Stage | 300 | 255 | `team` | `buildCelebrationCakeScene` |
| `g_superbike` | Cyber Sport Bike | 399 | 339 | `classic` | `buildSuperbikeScene` |
| `g_money_gun` | Himalayan Money Gun | 500 | 425 | `interactive` | `buildMoneyGunScene(false)` |
| `g_rocket` | Pokhara Neon Rocket | 500 | 425 | `interactive` | `buildRocketScene` |
| `g_supercar` | Thamel Supercar | 500 | 425 | `classic` | `buildSupercarScene` |
| `g_promise_ring` | Promise Ring | 520 | 442 | `classic` | `buildDiamondRingScene` |

#### Tier 4 — LIVE Exclusive Full-Screen Cinematic Takeover (`1,000–44,999` Coins, 13 Gifts)
| `code` | Name | Coins | ≈ NPR | Panel Group | 3D Scene Model |
| --- | --- | --- | --- | --- | --- |
| `g_palace` | Patan Royal Palace | 1,000 | 850 | `festival` | `buildPalaceScene` |
| `g_love_wings` | Love Wings | 1,314 | 1,117 | `classic` | `buildAngelWingsScene` |
| `g_helicopter` | Everest Heli Flyover | 1,500 | 1,275 | `classic` | `buildHelicopterScene` |
| `g_everest` | Sagarmatha Summit | 2,500 | 2,125 | `festival` | `buildEverestScene` |
| `g_phoenix` | Golden Phoenix | 3,500 | 2,975 | `classic` | `buildPhoenixScene` |
| `g_diamond_gun` | Diamond Khukuri Gun | 5,000 | 4,250 | `interactive` | `buildMoneyGunScene(true)` |
| `g_galaxy` | Annapurna Galaxy | 5,000 | 4,250 | `classic` | `buildGalaxyScene` |
| `g_interstellar` | Interstellar Mustang | 10,000 | 8,500 | `classic` | `buildUfoScene` |
| `g_planet` | Himalayan Planet | 15,000 | 12,750 | `classic` | `buildUniverseScene(true)` |
| `g_diamond_flight` | Diamond Jet Flight | 18,000 | 15,300 | `classic` | `buildHelicopterScene` (VIP Jet) |
| `g_lion` | Royal Himalayan Lion | 29,999 | 25,499 | `classic` | `buildLionScene` |
| `g_thunder_garuda` | Thunder Garuda | 39,999 | 33,999 | `festival` | `buildPhoenixScene` (Thunder) |
| `g_universe` | AVYRA Universe | 44,999 | 38,249 | `classic` | `buildUniverseScene(false)` |

*(Note: 14 Tier 1 + 14 Tier 2 Short + 7 Tier 2 LIVE + 7 Tier 3 + 13 Tier 4 = **55 gifts total**, all priced between `1` and `44,999` coins.)*

### Atomic Ledger & Idempotency Flow
1. Client generates `idempotencyKey = crypto.randomUUID()` per dispatch inside `AVYRAContext.sendGift` (and increments `comboKey = ${senderId}:${giftCode}:${roomId}` for rapid radial combo taps).
2. Backend opens a PostgreSQL serializable/row-locked transaction:
   - Verifies unique `(senderId, idempotencyKey)` has not already settled.
   - Locks sender wallet row (`SELECT ... FOR UPDATE`), verifies `coinBalance >= totalDebit`.
   - Enforces `surface === 'short_feed' => gift.coinCost < 100`.
   - Computes server-side creator credit vs platform split (`computeGiftCoinSplit` policy) and updates user `totalSpentCoins` (persisting server-authoritative Gifter Level).
   - Inserts immutable double-entry rows into `wallet_ledger` and `gift_transactions`.
   - Increments `live_rooms.giftGoalCurrent` and (if `battleId` active) applies surge multiplier to `pk_battles.challengerScore` / `defenderScore`.
3. Backend publishes real-time payload to Redis Pub/Sub -> Socket.IO `/live` room so **all viewers + host** route Tier 1–2 events to combo banners and Tier 3–4 events into the Priority Queue simultaneously.

---

## 4. Real-Time Socket.IO `/live` Namespace Contract

### Connection & Room Lifecycle
- **Namespace**: `wss://<api-host>/live` (auth handshake passes JWT `auth: { token }`)
- **Client -> Server Events**:
  - `room:join` `{ roomId: string }` -> joins Socket room `live:${roomId}`, returns hydrated snapshot `{ viewerCount, pinnedNotice, slowChatMode, activePoll, supportersTop10, activeBattle, activeTakeoverQueue }`
  - `room:leave` `{ roomId: string }`
  - `chat:send` `{ roomId: string, text: string, clientMessageId: string }` -> server enforces slow-mode cooldown, mute list, and profanity/spam filter
  - `reaction:like` `{ roomId: string, count: number, emoji?: string }` -> throttled/batched every `500ms` into `reaction:burst`
  - `stage:request_seat` / `stage:respond_seat` / `stage:toggle_mute` (host-verified RBAC)
  - `poll:create` / `poll:vote`

### Tiered Gift Real-Time Events (Server -> Client Broadcast)

1. **`live:gift:combo` (Tier 1 & Tier 2 Non-Blocking Combo Banner + 3s Radial Chain)**
   - Emitted for gifts with `animationTier <= 2` (`1–199` coins).
   - Rendered by `GiftComboHUD.tsx` as a lower-left slide-in banner (`bottom-24 left-3`, up to 2 simultaneous rows) and arms the sender's 3-second radial countdown combo button (`expiresAtMs = sentAtMs + 3000`).
   - Backend tracks `(roomId, senderId, giftCode)` in a sliding **8-second Redis key** (`INCR` + `EXPIRE 8`) to assign authoritative `comboCount`.
   ```json
   {
     "eventId": "evt_combo_01J...",
     "roomId": "room_uuid",
     "animationTier": 1,
     "giftCode": "g_rose",
     "giftName": "Laligurans Rose",
     "giftEmoji": "🌹",
     "quantity": 1,
     "totalCoins": 1,
     "nprApprox": 1,
     "comboCount": 14,
     "comboEligible": true,
     "senderId": "usr_uuid",
     "senderUsername": "aarav_ktm",
     "senderGifterLevel": 10,
     "recipientName": "Sita Gurung",
     "recipientUsername": "sita_pokhara",
     "pkMultiplierApplied": 1,
     "pkSide": "host",
     "sentAtMs": 1765000000000,
     "expiresAtMs": 1765000003000
   }
   ```

2. **`live:gift:takeover` (Tier 3 & Tier 4 Priority-Queue 3D Stage Takeover)**
   - Emitted for gifts with `animationTier >= 3` (`200–44,999` coins).
   - Sorted on both Redis Sorted Set (`ZADD live:queue:${roomId} priorityScore payload`) and `GiftAnimationEngine.ts` via coin-weighted scoring (`priorityScore = totalCoins * 10 + tierWeight * 1000`, where Tier 4 outranks Tier 3).
   - Tier 4 (`>= 1,000` coins) triggers full-viewport 3D WebGL takeover + gold top announcement pill (`👑 VIP TAKEOVER · {totalCoins} 🪙`).
   ```json
   {
     "eventId": "evt_takeover_01J...",
     "roomId": "room_uuid",
     "animationTier": 4,
     "priorityScore": 453990,
     "giftCode": "g_universe",
     "giftName": "AVYRA Universe",
     "giftEmoji": "🌠",
     "quantity": 1,
     "totalCoins": 44999,
     "nprApprox": 38249,
     "receiverCreditedCoins": 40499,
     "senderId": "usr_uuid",
     "senderUsername": "aarav_ktm",
     "senderGifterLevel": 25,
     "recipientName": "Prakash Gandharba",
     "recipientUsername": "sarangi_sessions",
     "durationMs": 7500,
     "pkMultiplierApplied": 2,
     "pkSide": "host",
     "sentAtMs": 1765000000000
   }
   ```

3. **Other Room Events**:
   - `room:presence` `{ roomId, viewerCount }`
   - `chat:message` `{ id, senderId, senderUsername, senderName, text, isGift, giftEmoji?, gifterLevel?, createdAt }`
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
| **Socket.IO `/live` client** | `AVYRAContext` & `GiftAnimationEngine` run local optimistic combo HUD + priority queue | Add `socket.io-client` subscriber in `apps/user/src/services/liveSocket.ts` wiring `live:gift:combo`, `live:gift:takeover`, `chat:message`, `room:presence`, `pk:state` |
| **Full 55-Gift DB Seed** | All 55 gifts (`1–44,999` coins), panel groups, 3D builders, and NPR valuations live in `seedData.ts`, `GiftVisualDesigns.tsx`, and `Gift3DModels.ts` | Seed all gift `code`s (`g_ice_cream`, `g_heart_me`, `g_gg_pulse`, `g_finger_heart`, `g_friendship_band`, `g_perfume`, `g_confetti_blast`, `g_sunglasses_ar`, `g_birthday_stage`, `g_money_gun`, `g_rocket`, `g_diamond_gun`, `g_planet`, `g_diamond_flight`, `g_lion`, `g_thunder_garuda`, `g_universe`, etc.) into backend `gifts` table |
| **Coin Bundle Seed** | `pkg_100` to `pkg_50000` (up to NPR 29,999) live in `COIN_PACKAGES` | Add `pkg_25000` (`25,000 + 6,000`, NPR 15,500) & `pkg_50000` (`50,000 + 15,000`, NPR 29,999) to wallet recharge catalog & Khalti/eSewa SKU map |
| **Short Feed `< 100` Guard** | Enforced in `businessRules.ts`, `SendCoinsBottomSheet`, and `AVYRAContext.sendGift` | Enforce `gift.coinCost < 100` when `surface === 'short_feed'` inside `GiftsService.sendGift` |
| **Gifter Level Authority** | Client derives `Lv.1–Lv.35` via `getGifterLevelInfo(totalSpentCoins)` | Persist `totalSpentCoins` & `gifterLevel` on `users` table and stamp `senderGifterLevel` onto `chat:message`, `live:gift:combo`, and `live:gift:takeover` |
| **Priority Queue & Combo Redis** | `GiftAnimationEngine` runs client coin-weighted priority queue & 3s radial / 8s combo window | Track `(roomId, senderId, giftCode)` 8s Redis combo counter + Redis Sorted Set priority queue (`ZPOPMAX`) for Tier 3–4 synchronized broadcasts |
| **MediaMTX WHIP/WHEP** | `browserBroadcast.ts` + `LiveHlsPlayer.tsx` ready with URL fields | Configure MediaMTX `mediamtx.yml` webhook URLs and STUN/TURN (`coturn`) credentials for mobile WebRTC |
| **Multi-Guest Seat Sync** | Local state in `LiveRoomView` (`stageRules`, `pendingRequests`) | Persist guest seat roster in Redis `live:room:{id}:seats` with host-only approval endpoints |
