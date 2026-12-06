import { Router } from 'express';
import type { Request, Response } from 'express';
import { platformFlags } from './platformFlags.ts';
import {
  BATTLE_MODE_STRATEGIES,
  BattleModeId,
  CaptureProviderType,
  liveEngine,
  LiveSessionState,
} from './liveEngine.ts';
import { financialService, calculateCoinPurchaseBreakdown } from './financialPolicy.ts';
import { mediaMtxAdapter } from './mediaMtxAdapter.ts';
import { recordingsRepo } from './recordingsRepo.ts';
import { emitPlatform } from './events.ts';
import { isPgEnabled, pgStore } from './pgStore.ts';

export function createPlatformRouter(): Router {
  const router = Router();

  // MediaMTX external-auth hook — mediamtx.yml authHTTPAddress points here.
  // Publish requires the room's stream key token; read/playback is allowed for
  // any known room path (public live viewing).
  router.post('/internal/mediamtx/auth', (req: Request, res: Response) => {
    const action = String(req.body?.action || '').toLowerCase();
    const path = String(req.body?.path || '').replace(/^\//, '');
    if (!path) return res.status(403).json({ error: 'path_required' });
    if (!['publish', 'read', 'playback', 'play'].includes(action)) {
      return res.status(403).json({ error: 'unsupported_action' });
    }
    const body = req.body ?? {};
    const queryToken = typeof body.query === 'string'
      ? new URLSearchParams(body.query.replace(/^\?/, '')).get('token') ?? undefined
      : undefined;
    const token = body.token || body.password || queryToken || undefined;
    const result = liveEngine.authorizeMediaPath(path, action, token);
    if (!result.allowed) return res.status(403).json({ error: result.reason });
    return res.status(200).json({ allowed: true });
  });

  // 1. Public Platform Config & Feature Flags
  router.get('/platform/config', async (_req: Request, res: Response) => {
    const manifest = financialService.getManifestSnapshot();
    const mediaProbe = await mediaMtxAdapter.probeControlApi({ timeoutMs: 700 });
    res.json({
      version: '1.0.0',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      flags: platformFlags.getPublicFlagMap(),
      featureList: platformFlags.getAllFlags(),
      mediaServer: mediaProbe,
      battleModes: Object.values(BATTLE_MODE_STRATEGIES),
      financialPolicy: manifest.policy,
      giftManifestVersion: manifest.version,
      capabilities: {
        webBrowserCapture: ['camera', 'microphone', 'getDisplayMedia', 'MediaRecorder'],
        obsLocalControl: 'obs-websocket-v5-loopback-only',
        externalRuntimesMissing: ['native-android-apk', 'electron-native-game-hook', 'postgres', 'redis'],
      },
    });
  });

  // 2. Authoritative Gift Catalog Manifest & Financial Calculators
  router.get('/gifts/manifest', (_req: Request, res: Response) => {
    res.json(financialService.getManifestSnapshot());
  });

  router.post('/wallet/purchase-quote', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { grossNpr?: number };
    const quote = calculateCoinPurchaseBreakdown(Number(body.grossNpr ?? 0));
    if (!quote.valid) {
      res.status(400).json({ error: 'Gross NPR amount must be positive.' });
      return;
    }
    res.json(quote);
  });

  router.post('/wallet/gift-tx', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        idempotencyKey?: string;
        giftId?: string;
        quantity?: number;
        surface?: 'short_feed' | 'live';
        senderUsername?: string;
        senderBalanceBefore?: number;
        recipientUsername?: string;
        recipientFollowersCount?: number;
        battleId?: string | null;
      };
      const result = financialService.recordGiftLedgerTransaction({
        idempotencyKey: String(body.idempotencyKey ?? ''),
        giftId: String(body.giftId ?? ''),
        quantity: Number(body.quantity ?? 1),
        surface: body.surface === 'short_feed' ? 'short_feed' : 'live',
        senderUsername: String(body.senderUsername ?? ''),
        senderBalanceBefore: Number(body.senderBalanceBefore ?? 0),
        recipientUsername: String(body.recipientUsername ?? ''),
        recipientFollowersCount: Number(body.recipientFollowersCount ?? 0),
        battleId: body.battleId ?? null,
      });
      emitPlatform('live', { kind: 'gift' });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gift transaction rejected.' });
    }
  });

  // 3. Server-Authoritative LIVE Rooms & MediaMTX Endpoint Builder
  router.get('/live/rooms', (req: Request, res: Response) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const state = typeof req.query.state === 'string' ? (req.query.state as LiveSessionState) : undefined;
    res.json({ rooms: liveEngine.listRooms({ category, state }) });
  });

  // Live room chat — ephemeral in-memory message log per room.
  const liveChatStore = new Map<string, Array<{ id: string; senderName: string; senderUsername: string; text: string; createdAt: string }>>();

  router.get('/live/rooms/:roomId/chat', (req: Request, res: Response) => {
    res.json({ messages: (liveChatStore.get(req.params.roomId) ?? []).slice(-100) });
  });

  router.post('/live/rooms/:roomId/chat', (req: Request, res: Response) => {
    const { senderName, senderUsername, text } = (req.body ?? {}) as {
      senderName?: string; senderUsername?: string; text?: string;
    };
    if (!text?.trim()) return res.status(400).json({ error: 'Message text required.' });
    const room = liveEngine.getRoom(req.params.roomId);
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    const msg = {
      id: `lc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderName: (senderName || senderUsername || 'viewer').slice(0, 60),
      senderUsername: (senderUsername || '').slice(0, 60),
      text: text.trim().slice(0, 300),
      createdAt: new Date().toISOString(),
    };
    liveChatStore.set(req.params.roomId, [...(liveChatStore.get(req.params.roomId) ?? []), msg].slice(-200));
    emitPlatform('livechat', { roomId: req.params.roomId });
    res.status(201).json({ message: msg });
  });

  router.post('/live/rooms', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        hostId?: string;
        hostUsername?: string;
        hostDisplayName?: string;
        followersCount?: number;
        accountStatus?: string;
        title?: string;
        category?: string;
        gameTag?: string;
        captureProvider?: CaptureProviderType;
        giftGoalTarget?: number;
        maxParticipants?: 1 | 2 | 4 | 6 | 9 | 16;
      };
      const created = liveEngine.createRoom({
        hostId: String(body.hostId || 'me'),
        hostUsername: String(body.hostUsername || 'aarav_ktm'),
        hostDisplayName: String(body.hostDisplayName || 'Aarav Shrestha'),
        followersCount: Number(body.followersCount ?? 0),
        accountStatus: body.accountStatus,
        title: String(body.title || ''),
        category: String(body.category || 'Gaming'),
        gameTag: body.gameTag,
        captureProvider: body.captureProvider || 'browser_display',
        giftGoalTarget: body.giftGoalTarget,
        maxParticipants: body.maxParticipants,
      });
      emitPlatform('live', { kind: 'room', roomId: created.room?.id });
      if (isPgEnabled() && created.room) {
        void pgStore.upsertLiveRoom({
          id: created.room.id, hostId: created.room.hostId,
          state: created.room.state, data: created.room,
        }).catch(() => {});
      }
      res.status(201).json({ ok: true, ...created });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Unable to create LIVE room.' });
    }
  });

  router.post('/live/rooms/:roomId/transition', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        nextState?: LiveSessionState;
        actorUsername?: string;
        verifiedPublisherConnected?: boolean;
        failureReason?: string;
      };
      const room = liveEngine.transitionRoomState({
        roomId: String(req.params.roomId || ''),
        nextState: body.nextState as LiveSessionState,
        actorUsername: String(body.actorUsername || ''),
        verifiedPublisherConnected: body.verifiedPublisherConnected,
        failureReason: body.failureReason,
      });
      emitPlatform('live', { kind: 'room', roomId: room?.id });
      if (isPgEnabled() && room) {
        void pgStore.upsertLiveRoom({
          id: room.id, hostId: room.hostId, state: room.state, data: room,
        }).catch(() => {});
      }
      res.json({ ok: true, room });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid state transition.' });
    }
  });

  router.post('/live/rooms/:roomId/rotate-key', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { actorUsername?: string };
      const ingestCredentials = liveEngine.rotateStreamKey({
        roomId: String(req.params.roomId || ''),
        actorUsername: String(body.actorUsername || ''),
      });
      res.json({ ok: true, ingestCredentials });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Key rotation failed.' });
    }
  });

  router.post('/live/mediamtx/probe', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { host?: string; apiPort?: number; useTls?: boolean };
    const result = await mediaMtxAdapter.probeControlApi({
      host: body.host,
      apiPort: body.apiPort,
      useTls: body.useTls,
      timeoutMs: 1400,
    });
    res.json(result);
  });

  // 4. Cross-Room PK Battle (Option B: Pairing Two Independent LIVE Rooms)
  router.get('/battles', (_req: Request, res: Response) => {
    res.json({ battles: liveEngine.listBattles(), modes: Object.values(BATTLE_MODE_STRATEGIES) });
  });

  router.post('/battles', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        challengerRoomId?: string;
        defenderRoomId?: string;
        actorUsername?: string;
        mode?: BattleModeId;
        durationSec?: number;
      };
      const battle = liveEngine.createCrossRoomChallenge({
        challengerRoomId: String(body.challengerRoomId || ''),
        defenderRoomId: String(body.defenderRoomId || ''),
        actorUsername: String(body.actorUsername || ''),
        mode: body.mode,
        durationSec: body.durationSec,
      });
      emitPlatform('live', { kind: 'battle' });
      if (isPgEnabled() && battle) {
        void pgStore.upsertBattle({ id: battle.id, data: battle }).catch(() => {});
      }
      res.status(201).json({ ok: true, battle });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'PK battle creation failed.' });
    }
  });

  router.post('/battles/:battleId/respond', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { actorUsername?: string; accept?: boolean };
      const battle = liveEngine.respondToChallenge({
        battleId: String(req.params.battleId || ''),
        actorUsername: String(body.actorUsername || ''),
        accept: Boolean(body.accept),
      });
      emitPlatform('live', { kind: 'battle' });
      if (isPgEnabled() && battle) {
        void pgStore.upsertBattle({ id: battle.id, data: battle }).catch(() => {});
      }
      res.json({ ok: true, battle });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'PK response rejected.' });
    }
  });

  router.post('/battles/:battleId/score', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        eventId?: string;
        roomId?: string;
        senderUsername?: string;
        coins?: number;
      };
      const outcome = liveEngine.processBattleGiftEvent({
        battleId: String(req.params.battleId || ''),
        eventId: String(body.eventId || ''),
        roomId: String(body.roomId || ''),
        senderUsername: String(body.senderUsername || ''),
        coins: Number(body.coins ?? 0),
      });
      emitPlatform('live', { kind: 'battle' });
      if (isPgEnabled() && outcome.battle) {
        void pgStore.upsertBattle({ id: outcome.battle.id, data: outcome.battle }).catch(() => {});
      }
      res.json({ ok: outcome.accepted, ...outcome });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Score event rejected.' });
    }
  });

  router.post('/battles/:battleId/complete', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { actorUsername?: string };
      const battle = liveEngine.completeBattle(
        String(req.params.battleId || ''),
        String(body.actorUsername || 'host')
      );
      emitPlatform('live', { kind: 'battle' });
      if (isPgEnabled() && battle) {
        void pgStore.upsertBattle({ id: battle.id, data: battle }).catch(() => {});
      }
      res.json({ ok: true, battle });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Complete battle failed.' });
    }
  });

  // 5. Verified Recordings & Clips Metadata Store
  router.get('/recordings', (req: Request, res: Response) => {
    const creator = typeof req.query.creator === 'string' ? req.query.creator : undefined;
    res.json({ recordings: recordingsRepo.list(creator) });
  });

  router.post('/recordings', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        id?: string;
        creatorUsername?: string;
        roomId?: string | null;
        title?: string;
        gameCategory?: string;
        captureSource?: 'browser_display' | 'browser_camera' | 'obs_local';
        mimeType?: string;
        durationSec?: number;
        sizeBytes?: number;
        localBlobKey?: string;
        highlights?: Array<{ id: string; atSec: number; label: string; createdAt: string }>;
      };
      const record = recordingsRepo.registerRecording({
        id: body.id,
        creatorUsername: String(body.creatorUsername || 'aarav_ktm'),
        roomId: body.roomId ?? null,
        title: String(body.title || ''),
        gameCategory: body.gameCategory,
        captureSource: body.captureSource || 'browser_display',
        mimeType: String(body.mimeType || 'video/webm'),
        durationSec: Number(body.durationSec ?? 0),
        sizeBytes: Number(body.sizeBytes ?? 0),
        localBlobKey: String(body.localBlobKey || ''),
        highlights: body.highlights,
      });
      res.status(201).json({ ok: true, recording: record });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Recording verification failed.' });
    }
  });

  router.post('/recordings/:id/highlights', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { atSec?: number; label?: string };
      const rec = recordingsRepo.addHighlight(
        String(req.params.id || ''),
        Number(body.atSec ?? 0),
        String(body.label || '')
      );
      res.json({ ok: true, recording: rec });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Highlight failed.' });
    }
  });

  router.patch('/recordings/:id/trim', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { clipStartSec?: number; clipEndSec?: number };
      const rec = recordingsRepo.updateTrim(
        String(req.params.id || ''),
        Number(body.clipStartSec ?? 0),
        Number(body.clipEndSec ?? 10)
      );
      res.json({ ok: true, recording: rec });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Trim update failed.' });
    }
  });

  router.delete('/recordings/:id', (req: Request, res: Response) => {
    const deleted = recordingsRepo.deleteRecording(String(req.params.id || ''));
    res.json({ ok: deleted });
  });

  return router;
}
