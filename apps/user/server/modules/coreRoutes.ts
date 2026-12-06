import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { emitPlatform } from './events.ts';
import { isPgEnabled, pgStore } from './pgStore.ts';

// ============================================================================
// AVYRA Core API â€” in-memory implementation of the domains the web frontend
// needs beyond live/gifts/AI: auth, users, posts/feed, comments, notifications,
// messaging, wallet purchases, search.
// State is process-local (design-phase backend); swap stores for Postgres later.
// ============================================================================

type Role = 'user' | 'creator' | 'admin';

interface UserRecord {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  role: Role;
  followersCount: number;
  followingCount: number;
  isVerified: boolean;
  createdAt: string;
  saltHex: string;
  hashHex: string;
  location?: string;
  facebookUrl?: string;
  youtubeUrl?: string;
  websiteUrl?: string;
  dashboardPrefs?: {
    widgetOrder?: string[];
    hiddenWidgets?: string[];
    layout?: 'compact' | 'expanded';
    updatedAt?: string;
  };
}

interface SessionRecord {
  token: string;
  userId: string;
  createdAtMs: number;
  id?: string;
  device?: string;
  lastActiveAtMs?: number;
}

interface PostRecord {
  id: string;
  authorId: string;
  caption: string;
  hashtags: string[];
  genreKey: string;
  videoUrl: string | null;
  coverUrl: string | null;
  filterPreset?: string;
  durationSec: number;
  visibility: 'public' | 'followers' | 'private';
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  viewsCount: number;
  likedBy: Set<string>;
  savedBy: Set<string>;
  createdAt: string;
}

interface CommentRecord {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: string;
}

interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  actorId: string | null;
  text: string;
  read: boolean;
  createdAt: string;
}

interface ConversationRecord {
  id: string;
  memberIds: string[];
  lastMessageAt: string;
  status?: 'pending' | 'accepted';
  requestedBy?: string;
}

interface MessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: string;
}

interface WalletAccount {
  userId: string;
  coinBalance: number;
  lifetimeSpent: number;
  lifetimeEarned: number;
}

interface CoinPackage {
  id: string;
  name?: string;
  coins: number;
  bonusCoins: number;
  priceNpr: number;
  badge?: string;
  isPopular?: boolean;
}

