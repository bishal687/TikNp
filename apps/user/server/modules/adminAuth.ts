import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

interface StoredPasscodeHash {
  saltHex: string;
  hashHex: string;
  configuredAt: string;
  source: 'env' | 'bootstrap';
}

interface AdminSessionRecord {
  token: string;
  actor: string;
  createdAtMs: number;
  expiresAtMs: number;
}

const TOKEN_TTL_MS = 4 * 60 * 60 * 1000;

export function hashPasscodeScrypt(passcode: string, saltHex?: string): { saltHex: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64);
  return { saltHex: salt, hashHex: derived.toString('hex') };
}

export function verifyPasscodeScrypt(passcode: string, stored: StoredPasscodeHash): boolean {
  const candidate = crypto.scryptSync(passcode, stored.saltHex, 64);
  const expected = Buffer.from(stored.hashHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export class AdminAuthService {
  private credential: StoredPasscodeHash | null = null;
  private sessions = new Map<string, AdminSessionRecord>();

  constructor(envPasscode?: string) {
    const initial = (envPasscode ?? process.env.AVYRA_ADMIN_PASSCODE ?? '').trim();
    if (initial.length >= 8) {
      const { saltHex, hashHex } = hashPasscodeScrypt(initial);
      this.credential = {
        saltHex,
        hashHex,
        configuredAt: new Date().toISOString(),
        source: 'env',
      };
    }
  }

  getStatus() {
    return {
      configured: this.credential !== null,
      source: this.credential?.source ?? null,
      configuredAt: this.credential?.configuredAt ?? null,
      activeSessionsCount: this.pruneAndCountSessions(),
    };
  }

  bootstrapPasscode(passcode: string, actor = 'admin_setup'): { token: string; expiresAt: string } {
    if (this.credential !== null) {
      throw new Error('ALREADY_CONFIGURED');
    }
    const clean = String(passcode || '').trim();
    if (clean.length < 8 || clean.length > 128) {
      throw new Error('Admin passcode must be 8 to 128 characters.');
    }
    const { saltHex, hashHex } = hashPasscodeScrypt(clean);
    this.credential = {
      saltHex,
      hashHex,
      configuredAt: new Date().toISOString(),
      source: 'bootstrap',
    };
    return this.issueSession(actor);
  }

  login(passcode: string, actor = 'admin_operator'): { token: string; expiresAt: string } {
    if (!this.credential) {
      throw new Error('NOT_CONFIGURED');
    }
    const clean = String(passcode || '').trim();
    if (!clean || !verifyPasscodeScrypt(clean, this.credential)) {
      throw new Error('INVALID_PASSCODE');
    }
    return this.issueSession(actor);
  }

  private issueSession(actor: string): { token: string; expiresAt: string } {
    this.pruneAndCountSessions();
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const expiresAtMs = now + TOKEN_TTL_MS;
    this.sessions.set(token, {
      token,
      actor,
      createdAtMs: now,
      expiresAtMs,
    });
    return {
      token,
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
  }

  verifyBearerToken(authHeader?: string): AdminSessionRecord | null {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expiresAtMs) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  revokeBearerToken(authHeader?: string): boolean {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
    const token = authHeader.slice(7).trim();
    return this.sessions.delete(token);
  }

  private pruneAndCountSessions(): number {
    const now = Date.now();
    for (const [k, s] of this.sessions.entries()) {
      if (now > s.expiresAtMs) {
        this.sessions.delete(k);
      }
    }
    return this.sessions.size;
  }

  requireAuth = (req: Request, res: Response, next: NextFunction): void => {
    const session = this.verifyBearerToken(req.headers.authorization);
    if (!session) {
      res.status(401).json({
        error: 'Admin authentication required.',
        configured: this.credential !== null,
      });
      return;
    }
    (req as Request & { adminActor?: string }).adminActor = session.actor;
    next();
  };
}

export const adminAuthService = new AdminAuthService();

import { registerStore } from './jsonStore.ts';
registerStore({
  name: 'admin-auth',
  dump: () => ({
    credential: (adminAuthService as any).credential,
    sessions: Array.from((adminAuthService as any).sessions.entries()),
  }),
  restore: (d: any) => {
    if ('credential' in (d ?? {})) (adminAuthService as any).credential = d.credential;
    if (d?.sessions) (adminAuthService as any).sessions = new Map(d.sessions);
    return true;
  },
});

