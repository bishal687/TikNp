import { Router } from 'express';
import type { Request, Response } from 'express';
import { adminAuthService } from './adminAuth.ts';
import { platformFlags } from './platformFlags.ts';
import { liveEngine } from './liveEngine.ts';
import { financialService } from './financialPolicy.ts';
import { mediaMtxAdapter } from './mediaMtxAdapter.ts';
import { recordingsRepo } from './recordingsRepo.ts';

export function createAdminRouter(): Router {
  const router = Router();

  router.get('/status', (req: Request, res: Response) => {
    const status = adminAuthService.getStatus();
    const session = adminAuthService.verifyBearerToken(req.headers.authorization);
    res.json({
      ...status,
      authenticated: Boolean(session),
      actor: session?.actor ?? null,
    });
  });

  router.post('/bootstrap', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { passcode?: string };
      const session = adminAuthService.bootstrapPasscode(body.passcode ?? '');
      res.status(201).json({ ok: true, ...session });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bootstrap failed.';
      if (msg === 'ALREADY_CONFIGURED') {
        res.status(409).json({ error: 'Admin passcode already configured. Sign in instead.' });
        return;
      }
      res.status(400).json({ error: msg });
    }
  });

  router.post('/login', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { passcode?: string };
      const session = adminAuthService.login(body.passcode ?? '');
      res.json({ ok: true, ...session });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      if (msg === 'NOT_CONFIGURED') {
        res.status(412).json({ error: 'Admin passcode is not configured yet. Complete first-run setup.' });
        return;
      }
      res.status(401).json({ error: 'Invalid admin passcode.' });
    }
  });

  router.post('/logout', (req: Request, res: Response) => {
    adminAuthService.revokeBearerToken(req.headers.authorization);
    res.json({ ok: true });
  });

  // Protected Admin Operations below
  router.use(adminAuthService.requireAuth);

  router.get('/overview', async (_req: Request, res: Response) => {
    const rooms = liveEngine.listRooms();
    const battles = liveEngine.listBattles();
    const ledger = financialService.getLedgerSummary();
    const manifest = financialService.getManifestSnapshot();
    const recordings = recordingsRepo.list();
    const flags = platformFlags.getAllFlags();
    const mediaProbe = await mediaMtxAdapter.probeControlApi({ timeoutMs: 800 });

    res.json({
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      mediaMtx: mediaProbe,
      counts: {
        liveRoomsActive: rooms.filter((r) => r.state === 'LIVE').length,
        totalRooms: rooms.length,
        activeBattles: battles.filter((b) => b.state === 'ACTIVE').length,
        enabledGifts: manifest.gifts.filter((g) => g.enabled).length,
        totalGifts: manifest.gifts.length,
        verifiedRecordings: recordings.filter((r) => r.verified).length,
      },
      financialPolicy: manifest.policy,
      ledger,
      flags,
      flagAudit: platformFlags.getAuditTrail(),
      domainEvents: liveEngine.getAuditEvents(30),
    });
  });

  router.patch('/flags/:key', (req: Request, res: Response) => {
    try {
      const flagKey = String(req.params.key || '');
      const body = (req.body ?? {}) as { enabled?: boolean };
      const actor = (req as Request & { adminActor?: string }).adminActor ?? 'admin';
      const updated = platformFlags.updateFlag(flagKey, Boolean(body.enabled), actor);
      res.json({ ok: true, flag: updated });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Flag update failed.' });
    }
  });

  router.patch('/gifts/:giftId', (req: Request, res: Response) => {
    try {
      const giftId = String(req.params.giftId || '');
      const body = (req.body ?? {}) as { enabled?: boolean };
      const updated = financialService.toggleGiftEnabled(giftId, Boolean(body.enabled));
      res.json({ ok: true, gift: updated });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Gift update failed.' });
    }
  });

  router.post('/mediamtx/probe', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { host?: string; apiPort?: number; useTls?: boolean };
    const probe = await mediaMtxAdapter.probeControlApi({
      host: body.host,
      apiPort: body.apiPort,
      useTls: body.useTls,
      timeoutMs: 1800,
    });
    res.json(probe);
  });

  router.post('/live/rooms/:roomId/force-end', (req: Request, res: Response) => {
    try {
      const actor = (req as Request & { adminActor?: string }).adminActor ?? 'admin';
      const room = liveEngine.transitionRoomState({
        roomId: String(req.params.roomId || ''),
        nextState: 'ENDED',
        actorUsername: actor,
        isAdmin: true,
        failureReason: 'Ended by admin moderation.',
      });
      res.json({ ok: true, room });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to end room.' });
    }
  });

  return router;
}