const now = () => new Date().toISOString();
const uid = (p: string) => `${p}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

function hashPassword(password: string, saltHex?: string) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { saltHex: salt, hashHex: hash };
}

function safeEqualHex(a: string, b: string) {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

// ------------------------------ Seed data ---------------------------------
const users = new Map<string, UserRecord>();
const sessions = new Map<string, SessionRecord>();
const posts = new Map<string, PostRecord>();
const comments = new Map<string, CommentRecord[]>();
const notifications = new Map<string, NotificationRecord[]>();
const conversations = new Map<string, ConversationRecord>();
const messages = new Map<string, MessageRecord[]>();
const wallets = new Map<string, WalletAccount>();
const follows = new Map<string, Set<string>>(); // followerId -> Set<followeeId>
const blocks = new Map<string, Set<string>>();
const purchases = new Map<string, { id: string; userId: string; packageId: string; coins: number; priceNpr: number; status: string; createdAt: string }>();

// ------------------------- JSON persistence -------------------------------
// Design-phase store: snapshots all in-memory state to disk so restarts keep
// users/posts/rooms-adjacent data. Swap for Postgres/SQLite in production.
const DATA_FILE = path.resolve(
  process.env.CORE_DATA_FILE || path.join(process.cwd(), 'server', 'data', 'core-state.json')
);
let saveTimer: NodeJS.Timeout | null = null;

function persistState() {
  const data = {
    users: Array.from(users.entries()),
    sessions: Array.from(sessions.entries()),
    posts: Array.from(posts.entries()).map(([id, p]) => [
      id,
      { ...p, likedBy: Array.from(p.likedBy), savedBy: Array.from(p.savedBy) },
    ]),
    comments: Object.fromEntries(comments.entries()),
    notifications: Object.fromEntries(notifications.entries()),
    conversations: Array.from(conversations.entries()),
    messages: Object.fromEntries(messages.entries()),
    wallets: Array.from(wallets.entries()),
    follows: Array.from(follows.entries()).map(([k, v]) => [k, Array.from(v)]),
    blocks: Array.from(blocks.entries()).map(([k, v]) => [k, Array.from(v)]),
    purchases: Array.from(purchases.entries()),
  };
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error('[coreRoutes] persist failed:', (err as Error).message);
  }
}

function schedulePersist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(persistState, 400);
}

function loadPersistedState(): boolean {
  try {
    if (!fs.existsSync(DATA_FILE)) return false;
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return false;

    users.clear(); sessions.clear(); posts.clear();
    comments.clear(); notifications.clear(); conversations.clear();
    messages.clear(); wallets.clear(); follows.clear(); blocks.clear(); purchases.clear();

    for (const [id, u] of (raw.users as Array<[string, UserRecord]>) ?? []) users.set(id, u);
    for (const [t, s] of (raw.sessions as Array<[string, SessionRecord]>) ?? []) sessions.set(t, s);
    for (const [id, p] of (raw.posts as Array<[string, PostRecord & { likedBy: string[]; savedBy: string[] }]>) ?? []) {
      posts.set(id, { ...p, likedBy: new Set(p.likedBy ?? []), savedBy: new Set(p.savedBy ?? []) });
    }
    for (const [k, v] of Object.entries((raw.comments as Record<string, CommentRecord[]>) ?? {})) comments.set(k, v);
    for (const [k, v] of Object.entries((raw.notifications as Record<string, NotificationRecord[]>) ?? {})) notifications.set(k, v);
    for (const [id, c] of (raw.conversations as Array<[string, ConversationRecord]>) ?? []) conversations.set(id, c);
    for (const [k, v] of Object.entries((raw.messages as Record<string, MessageRecord[]>) ?? {})) messages.set(k, v);
    for (const [id, w] of (raw.wallets as Array<[string, WalletAccount]>) ?? []) wallets.set(id, w);
    for (const [k, v] of (raw.follows as Array<[string, string[]]>) ?? []) follows.set(k, new Set(v));
    for (const [k, v] of (raw.blocks as Array<[string, string[]]>) ?? []) blocks.set(k, new Set(v));
    for (const [id, p] of (raw.purchases as Array<[string, { id: string; userId: string; packageId: string; coins: number; priceNpr: number; status: string; createdAt: string }]>) ?? []) purchases.set(id, p);

    // Drop expired-ish sessions older than 30 days to bound file growth.
    const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
    for (const [t, s] of sessions) if (s.createdAtMs < cutoff) sessions.delete(t);
    return users.size > 0;
  } catch {
    return false;
  }
}

process.on('exit', persistState);
process.on('SIGINT', () => { persistState(); process.exit(0); });
process.on('SIGTERM', () => { persistState(); process.exit(0); });

const COIN_PACKAGES: CoinPackage[] = [
  { id: 'pkg_50', name: 'Chiya Micro', coins: 50, bonusCoins: 0, priceNpr: 50 },
  { id: 'pkg_100', name: 'Momo Starter', coins: 100, bonusCoins: 10, priceNpr: 100, badge: '+10% Bonus' },
  { id: 'pkg_250', name: 'Thamel Pack', coins: 250, bonusCoins: 35, priceNpr: 250, badge: 'Most Popular', isPopular: true },
  { id: 'pkg_500', name: 'Pokhara Pack', coins: 500, bonusCoins: 80, priceNpr: 500, badge: '+16% Bonus' },
  { id: 'pkg_1000', name: 'Annapurna Pack', coins: 1000, bonusCoins: 180, priceNpr: 1000, badge: 'Best Value' },
  { id: 'pkg_1500', name: 'Patan Royal', coins: 1500, bonusCoins: 270, priceNpr: 1500, badge: '+18% Bonus' },
  { id: 'pkg_2000', name: 'Everest Max VIP', coins: 2000, bonusCoins: 400, priceNpr: 2000, badge: 'Nepal Max VIP' },
];

function ensureUserWallet(userId: string) {
  if (!wallets.has(userId)) {
    wallets.set(userId, { userId, coinBalance: 2500, lifetimeSpent: 0, lifetimeEarned: 0 });
  }
  return wallets.get(userId)!;
}

function ensureCollections(userId: string) {
  if (!notifications.has(userId)) notifications.set(userId, []);
  if (!follows.has(userId)) follows.set(userId, new Set());
  if (!blocks.has(userId)) blocks.set(userId, new Set());
}

function seed() {
  const seedUsers: Array<Partial<UserRecord> & { username: string; password?: string }> = [
    { username: 'aarav_ktm', displayName: 'Aarav Shrestha', role: 'creator', isVerified: true, followersCount: 245000 },
    { username: 'sarangi_sessions', displayName: 'Prakash Gandharba', role: 'creator', isVerified: true, followersCount: 88000 },
    { username: 'pubg_nepal_pro', displayName: 'Kiran Magar', role: 'creator', isVerified: false, followersCount: 54000 },
    { username: 'nep_tech_lab', displayName: 'Sujan Adhikari', role: 'creator', isVerified: true, followersCount: 12000 },
    { username: 'sita_pokhara', displayName: 'Sita Gurung', role: 'user', isVerified: false, followersCount: 320 },
    { username: 'demo', displayName: 'Demo User', role: 'user', isVerified: false, followersCount: 10, password: 'demo1234' },
  ];
  for (const su of seedUsers) {
    const id = `usr_${su.username}`;
    const { saltHex, hashHex } = hashPassword(su.password ?? 'password123');
    users.set(id, {
      id,
      username: su.username,
      email: `${su.username}@AVYRA.local`,
      displayName: su.displayName ?? su.username,
      avatarUrl: null,
      bio: '',
      role: su.role ?? 'user',
      followersCount: su.followersCount ?? 0,
      followingCount: 0,
      isVerified: su.isVerified ?? false,
      createdAt: now(),
      saltHex,
      hashHex,
    });
    ensureUserWallet(id);
    ensureCollections(id);
  }
  const genres = ['music', 'gaming', 'food', 'travel', 'comedy', 'lifestyle', 'sports', 'technology', 'fashion'];
  const authors = Array.from(users.keys()).slice(0, 4);
  for (let i = 0; i < 14; i++) {
    const authorId = authors[i % authors.length];
    const author = users.get(authorId)!;
    const pid = `post_seed_${i + 1}`;
    const likedBy = new Set<string>();
    if (i % 3 === 0) likedBy.add('usr_demo');
    posts.set(pid, {
      id: pid,
      authorId,
      caption: `Namaste Nepal! ðŸ‡³ðŸ‡µ Post ${i + 1} from ${author.displayName} â€” short video with Dhaka vibes and Himalaya energy.`,
      hashtags: ['#Nepal', '#AVYRA', `#${genres[i % genres.length]}`, '#Shorts'],
      genreKey: genres[i % genres.length],
      videoUrl: '/assets/media/demo_video.mp4',
      coverUrl: null,
      durationSec: 15 + (i % 5) * 5,
      visibility: 'public',
      likesCount: 120 + i * 137,
      commentsCount: 8 + i * 3,
      sharesCount: 4 + i,
      viewsCount: 2000 + i * 3110,
      likedBy,
      savedBy: new Set<string>(),
      createdAt: new Date(Date.now() - i * 3600_000).toISOString(),
    });
    comments.set(pid, [
      { id: `c_${pid}_1`, postId: pid, authorId: 'usr_sita_pokhara', text: 'Dai khoi video ho! ðŸ”¥', createdAt: now() },
      { id: `c_${pid}_2`, postId: pid, authorId: 'usr_demo', text: 'Great content, keep going!', createdAt: now() },
    ]);
  }
}
// Demo seed data is opt-in only (SEED_DEMO=true) â€” production deploys start empty.
if (!loadPersistedState() && process.env.SEED_DEMO === 'true') seed();

// --------------------------- Auth middleware -------------------------------
function publicUser(u: UserRecord) {
  const { saltHex: _s, hashHex: _h, ...rest } = u;
  return rest;
}

function authUser(req: Request): UserRecord | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const sess = sessions.get(header.slice(7).trim());
  if (!sess) return null;
  // Enforce session TTL (30 days) at auth time, not just during cleanup sweeps.
  if (Date.now() - sess.createdAtMs > 30 * 24 * 60 * 60 * 1000) {
    sessions.delete(sess.token);
    return null;
  }
  if (!sess.lastActiveAtMs || Date.now() - sess.lastActiveAtMs > 60_000) {
    sess.lastActiveAtMs = Date.now();
  }
  return users.get(sess.userId) ?? null;
}

async function authUserAsync(req: Request): Promise<UserRecord | null> {
  const sync = authUser(req);
  if (sync || !isPgEnabled()) return sync;
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  try {
    const userId = await pgStore.getSessionUser(token);
    if (!userId) return null;
    const row = await pgStore.getUserById(userId);
    if (!row) return null;
    const user = row.data as UserRecord;
    users.set(user.id, user);
    sessions.set(token, { token, userId: user.id, createdAtMs: Date.now(), id: uid('sess'), device: String(req.headers['user-agent'] ?? '').slice(0, 120) || undefined, lastActiveAtMs: Date.now() });
    return user;
  } catch {
    return null;
  }
}

