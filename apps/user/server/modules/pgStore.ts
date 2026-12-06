import pg from 'pg';

// Postgres persistence for the Express backend. Enabled when DATABASE_URL is
// set; tables are prefixed app_ so they can coexist with the NestJS TypeORM
// schema in the same database.

const { Pool } = pg;

let pool: pg.Pool | null = null;
let schemaReady: Promise<void> | null = null;

export function isPgEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getPool(): pg.Pool {
  if (!pool) {
    try {
      pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 10,
        idleTimeoutMillis: 30_000,
      });
      pool.on('error', (err) => console.error('[pg] pool error:', err.message));
    } catch {
      console.warn('[AI Studio] PostgreSQL not connected — mock active');
      pool = {
        query: async () => ({ rows: [] }),
        connect: async () => ({ query: async () => ({ rows: [] }), release: () => {} }),
      } as unknown as pg.Pool;
    }
  }
  return pool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS app_users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  username TEXT,
  display_name TEXT,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_posts (
  id TEXT PRIMARY KEY,
  author_id TEXT,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  author_id TEXT,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  data JSONB NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_notifications_user_idx ON app_notifications(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS app_conversations (
  id TEXT PRIMARY KEY,
  member_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  sender_id TEXT,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_messages_conv_idx ON app_messages(conversation_id, created_at);
CREATE TABLE IF NOT EXISTS app_follows (
  follower_id TEXT NOT NULL,
  followee_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id)
);
CREATE TABLE IF NOT EXISTS app_blocks (
  blocker_id TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE TABLE IF NOT EXISTS app_wallets (
  user_id TEXT PRIMARY KEY,
  data JSONB NOT NULL
);
CREATE TABLE IF NOT EXISTS app_purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_live_rooms (
  id TEXT PRIMARY KEY,
  host_id TEXT,
  state TEXT,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_battles (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_stories (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  media_url TEXT,
  caption TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_stories_author_idx ON app_stories(author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS app_stories_expiry_idx ON app_stories(expires_at);
CREATE TABLE IF NOT EXISTS app_challenges (
  id TEXT PRIMARY KEY,
  hashtag TEXT NOT NULL,
  title TEXT NOT NULL,
  ends_at TIMESTAMPTZ,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS app_challenges_ends_idx ON app_challenges(ends_at);
`;

export async function ensureSchema(): Promise<void> {
  if (!isPgEnabled()) return;
  if (!schemaReady) {
    schemaReady = getPool()
      .query(SCHEMA)
      .then(() => undefined)
      .catch((err) => {
        schemaReady = null;
        throw err;
      });
  }
  return schemaReady;
}

// ---------- generic helpers ----------

export async function pgQuery<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const res = await getPool().query(text, params);
  return res.rows as T[];
}

export async function pgOne<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await pgQuery<T>(text, params);
  return rows[0] ?? null;
}

export async function pgExec(text: string, params: unknown[] = []): Promise<void> {
  await ensureSchema();
  await getPool().query(text, params);
}

// ---------- domain helpers (JSONB payload keeps shapes flexible) ----------

export const pgStore = {
  // users
  upsertUser: (u: { id: string; email?: string; username?: string; displayName?: string; data: unknown }) =>
    pgExec(
      `INSERT INTO app_users (id, email, username, display_name, data) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (id) DO UPDATE SET email=EXCLUDED.email, username=EXCLUDED.username,
         display_name=EXCLUDED.display_name, data=EXCLUDED.data`,
      [u.id, u.email ?? null, u.username ?? null, u.displayName ?? null, JSON.stringify(u.data)]
    ),
  getUserByEmail: (email: string) =>
    pgOne<{ id: string; data: unknown }>(`SELECT id, data FROM app_users WHERE email=$1`, [email]),
  getUserById: (id: string) =>
    pgOne<{ id: string; data: unknown }>(`SELECT id, data FROM app_users WHERE id=$1`, [id]),

  // sessions
  createSession: (token: string, userId: string) =>
    pgExec(`INSERT INTO app_sessions (token, user_id) VALUES ($1,$2) ON CONFLICT (token) DO NOTHING`, [token, userId]),
  getSessionUser: async (token: string) => {
    const row = await pgOne<{ user_id: string }>(`SELECT user_id FROM app_sessions WHERE token=$1`, [token]);
    return row?.user_id ?? null;
  },
  deleteSession: (token: string) => pgExec(`DELETE FROM app_sessions WHERE token=$1`, [token]),

  // posts
  upsertPost: (p: { id: string; authorId?: string; data: unknown }) =>
    pgExec(
      `INSERT INTO app_posts (id, author_id, data) VALUES ($1,$2,$3)
       ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data`,
      [p.id, p.authorId ?? null, JSON.stringify(p.data)]
    ),
  listPosts: (limit = 50) =>
    pgQuery<{ id: string; data: unknown }>(`SELECT id, data FROM app_posts ORDER BY created_at DESC LIMIT $1`, [limit]),
  deletePost: (id: string) => pgExec(`DELETE FROM app_posts WHERE id=$1`, [id]),
  createStory: (s: { id: string; authorId: string; mediaUrl?: string | null; caption?: string; expiresAt: string; data: unknown }) =>
    pgExec(
      `INSERT INTO app_stories (id, author_id, media_url, caption, expires_at, data)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [s.id, s.authorId, s.mediaUrl ?? null, s.caption ?? '', s.expiresAt, JSON.stringify(s.data)]
    ),
  upsertStory: (s: { id: string; authorId: string; mediaUrl?: string | null; caption?: string; expiresAt: string; data: unknown }) =>
    pgExec(
      `INSERT INTO app_stories (id, author_id, media_url, caption, expires_at, data)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET media_url=$3, caption=$4, expires_at=$5, data=$6`,
      [s.id, s.authorId, s.mediaUrl ?? null, s.caption ?? '', s.expiresAt, JSON.stringify(s.data)]
    ),
  listActiveStories: () =>
    pgQuery<{ data: unknown }>(`SELECT data FROM app_stories WHERE expires_at > now() ORDER BY created_at DESC`)
      .then((rows) => rows.map((r) => (typeof r.data === 'string' ? JSON.parse(r.data) : r.data))),
  deleteStory: (id: string) => pgExec(`DELETE FROM app_stories WHERE id=$1`, [id]),

  upsertChallenge: (c: { id: string; hashtag: string; title: string; endsAt: string | null; data: unknown }) =>
    pgExec(
      `INSERT INTO app_challenges (id, hashtag, title, ends_at, data, updated_at)
       VALUES ($1,$2,$3,$4,$5,now())
       ON CONFLICT (id) DO UPDATE SET hashtag=$2, title=$3, ends_at=$4, data=$5, updated_at=now()`,
      [c.id, c.hashtag, c.title, c.endsAt, JSON.stringify(c.data)]
    ),
  listChallenges: () =>
    pgQuery<{ data: unknown }>(`SELECT data FROM app_challenges ORDER BY ends_at DESC NULLS LAST`)
      .then((rows) => rows.map((r) => (typeof r.data === 'string' ? JSON.parse(r.data) : r.data))),

  upsertComment: (c: { id: string; postId: string; authorId?: string; data: unknown }) =>
    pgExec(
      `INSERT INTO app_comments (id, post_id, author_id, data) VALUES ($1,$2,$3,$4)
       ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data`,
      [c.id, c.postId, c.authorId ?? null, JSON.stringify(c.data)]
    ),

  // notifications
  pushNotification: (n: { id: string; userId: string; read: boolean; data: unknown }) =>
    pgExec(`INSERT INTO app_notifications (id, user_id, read, data) VALUES ($1,$2,$3,$4)`, [
      n.id, n.userId, n.read, JSON.stringify(n.data),
    ]),
  listNotifications: (userId: string) =>
    pgQuery<{ id: string; read: boolean; data: unknown }>(
      `SELECT id, read, data FROM app_notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100`,
      [userId]
    ),
  markNotificationRead: (id: string) => pgExec(`UPDATE app_notifications SET read=true WHERE id=$1`, [id]),
  markAllNotificationsRead: (userId: string) =>
    pgExec(`UPDATE app_notifications SET read=true WHERE user_id=$1`, [userId]),

  // conversations & messages
  deleteConversation: (id: string) =>
    pgExec(`DELETE FROM app_messages WHERE conversation_id=$1`, [id])
      .then(() => pgExec(`DELETE FROM app_conversations WHERE id=$1`, [id])),
  upsertConversation: (c: { id: string; memberIds: string[]; data: unknown }) =>
    pgExec(
      `INSERT INTO app_conversations (id, member_ids, data, updated_at) VALUES ($1,$2,$3,now())
       ON CONFLICT (id) DO UPDATE SET member_ids=EXCLUDED.member_ids, data=EXCLUDED.data, updated_at=now()`,
      [c.id, JSON.stringify(c.memberIds), JSON.stringify(c.data)]
    ),
  upsertMessage: (m: { id: string; conversationId: string; senderId?: string; data: unknown }) =>
    pgExec(
      `INSERT INTO app_messages (id, conversation_id, sender_id, data) VALUES ($1,$2,$3,$4)
       ON CONFLICT (id) DO NOTHING`,
      [m.id, m.conversationId, m.senderId ?? null, JSON.stringify(m.data)]
    ),

  // follows & blocks (edge tables)
  followUser: (followerId: string, followeeId: string) =>
    pgExec(`INSERT INTO app_follows (follower_id, followee_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [followerId, followeeId]),
  unfollowUser: (followerId: string, followeeId: string) =>
    pgExec(`DELETE FROM app_follows WHERE follower_id=$1 AND followee_id=$2`, [followerId, followeeId]),
  blockUser: (blockerId: string, blockedId: string) =>
    pgExec(`INSERT INTO app_blocks (blocker_id, blocked_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [blockerId, blockedId]),
  unblockUser: (blockerId: string, blockedId: string) =>
    pgExec(`DELETE FROM app_blocks WHERE blocker_id=$1 AND blocked_id=$2`, [blockerId, blockedId]),

  // wallets & purchases
  upsertWallet: (w: { userId: string; data: unknown }) =>
    pgExec(`INSERT INTO app_wallets (user_id, data) VALUES ($1,$2)
            ON CONFLICT (user_id) DO UPDATE SET data=EXCLUDED.data`, [w.userId, JSON.stringify(w.data)]),
  upsertPurchase: (p: { id: string; userId: string; data: unknown }) =>
    pgExec(`INSERT INTO app_purchases (id, user_id, data) VALUES ($1,$2,$3)
            ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data`, [p.id, p.userId, JSON.stringify(p.data)]),

  // live rooms & battles
  upsertLiveRoom: (r: { id: string; hostId?: string; state?: string; data: unknown }) =>
    pgExec(`INSERT INTO app_live_rooms (id, host_id, state, data, updated_at) VALUES ($1,$2,$3,$4,now())
            ON CONFLICT (id) DO UPDATE SET host_id=EXCLUDED.host_id, state=EXCLUDED.state,
            data=EXCLUDED.data, updated_at=now()`,
      [r.id, r.hostId ?? null, r.state ?? null, JSON.stringify(r.data)]),
  upsertBattle: (b: { id: string; data: unknown }) =>
    pgExec(`INSERT INTO app_battles (id, data, updated_at) VALUES ($1,$2,now())
            ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data, updated_at=now()`,
      [b.id, JSON.stringify(b.data)]),
  listLiveRooms: () =>
    pgQuery<{ data: unknown }>(`SELECT data FROM app_live_rooms`).then((rows) =>
      rows.map((r) => (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) as { id?: string })
    ),
  listBattles: () =>
    pgQuery<{ data: unknown }>(`SELECT data FROM app_battles`).then((rows) =>
      rows.map((r) => (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) as { id?: string })
    ),
};