async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = await authUserAsync(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  (req as Request & { authUser?: UserRecord }).authUser = user;
  next();
}

function pushNotification(userId: string, type: string, actorId: string | null, text: string) {
  const list = notifications.get(userId) ?? [];
  list.unshift({ id: uid('ntf'), userId, type, actorId, text, read: false, createdAt: now() });
  notifications.set(userId, list.slice(0, 100));
  const created = list[0];
  if (isPgEnabled() && created) {
    void pgStore.pushNotification({
      id: created.id, userId, read: false,
      data: { type: created.type, actorId: created.actorId, text: created.text, createdAt: created.createdAt },
    }).catch(() => {});
  }
  emitPlatform('notification', { userId });
}

function postView(u: PostRecord, viewerId?: string) {
  const author = users.get(u.authorId);
  return {
    id: u.id,
    author: author ? { id: author.id, username: author.username, displayName: author.displayName, avatarUrl: author.avatarUrl, isVerified: author.isVerified } : null,
    caption: u.caption,
    hashtags: u.hashtags,
    genreKey: u.genreKey,
    videoUrl: u.videoUrl,
    coverUrl: u.coverUrl,
    filterPreset: u.filterPreset,
    durationSec: u.durationSec,
    visibility: u.visibility,
    likesCount: u.likesCount,
    commentsCount: u.commentsCount,
    sharesCount: u.sharesCount,
    viewsCount: u.viewsCount,
    liked: viewerId ? u.likedBy.has(viewerId) : false,
    saved: viewerId ? u.savedBy.has(viewerId) : false,
    createdAt: u.createdAt,
  };
}

// Dual-write a post to Postgres (Sets serialized to arrays for JSONB).
function persistPost(post: PostRecord) {
  if (!isPgEnabled()) return;
  void pgStore.upsertPost({
    id: post.id,
    authorId: post.authorId,
    data: { ...post, likedBy: [...post.likedBy], savedBy: [...post.savedBy] },
  }).catch(() => {});
}

export function createCoreRouter(): Router {
  const r = Router();

  // Persist after any mutating request completes.
  r.use((req: Request, res: Response, next: NextFunction) => {
    res.on('finish', () => {
      if (req.method !== 'GET' && req.method !== 'HEAD' && res.statusCode < 500) {
        schedulePersist();
      }
    });
    next();
  });

  // ============================== AUTH ======================================
  r.post('/auth/register', async (req: Request, res: Response) => {
    const { email, password, displayName, username } = (req.body ?? {}) as Record<string, string>;
    if (!email || !password || password.length < 6) {
      res.status(400).json({ error: 'Email and password (min 6 chars) required.' });
      return;
    }
    const uname = (username || email.split('@')[0]).toLowerCase().replace(/[^a-z0-9_.]/g, '');
    if (Array.from(users.values()).some((u) => u.username === uname || u.email === email)) {
      res.status(409).json({ error: 'Username or email already registered.' });
      return;
    }
    const id = uid('usr');
    const { saltHex, hashHex } = hashPassword(password);
    const user: UserRecord = {
      id, username: uname, email, displayName: displayName || uname,
      avatarUrl: null, bio: '', role: 'user', followersCount: 0, followingCount: 0,
      isVerified: false, createdAt: now(), saltHex, hashHex,
    };
    users.set(id, user);
    ensureUserWallet(id);
    ensureCollections(id);
    const token = uid('tok');
    sessions.set(token, { token, userId: id, createdAtMs: Date.now(), id: uid('sess'), device: String(req.headers['user-agent'] ?? '').slice(0, 120) || undefined, lastActiveAtMs: Date.now() });
    if (isPgEnabled()) {
      try {
        await pgStore.upsertUser({ id, email, username: uname, displayName: user.displayName, data: user });
        await pgStore.createSession(token, id);
      } catch { /* pg optional */ }
    }
    res.status(201).json({ token, user: publicUser(user) });
  });

  r.post('/auth/login', async (req: Request, res: Response) => {
    const { email, password } = (req.body ?? {}) as Record<string, string>;
    const user = Array.from(users.values()).find(
      (u) => u.email === email || u.username === (email || '').toLowerCase()
    );
    if (!user || !safeEqualHex(hashPassword(password ?? '', user.saltHex).hashHex, user.hashHex)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    const token = uid('tok');
    sessions.set(token, { token, userId: user.id, createdAtMs: Date.now(), id: uid('sess'), device: String(req.headers['user-agent'] ?? '').slice(0, 120) || undefined, lastActiveAtMs: Date.now() });
    if (isPgEnabled()) {
      try {
        await pgStore.upsertUser({ id: user.id, email: user.email, username: user.username, displayName: user.displayName, data: user });
        await pgStore.createSession(token, user.id);
      } catch { /* pg optional */ }
    }
    res.json({ token, user: publicUser(user) });
  });

  r.post('/auth/logout', async (req: Request, res: Response) => {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) {
      const token = header.slice(7).trim();
      sessions.delete(token);
      if (isPgEnabled()) void pgStore.deleteSession(token).catch(() => {});
    }
    res.json({ ok: true });
  });

  // ---- Multi-device session management ------------------------------------
  const currentToken = (req: Request) => {
    const h = req.headers.authorization;
    return h?.startsWith('Bearer ') ? h.slice(7).trim() : null;
  };
  const sessionView = (s: SessionRecord, current: string | null) => ({
    id: s.id ?? s.token.slice(0, 12),
    device: s.device ?? 'Unknown device',
    createdAt: new Date(s.createdAtMs).toISOString(),
    lastActiveAt: new Date(s.lastActiveAtMs ?? s.createdAtMs).toISOString(),
    current: s.token === current,
  });

  r.get('/auth/sessions', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const cur = currentToken(req);
    const list = Array.from(sessions.values())
      .filter((s) => s.userId === me.id)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map((s) => sessionView(s, cur));
    res.json({ sessions: list });
  });

  r.delete('/auth/sessions/:id', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const cur = currentToken(req);
    const target = Array.from(sessions.values()).find(
      (s) => s.userId === me.id && (s.id ?? s.token.slice(0, 12)) === req.params.id
    );
    if (!target) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    if (target.token === cur) {
      res.status(400).json({ error: 'Use logout to end the current session.' });
      return;
    }
    sessions.delete(target.token);
    if (isPgEnabled()) void pgStore.deleteSession(target.token).catch(() => {});
    res.json({ ok: true });
  });

  r.post('/auth/logout-all', requireAuth, async (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const cur = currentToken(req);
    const revoked: string[] = [];
    for (const s of Array.from(sessions.values())) {
      if (s.userId === me.id && s.token !== cur) {
        sessions.delete(s.token);
        revoked.push(s.token);
      }
    }
    if (isPgEnabled()) {
      for (const t of revoked) void pgStore.deleteSession(t).catch(() => {});
    }
    res.json({ ok: true, revokedCount: revoked.length });
  });

  r.get('/auth/me', requireAuth, (req: Request, res: Response) => {
    const user = (req as Request & { authUser: UserRecord }).authUser;
    const wallet = ensureUserWallet(user.id);
    res.json({ user: publicUser(user), wallet });
  });

  r.patch('/users/me', requireAuth, (req: Request, res: Response) => {
    const user = (req as Request & { authUser: UserRecord }).authUser;
    const { displayName, bio, avatarUrl, username, location, facebookUrl, youtubeUrl, websiteUrl } =
      (req.body ?? {}) as Record<string, string>;
    if (displayName) user.displayName = displayName.slice(0, 80);
    if (bio !== undefined) user.bio = String(bio).slice(0, 300);
    if (avatarUrl !== undefined) user.avatarUrl = avatarUrl || null;
    if (username) {
      const clean = String(username).trim().toLowerCase().replace(/^@/, '');
      if (/^[a-z0-9_]{3,24}$/.test(clean) && clean !== user.username) {
        const taken = Array.from(users.values()).some((u) => u.username === clean && u.id !== user.id);
        if (!taken) user.username = clean;
      }
    }
    if (location !== undefined) user.location = String(location).slice(0, 120);
    if (facebookUrl !== undefined) user.facebookUrl = String(facebookUrl).slice(0, 300);
    if (youtubeUrl !== undefined) user.youtubeUrl = String(youtubeUrl).slice(0, 300);
    if (websiteUrl !== undefined) user.websiteUrl = String(websiteUrl).slice(0, 300);
    if (isPgEnabled()) {
      void pgStore.upsertUser({
        id: user.id, email: user.email, username: user.username,
        displayName: user.displayName, data: user,
      }).catch(() => {});
    }
    res.json({ user: publicUser(user) });
  });

  // ============================== DASHBOARD =================================
  // Personalized dashboard summary â€” ownership always derived from the
  // authenticated session, never from client-supplied IDs.
  r.get('/users/me/dashboard', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const myPosts = Array.from(posts.values()).filter((p) => p.authorId === me.id);
    const myNotifications = notifications.get(me.id) ?? [];
    const wallet = wallets.get(me.id);
    const followingIds = follows.get(me.id) ?? new Set<string>();
    res.json({
      user: publicUser(me),
      dashboardPrefs: me.dashboardPrefs ?? null,
      summary: {
        postsCount: myPosts.length,
        totalLikes: myPosts.reduce((sum, p) => sum + (p.likesCount ?? 0), 0),
        totalComments: myPosts.reduce((sum, p) => sum + (p.comments?.length ?? 0), 0),
        followersCount: me.followersCount,
        followingCount: me.followingCount,
        unreadNotifications: myNotifications.filter((n) => !n.read).length,
        wallet: wallet
          ? { coinBalance: wallet.coinBalance, lifetimeEarned: wallet.lifetimeEarned, lifetimeSpent: wallet.lifetimeSpent }
          : null,
      },
      recentPosts: myPosts
        .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
        .slice(0, 10)
        .map((p) => ({
          id: p.id, caption: p.caption, videoUrl: p.videoUrl ?? null,
          likesCount: p.likesCount ?? 0, createdAt: p.createdAt,
        })),
      recentNotifications: myNotifications
        .slice()
        .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
        .slice(0, 10),
    });
  });

  r.patch('/users/me/dashboard', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const body = (req.body ?? {}) as {
      widgetOrder?: string[];
      hiddenWidgets?: string[];
      layout?: 'compact' | 'expanded';
    };
    const sanitizeList = (v: unknown, max = 50) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : undefined;
    me.dashboardPrefs = {
      widgetOrder: sanitizeList(body.widgetOrder) ?? me.dashboardPrefs?.widgetOrder,
      hiddenWidgets: sanitizeList(body.hiddenWidgets) ?? me.dashboardPrefs?.hiddenWidgets,
      layout: body.layout === 'compact' || body.layout === 'expanded' ? body.layout : me.dashboardPrefs?.layout,
      updatedAt: now(),
    };
    if (isPgEnabled()) {
      void pgStore.upsertUser({
        id: me.id, email: me.email, username: me.username,
        displayName: me.displayName, data: me,
      }).catch(() => {});
    }
    res.json({ dashboardPrefs: me.dashboardPrefs });
  });

  // ============================== USERS =====================================
  r.get('/users/directory', (_req: Request, res: Response) => {
    res.json({ users: Array.from(users.values()).map(publicUser) });
  });

  r.get('/users/:username', (req: Request, res: Response) => {
    const user = Array.from(users.values()).find((u) => u.username === req.params.username);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const viewer = authUser(req);
    const isFollowing = viewer ? (follows.get(viewer.id)?.has(user.id) ?? false) : false;
    res.json({
      user: { ...publicUser(user), isFollowing, postsCount: Array.from(posts.values()).filter((p) => p.authorId === user.id).length },
    });
  });

  r.post('/users/:userId/follow', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const target = users.get(req.params.userId) ?? Array.from(users.values()).find((u) => u.username === req.params.userId);
    if (!target || target.id === me.id) {
      res.status(400).json({ error: 'Cannot follow this user.' });
      return;
    }
    const myFollows = follows.get(me.id) ?? new Set<string>();
    const isFollowing = !myFollows.has(target.id);
    if (isFollowing) {
      myFollows.add(target.id);
      target.followersCount += 1;
      me.followingCount += 1;
      pushNotification(target.id, 'follow', me.id, `${me.displayName} started following you`);
    } else {
      myFollows.delete(target.id);
      target.followersCount = Math.max(0, target.followersCount - 1);
      me.followingCount = Math.max(0, me.followingCount - 1);
    }
    follows.set(me.id, myFollows);
    if (isPgEnabled()) {
      const edge = isFollowing
        ? pgStore.followUser(me.id, target.id)
        : pgStore.unfollowUser(me.id, target.id);
      void edge.catch(() => {});
      void pgStore.upsertUser({ id: target.id, email: target.email, username: target.username, displayName: target.displayName, data: target }).catch(() => {});
      void pgStore.upsertUser({ id: me.id, email: me.email, username: me.username, displayName: me.displayName, data: me }).catch(() => {});
    }
    res.json({ following: isFollowing, followersCount: target.followersCount });
  });

  r.get('/users/me/following', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const ids = follows.get(me.id) ?? new Set<string>();
    res.json({ users: Array.from(ids).map((id) => publicUser(users.get(id)!)).filter(Boolean) });
  });

  r.get('/users/me/followers', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const ids = Array.from(follows.entries())
      .filter(([, targets]) => targets.has(me.id))
      .map(([followerId]) => followerId);
    res.json({ users: ids.map((id) => publicUser(users.get(id)!)).filter(Boolean) });
  });

  // ============================== STORIES ====================================
  interface StoryView { userId: string; at: string }
  interface StoryReply { id: string; userId: string; text: string; at: string }
  interface StoryRecord {
    id: string;
    authorId: string;
    mediaUrl: string | null;
    caption: string;
    createdAt: string;
    expiresAt: string;
    views?: StoryView[];
    replies?: StoryReply[];
  }
  const stories = new Map<string, StoryRecord>();
  const STORY_TTL_MS = 24 * 60 * 60 * 1000;

  r.get('/stories', (req: Request, res: Response) => {
    const nowMs = Date.now();
    const list = Array.from(stories.values())
      .filter((s) => Date.parse(s.expiresAt) > nowMs)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({
      stories: list.map((s) => ({
        ...s,
        views: (s.views ?? []).map((v) => {
          const u = users.get(v.userId);
          return { userId: v.userId, username: u?.username ?? '', displayName: u?.displayName ?? '', at: v.at };
        }),
        replies: (s.replies ?? []).map((rp) => {
          const u = users.get(rp.userId);
          return { ...rp, username: u?.username ?? '', displayName: u?.displayName ?? '' };
        }),
        author: (() => { const u = users.get(s.authorId); return u ? publicUser(u) : null; })(),
      })),
    });
  });

  r.post('/stories', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const { mediaUrl, caption } = (req.body ?? {}) as { mediaUrl?: string; caption?: string };
    if (!mediaUrl || typeof mediaUrl !== 'string' || mediaUrl.length > 2000) {
      res.status(400).json({ error: 'A valid mediaUrl is required.' });
      return;
    }
    const story: StoryRecord = {
      id: uid('story'),
      authorId: me.id,
      mediaUrl,
      caption: String(caption ?? '').slice(0, 500),
      createdAt: now(),
      expiresAt: new Date(Date.now() + STORY_TTL_MS).toISOString(),
      views: [],
      replies: [],
    };
    stories.set(story.id, story);
    if (isPgEnabled()) {
      void pgStore.createStory({
        id: story.id, authorId: story.authorId, mediaUrl: story.mediaUrl,
        caption: story.caption, expiresAt: story.expiresAt, data: story,
      }).catch(() => {});
    }
    res.status(201).json({ story: { ...story, author: publicUser(me) } });
  });

  r.delete('/stories/:id', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const story = stories.get(req.params.id);
    if (!story || story.authorId !== me.id) {
      res.status(404).json({ error: 'Story not found.' });
      return;
    }
    stories.delete(story.id);
    if (isPgEnabled()) void pgStore.deleteStory(story.id).catch(() => {});
    res.json({ ok: true });
  });

  const persistStory = (s: StoryRecord) => {
    if (isPgEnabled()) {
      void pgStore.upsertStory({
        id: s.id, authorId: s.authorId, mediaUrl: s.mediaUrl,
        caption: s.caption, expiresAt: s.expiresAt, data: s,
      }).catch(() => {});
    }
  };

  // Record a story view (authenticated viewers only; deduped per user).
  r.post('/stories/:id/view', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const story = stories.get(req.params.id);
    if (!story || Date.parse(story.expiresAt) <= Date.now()) {
      res.status(404).json({ error: 'Story not found.' });
      return;
    }
    story.views = story.views ?? [];
    if (!story.views.some((v) => v.userId === me.id)) {
      story.views.push({ userId: me.id, at: now() });
      persistStory(story);
    }
    res.json({ ok: true, viewsCount: story.views.length });
  });

  // Reply to a story â€” persisted and surfaced to the author via notification.
  r.post('/stories/:id/reply', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const story = stories.get(req.params.id);
    if (!story || Date.parse(story.expiresAt) <= Date.now()) {
      res.status(404).json({ error: 'Story not found.' });
      return;
    }
    const text = String((req.body as { text?: string })?.text ?? '').trim().slice(0, 300);
    if (!text) {
      res.status(400).json({ error: 'Reply text is required.' });
      return;
    }
    story.replies = story.replies ?? [];
    const reply: StoryReply = { id: uid('srep'), userId: me.id, text, at: now() };
    story.replies.push(reply);
    persistStory(story);
    if (story.authorId !== me.id) {
      pushNotification(story.authorId, 'story_reply', me.id, `${me.displayName} replied to your story: ${text.slice(0, 80)}`);
    }
    res.status(201).json({ ok: true, reply });
  });

  // Hydrate active stories from Postgres on startup (pg is the durable copy).
  if (isPgEnabled()) {
    void pgStore.listActiveStories()
      .then((rows) => {
        for (const s of rows as StoryRecord[]) {
          if (s?.id && !stories.has(s.id) && Date.parse(s.expiresAt) > Date.now()) {
            stories.set(s.id, s);
          }
        }
      })
      .catch(() => {});
  }

  // ============================== CHALLENGES ================================
  interface ChallengeEntry { userId: string; postId?: string; at: string }
  interface ChallengeRecord {
    id: string; hashtag: string; title: string; subtitle: string;
    sponsorLabel: string; prizePoolLabel: string; endsAt: string | null;
    provinceFocus: string; genreKey: string; rules: string[]; eligibility: string;
    entries: ChallengeEntry[];
  }
  const challenges = new Map<string, ChallengeRecord>();

  const seedChallenges = () => {
    if (challenges.size > 0) return;
    const seeds: ChallengeRecord[] = [
      {
        id: 'ch-himalayan-sunrise', hashtag: '#HimalayanSunriseChallenge',
        title: 'Himalayan Sunrise & Golden Hour',
        subtitle: 'Capture 15â€“30s morning views from anywhere across Nepalâ€™s 7 provinces.',
        sponsorLabel: 'AVYRA Travel Spotlight', prizePoolLabel: '50,000 Coins Pool',
        endsAt: new Date(Date.now() + 14 * 24 * 3600_000).toISOString(),
        provinceFocus: 'All 7 Provinces', genreKey: 'travel',
        rules: ['15â€“30 seconds', 'Shot during golden hour', 'Tag the challenge hashtag'],
        eligibility: 'All creators', entries: [],
      },
      {
        id: 'ch-teahouse-tales', hashtag: '#TeahouseTales',
        title: 'Teahouse Tales of the Himalayas',
        subtitle: 'Share the warmth of mountain teahouses â€” food, stories, and trails.',
        sponsorLabel: 'AVYRA Food & Culture', prizePoolLabel: '30,000 Coins Pool',
        endsAt: new Date(Date.now() + 21 * 24 * 3600_000).toISOString(),
        provinceFocus: 'Gandaki & Bagmati', genreKey: 'food',
        rules: ['Under 60 seconds', 'Feature a teahouse or trail meal', 'Tag the challenge hashtag'],
        eligibility: 'All creators', entries: [],
      },
    ];
    for (const c of seeds) {
      challenges.set(c.id, c);
    }
  };
  seedChallenges();

  const challengeView = (c: ChallengeRecord) => {
    const participants = new Set(c.entries.map((e) => e.userId)).size;
    const endsMs = c.endsAt ? Date.parse(c.endsAt) : NaN;
    const daysLeft = Number.isFinite(endsMs) ? Math.max(0, Math.ceil((endsMs - Date.now()) / 86400_000)) : 0;
    return {
      id: c.id, hashtag: c.hashtag, title: c.title, subtitle: c.subtitle,
      sponsorLabel: c.sponsorLabel, prizePoolLabel: c.prizePoolLabel,
      participantsCount: participants, entriesCount: c.entries.length,
      endsInLabel: `${daysLeft}d left`, provinceFocus: c.provinceFocus,
      genreKey: c.genreKey, rules: c.rules, eligibility: c.eligibility,
      leaderboard: (() => {
        const scored = c.entries
          .map((e) => {
            const post = e.postId ? posts.get(e.postId) : undefined;
            const author = post ? users.get(post.authorId) : undefined;
            const score = post
              ? (post.likesCount ?? 0) + (post.commentsCount ?? 0) * 2 + Math.floor((post.viewsCount ?? 0) / 10)
              : 0;
            return {
              rank: 0,
              username: author?.username ?? users.get(e.userId)?.username ?? 'user',
              displayName: author?.displayName ?? users.get(e.userId)?.displayName ?? 'User',
              scoreLabel: `${score.toLocaleString()} pts`,
              postId: e.postId,
              _score: score,
            };
          })
          .sort((a, b) => b._score - a._score)
          .slice(0, 10);
        scored.forEach((s, i) => { s.rank = i + 1; });
        return scored.map(({ _score, ...rest }) => rest);
      })(),
      isPreviewOnly: false,
    };
  };

  r.get('/challenges', (_req: Request, res: Response) => {
    res.json({ challenges: Array.from(challenges.values()).map(challengeView) });
  });

  r.post('/challenges/:id/join', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const c = challenges.get(req.params.id);
    if (!c) {
      res.status(404).json({ error: 'Challenge not found.' });
      return;
    }
    const postId = typeof (req.body as { postId?: string })?.postId === 'string'
      ? (req.body as { postId: string }).postId : undefined;
    const existing = c.entries.find((e) => e.userId === me.id && (!postId || e.postId === postId));
    if (!existing) {
      c.entries.push({ userId: me.id, postId, at: now() });
      if (isPgEnabled()) {
        void pgStore.upsertChallenge({ id: c.id, hashtag: c.hashtag, title: c.title, endsAt: c.endsAt, data: c }).catch(() => {});
      }
    }
    res.json({ ok: true, challenge: challengeView(c), joined: !existing });
  });

  if (isPgEnabled()) {
    void pgStore.listChallenges()
      .then((rows) => {
        const pgIds = new Set<string>();
        for (const row of rows as ChallengeRecord[]) {
          if (row?.id) {
            pgIds.add(row.id);
            challenges.set(row.id, row);
          }
        }
        // Persist seed campaigns only when pg doesn't already have them â€”
        // never clobber durable entries/leaderboard data.
        for (const c of challenges.values()) {
          if (!pgIds.has(c.id)) {
            void pgStore.upsertChallenge({ id: c.id, hashtag: c.hashtag, title: c.title, endsAt: c.endsAt, data: c }).catch(() => {});
          }
        }
      })
      .catch(() => {});
  }

  // ============================== POSTS/FEED ================================
  r.get('/posts', (req: Request, res: Response) => {
    const viewer = authUser(req);
    const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase() : undefined;
    let list = Array.from(posts.values()).filter((p) => p.visibility === 'public');
    if (genre && genre !== 'All') list = list.filter((p) => p.genreKey === genre);
    if (q) list = list.filter((p) => `${p.caption} ${p.hashtags.join(' ')}`.toLowerCase().includes(q));
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const limit = Math.min(50, Number(req.query.limit) || 20);
    res.json({ posts: list.slice(0, limit).map((p) => postView(p, viewer?.id)), total: list.length });
  });

  r.get('/feed/for-you', (req: Request, res: Response) => {
    const viewer = authUser(req);
    const list = Array.from(posts.values())
      .filter((p) => p.visibility === 'public')
      .sort((a, b) => b.likesCount + b.viewsCount - (a.likesCount + a.viewsCount));
    res.json({ posts: list.slice(0, 30).map((p) => postView(p, viewer?.id)) });
  });

  r.get('/feed/following', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const ids = follows.get(me.id) ?? new Set<string>();
    const list = Array.from(posts.values())
      .filter((p) => ids.has(p.authorId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ posts: list.map((p) => postView(p, me.id)) });
  });

  r.post('/posts', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const { caption, hashtags, genreKey, videoUrl, coverUrl, durationSec, visibility, filterPreset } =
      (req.body ?? {}) as Record<string, unknown>;
    const pid = uid('post');
    const post: PostRecord = {
      id: pid,
      authorId: me.id,
      caption: String(caption ?? '').slice(0, 2000),
      hashtags: Array.isArray(hashtags) ? hashtags.map(String).slice(0, 30) : [],
      genreKey: String(genreKey ?? 'lifestyle'),
      videoUrl: (videoUrl as string) ?? null,
      coverUrl: (coverUrl as string) ?? null,
      filterPreset: filterPreset as string | undefined,
      durationSec: Number(durationSec) || 0,
      visibility: (['public', 'followers', 'private'].includes(String(visibility)) ? visibility : 'public') as PostRecord['visibility'],
      likesCount: 0, commentsCount: 0, sharesCount: 0, viewsCount: 0,
      likedBy: new Set(), savedBy: new Set(), createdAt: now(),
    };
    posts.set(pid, post);
    persistPost(post);
    comments.set(pid, []);
    // Auto-enter active challenges whose hashtag appears in the post.
    const postTags = new Set([...(post.hashtags ?? []), ...String(post.caption ?? '').match(/#[\p{L}\p{N}_]+/gu) ?? []]
      .map((t) => t.replace(/^#/, '').toLowerCase()));
    for (const ch of challenges.values()) {
      const tag = ch.hashtag.replace(/^#/, '').toLowerCase();
      if (postTags.has(tag)) {
        const dup = ch.entries.some((e) => e.userId === me.id && e.postId === pid);
        if (!dup) {
          ch.entries.push({ userId: me.id, postId: pid, at: now() });
          if (isPgEnabled()) {
            void pgStore.upsertChallenge({ id: ch.id, hashtag: ch.hashtag, title: ch.title, endsAt: ch.endsAt, data: ch }).catch(() => {});
          }
        }
      }
    }
    res.status(201).json({ post: postView(post, me.id) });
  });

  r.get('/posts/:postId', (req: Request, res: Response) => {
    const post = posts.get(req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const viewer = authUser(req);
    if (viewer) post.viewsCount += 1;
    res.json({ post: postView(post, viewer?.id) });
  });

  r.delete('/posts/:postId', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const post = posts.get(req.params.postId);
    if (!post || (post.authorId !== me.id && me.role !== 'admin')) {
      res.status(403).json({ error: 'Not allowed.' });
      return;
    }
    posts.delete(post.id);
    if (isPgEnabled()) void pgStore.deletePost(post.id).catch(() => {});
    res.json({ ok: true });
  });

  r.post('/posts/:postId/like', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const post = posts.get(req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const liked = !post.likedBy.has(me.id);
    if (liked) {
      post.likedBy.add(me.id);
      post.likesCount += 1;
      pushNotification(post.authorId, 'like', me.id, `${me.displayName} liked your post`);
    } else {
      post.likedBy.delete(me.id);
      post.likesCount = Math.max(0, post.likesCount - 1);
    }
    persistPost(post);
    res.json({ liked, likesCount: post.likesCount });
  });

  r.post('/posts/:postId/save', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const post = posts.get(req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const saved = !post.savedBy.has(me.id);
    if (saved) post.savedBy.add(me.id);
    else post.savedBy.delete(me.id);
    persistPost(post);
    res.json({ saved });
  });

  r.post('/posts/:postId/share', requireAuth, (req: Request, res: Response) => {
    const post = posts.get(req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    post.sharesCount += 1;
    persistPost(post);
    res.json({ sharesCount: post.sharesCount });
  });

  // Comments
  r.get('/posts/:postId/comments', (req: Request, res: Response) => {
    const list = comments.get(req.params.postId) ?? [];
    const viewer = authUser(req);
    res.json({
      comments: list.map((c) => {
        const author = users.get(c.authorId);
        return {
          id: c.id, postId: c.postId, text: c.text, createdAt: c.createdAt,
          author: author ? { id: author.id, username: author.username, displayName: author.displayName, avatarUrl: author.avatarUrl, isVerified: author.isVerified } : null,
        };
      }),
    });
  });

  r.post('/posts/:postId/comments', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const post = posts.get(req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const { text } = (req.body ?? {}) as { text?: string };
    if (!text?.trim()) {
      res.status(400).json({ error: 'Comment text required.' });
      return;
    }
    const comment: CommentRecord = { id: uid('cmt'), postId: post.id, authorId: me.id, text: text.trim().slice(0, 500), createdAt: now() };
    comments.set(post.id, [...(comments.get(post.id) ?? []), comment]);
    post.commentsCount += 1;
    persistPost(post);
    if (isPgEnabled()) {
      void pgStore.upsertComment({
        id: comment.id, postId: post.id, authorId: me.id, data: comment,
      }).catch(() => {});
    }
    pushNotification(post.authorId, 'comment', me.id, `${me.displayName} commented: ${comment.text.slice(0, 60)}`);
    res.status(201).json({ comment });
  });

  // ========================= NOTIFICATIONS ================================
  r.get('/notifications', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const list = notifications.get(me.id) ?? [];
    res.json({
      notifications: list.map((n) => ({
        ...n,
        actor: n.actorId ? publicUser(users.get(n.actorId)!) : null,
      })),
      unreadCount: list.filter((n) => !n.read).length,
    });
  });

  r.post('/notifications/:id/read', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const list = notifications.get(me.id) ?? [];
    const idx = list.findIndex((n) => n.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'not_found' });
    list[idx] = { ...list[idx], read: true };
    notifications.set(me.id, list);
    if (isPgEnabled()) void pgStore.markNotificationRead(req.params.id).catch(() => {});
    res.json({ ok: true });
  });

  r.post('/notifications/read-all', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    notifications.set(me.id, (notifications.get(me.id) ?? []).map((n) => ({ ...n, read: true })));
    if (isPgEnabled()) void pgStore.markAllNotificationsRead(me.id).catch(() => {});
    res.json({ ok: true });
  });

  // ============================ MESSAGING =================================
  r.get('/messaging/conversations', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const list = Array.from(conversations.values())
      .filter((c) => c.memberIds.includes(me.id))
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
    res.json({
      conversations: list.map((c) => {
        const otherId = c.memberIds.find((id) => id !== me.id) ?? me.id;
        const other = users.get(otherId);
        const msgs = messages.get(c.id) ?? [];
        const last = msgs[msgs.length - 1];
        return {
          id: c.id,
          otherUser: other ? publicUser(other) : null,
          lastMessage: last?.text ?? null,
          lastMessageAt: c.lastMessageAt,
          unreadCount: 0,
          status: c.status ?? 'accepted',
          requestedBy: c.requestedBy ?? null,
        };
      }),
    });
  });

  r.post('/messaging/conversations', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const { userId } = (req.body ?? {}) as { userId?: string };
    const target = users.get(userId ?? '') ?? Array.from(users.values()).find((u) => u.username === userId);
    if (!target || target.id === me.id) {
      res.status(400).json({ error: 'Invalid conversation target.' });
      return;
    }
    const existing = Array.from(conversations.values()).find(
      (c) => c.memberIds.includes(me.id) && c.memberIds.includes(target.id)
    );
    if (existing) {
      res.json({ conversation: existing });
      return;
    }
    const targetFollowsMe = follows.get(target.id)?.has(me.id) ?? false;
    const conv: ConversationRecord = {
      id: uid('conv'),
      memberIds: [me.id, target.id],
      lastMessageAt: now(),
      status: targetFollowsMe ? 'accepted' : 'pending',
      requestedBy: targetFollowsMe ? undefined : me.id,
    };
    conversations.set(conv.id, conv);
    if (isPgEnabled()) {
      void pgStore.upsertConversation({ id: conv.id, memberIds: conv.memberIds, data: conv }).catch(() => {});
    }
    messages.set(conv.id, []);
    res.status(201).json({ conversation: conv });
  });

  r.post('/messaging/conversations/:id/accept', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const conv = conversations.get(req.params.id);
    if (!conv || !conv.memberIds.includes(me.id)) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    conv.status = 'accepted';
    if (isPgEnabled()) {
      void pgStore.upsertConversation({ id: conv.id, memberIds: conv.memberIds, data: conv }).catch(() => {});
    }
    res.json({ conversation: conv });
  });

  r.post('/messaging/conversations/:id/decline', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const conv = conversations.get(req.params.id);
    if (!conv || !conv.memberIds.includes(me.id)) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    conversations.delete(conv.id);
    messages.delete(conv.id);
    if (isPgEnabled()) {
      void pgStore.deleteConversation(conv.id).catch(() => {});
    }
    res.json({ ok: true });
  });

  r.get('/messaging/conversations/:id/messages', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const conv = conversations.get(req.params.id);
    if (!conv || !conv.memberIds.includes(me.id)) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const list = messages.get(conv.id) ?? [];
    res.json({
      messages: list.map((m) => {
        const sender = users.get(m.senderId);
        return { ...m, sender: sender ? publicUser(sender) : null };
      }),
    });
  });

  r.post('/messaging/conversations/:id/messages', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const conv = conversations.get(req.params.id);
    if (!conv || !conv.memberIds.includes(me.id)) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const { text } = (req.body ?? {}) as { text?: string };
    if (!text?.trim()) {
      res.status(400).json({ error: 'Message text required.' });
      return;
    }
    const msg: MessageRecord = { id: uid('msg'), conversationId: conv.id, senderId: me.id, text: text.trim().slice(0, 2000), createdAt: now() };
    messages.set(conv.id, [...(messages.get(conv.id) ?? []), msg]);
    conv.lastMessageAt = msg.createdAt;
    if (isPgEnabled()) {
      void pgStore.upsertMessage({ id: msg.id, conversationId: conv.id, senderId: me.id, data: msg }).catch(() => {});
      void pgStore.upsertConversation({ id: conv.id, memberIds: conv.memberIds, data: conv }).catch(() => {});
    }
    const otherId = conv.memberIds.find((id) => id !== me.id);
    if (otherId) pushNotification(otherId, 'message', me.id, `${me.displayName}: ${msg.text.slice(0, 60)}`);
    emitPlatform('dm', { conversationId: conv.id });
    res.status(201).json({ message: msg });
  });

  // ============================= WALLET ====================================
  r.get('/wallet/packages', (_req: Request, res: Response) => {
    res.json({ packages: COIN_PACKAGES });
  });

  r.get('/wallet/me', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    res.json({ wallet: ensureUserWallet(me.id) });
  });

  r.get('/wallet/transactions', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const txs = Array.from(purchases.values())
      .filter((p) => p.userId === me.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ transactions: txs });
  });

  r.post('/wallet/purchases', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const { packageId, provider } = (req.body ?? {}) as { packageId?: string; provider?: string };
    const pkg = COIN_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) {
      res.status(400).json({ error: 'Unknown coin package.' });
      return;
    }
    const wallet = ensureUserWallet(me.id);
    const purchase = {
      id: uid('pur'), userId: me.id, packageId: pkg.id,
      coins: pkg.coins + pkg.bonusCoins, priceNpr: pkg.priceNpr,
      status: provider === 'khalti' || provider === 'esewa' ? 'pending' : 'completed',
      createdAt: now(),
    };
    purchases.set(purchase.id, purchase);
    if (purchase.status === 'completed') {
      wallet.coinBalance += purchase.coins;
      wallet.lifetimeEarned += purchase.coins;
    }
    if (isPgEnabled()) {
      void pgStore.upsertPurchase({ id: purchase.id, userId: me.id, data: purchase }).catch(() => {});
      void pgStore.upsertWallet({ userId: me.id, data: wallet }).catch(() => {});
    }
    res.status(201).json({ purchase, wallet });
  });

  r.post('/wallet/purchases/:id/verify', requireAuth, (req: Request, res: Response) => {
    const me = (req as Request & { authUser: UserRecord }).authUser;
    const purchase = purchases.get(req.params.id);
    if (!purchase || purchase.userId !== me.id) {
      res.status(404).json({ error: 'Purchase not found.' });
      return;
    }
    if (purchase.status === 'pending') {
      purchase.status = 'completed';
      const wallet = ensureUserWallet(me.id);
      wallet.coinBalance += purchase.coins;
      wallet.lifetimeEarned += purchase.coins;
    }
    if (isPgEnabled()) {
      void pgStore.upsertPurchase({ id: purchase.id, userId: me.id, data: purchase }).catch(() => {});
      void pgStore.upsertWallet({ userId: me.id, data: ensureUserWallet(me.id) }).catch(() => {});
    }
    res.json({ purchase, wallet: ensureUserWallet(me.id) });
  });

  // ============================= SEARCH ====================================
  r.get('/search', (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').toLowerCase().trim();
    if (!q) {
      res.json({ users: [], posts: [], hashtags: [] });
      return;
    }
    const matchedUsers = Array.from(users.values())
      .filter((u) => `${u.username} ${u.displayName}`.toLowerCase().includes(q))
      .slice(0, 10)
      .map(publicUser);
    const matchedPosts = Array.from(posts.values())
      .filter((p) => `${p.caption} ${p.hashtags.join(' ')}`.toLowerCase().includes(q))
      .slice(0, 20)
      .map((p) => postView(p, authUser(req)?.id));
    const tagSet = new Set<string>();
    posts.forEach((p) => p.hashtags.forEach((h) => { if (h.toLowerCase().includes(q)) tagSet.add(h); }));
    res.json({ users: matchedUsers, posts: matchedPosts, hashtags: Array.from(tagSet).slice(0, 15) });
  });

  // ============================ HASHTAGS ===================================
  r.get('/hashtags/trending', (_req: Request, res: Response) => {
    const counts = new Map<string, number>();
    posts.forEach((p) => p.hashtags.forEach((h) => counts.set(h, (counts.get(h) ?? 0) + 1)));
    res.json({
      hashtags: Array.from(counts.entries())
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20),
    });
  });

  return r;
}

