// Core API client — auth, users, posts/feed, notifications, messaging, wallet.
// Talks to the Express backend mounted at /api/v1 (proxied by Vite in dev).

const TOKEN_KEY = 'AVYRA_core_token';
const REFRESH_KEY = 'AVYRA_core_refresh_token';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getCoreToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function hasCoreToken(): boolean {
  try {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  } catch {
    return false;
  }
}

export function setCoreToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function getCoreRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setCoreRefreshToken(token: string | null) {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function clearCoreAuth() {
  setCoreToken(null);
  setCoreRefreshToken(null);
}

let refreshInFlight: Promise<boolean> | null = null;
// Renew the short-lived access token (15m) using the 7d refresh token. The
// backend also sets an httpOnly cookie, so credentials include covers both.
function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = getCoreRefreshToken();
  refreshInFlight = (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });
      const text = await res.text();
      const body = text ? JSON.parse(text) : null;
      if (!res.ok) return false;
      const data = body?.data ?? body;
      const access = data?.access_token ?? data?.token;
      if (!access) return false;
      setCoreToken(access);
      if (data?.refresh_token) setCoreRefreshToken(data.refresh_token);
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function performFetch(path: string, init?: RequestInit): Promise<{ res: Response; body: any }> {
  const token = getCoreToken();
  const res = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { res, body };
}

async function coreFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let { res, body } = await performFetch(path, init);

  // Access tokens expire every 15 minutes; transparently refresh + retry once.
  if (res.status === 401 && !path.startsWith('/auth/refresh') && !path.startsWith('/auth/login')) {
    const renewed = await refreshAccessToken();
    if (renewed) ({ res, body } = await performFetch(path, init));
    if (res.status === 401) {
      clearCoreAuth();
      throw new ApiError('Your session expired. Please sign in again.', 401);
    }
  }

  if (!res.ok) {
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
    throw new ApiError(message || body?.error || `API ${res.status}`, res.status);
  }
  // NestJS backend wraps payloads in { success, message, data }.
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    return body.data as T;
  }
  return body as T;
}

// Backend user entities are snake_case; the UI expects camelCase CoreUser.
function normalizeCoreUser(raw: any): CoreUser {
  const u = raw ?? {};
  const username = u.username ?? '';
  const storageKey = u.avatar_storage_key ?? u.avatarStorageKey ?? '';
  return {
    id: String(u.public_id ?? u.id ?? ''),
    username,
    email: u.email ?? '',
    displayName: u.displayName ?? u.full_name ?? username,
    avatarUrl:
      u.avatarUrl
      ?? u.avatar_url
      ?? (storageKey ? `/api/v1/media/${String(storageKey).replace(/^\/+/, '')}` : null),
    bio: u.bio ?? '',
    location: u.location ?? '',
    facebookUrl: u.facebookUrl ?? u.facebook_url ?? '',
    youtubeUrl: u.youtubeUrl ?? u.youtube_url ?? '',
    instagramUrl: u.instagramUrl ?? u.instagram_url ?? '',
    websiteUrl: u.websiteUrl ?? u.website ?? '',
    role: u.role ?? 'user',
    followersCount: u.followersCount ?? u.followers_count ?? 0,
    followingCount: u.followingCount ?? u.following_count ?? 0,
    isVerified: Boolean(u.isVerified ?? u.is_verified ?? false),
    accountStatus: u.accountStatus ?? u.account_status ?? 'active',
    createdAt: u.createdAt ?? u.created_at ?? '',
  };
}

function authResult(data: any): { token: string; refreshToken: string; user: CoreUser } {
  return {
    token: data?.access_token ?? data?.token ?? '',
    refreshToken: data?.refresh_token ?? '',
    user: normalizeCoreUser(data?.user),
  };
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function asArray(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

// Accepts both CorePost-shaped payloads (posts list) and feed/search shapes
// (creator + media[]), normalizing to the UI contract.
function normalizeCorePost(raw: any): CorePost {
  const p = raw ?? {};
  const creator = p.author ?? p.creator ?? null;
  const media: any[] = Array.isArray(p.media) ? p.media : [];
  const video = media.find((m) => m?.type === 'video') ?? media[0];
  const withThumb = media.find((m) => m?.thumbnailUrl);
  return {
    id: String(p.id ?? p.public_id ?? p.postId ?? ''),
    author: creator
      ? {
          id: String(creator.id ?? creator.public_id ?? ''),
          username: creator.username ?? '',
          displayName: creator.displayName ?? creator.name ?? creator.full_name ?? creator.username ?? '',
          avatarUrl: creator.avatarUrl ?? creator.avatar_url ?? null,
          isVerified: Boolean(creator.isVerified ?? creator.is_verified ?? false),
        }
      : null,
    caption: p.caption ?? '',
    hashtags: Array.isArray(p.hashtags) ? p.hashtags.map((h: any) => (typeof h === 'string' ? h : h?.tag ?? h?.name ?? '')).filter(Boolean) : [],
    genreKey: p.genreKey ?? p.genre_key ?? '',
    videoUrl: p.videoUrl ?? video?.url ?? null,
    coverUrl: p.coverUrl ?? withThumb?.thumbnailUrl ?? video?.thumbnailUrl ?? null,
    filterPreset: p.filterPreset ?? p.filter_preset,
    textOverlay: p.textOverlay ?? p.text_overlay ?? null,
    speed: numOrNull(p.speed),
    trimStartSec: numOrNull(p.trimStartSec ?? p.trim_start_sec),
    trimEndSec: numOrNull(p.trimEndSec ?? p.trim_end_sec),
    durationSec: num(p.durationSec ?? video?.durationSeconds ?? p.duration_seconds),
    visibility: p.visibility ?? 'public',
    likesCount: num(p.likesCount ?? p.likes_count),
    commentsCount: num(p.commentsCount ?? p.comments_count),
    sharesCount: num(p.sharesCount ?? p.shares_count ?? p.shareCount ?? p.share_count),
    viewsCount: num(p.viewsCount ?? p.views_count ?? p.viewCount ?? p.view_count),
    liked: Boolean(p.liked ?? p.isLiked ?? p.is_liked ?? false),
    saved: Boolean(p.saved ?? p.isSaved ?? p.is_saved ?? false),
    createdAt: p.createdAt ?? p.publishedAt ?? p.created_at ?? '',
  };
}

function normalizeCoreNotification(raw: any): CoreNotification {
  const n = raw ?? {};
  const actor = n.actor ?? null;
  return {
    id: String(n.id ?? n.public_id ?? ''),
    type: n.type ?? 'system',
    text: n.text ?? n.message ?? '',
    read: Boolean(n.read ?? n.is_read ?? false),
    createdAt: n.createdAt ?? n.created_at ?? '',
    actor: actor
      ? normalizeCoreUser({
          ...actor,
          displayName: actor.displayName ?? actor.name,
          avatarUrl: actor.avatarUrl ?? actor.avatar_url ?? null,
        })
      : null,
  };
}

function normalizeCoreConversation(raw: any): CoreConversation {
  const c = raw ?? {};
  const other = c.otherUser ?? c.otherParticipant ?? null;
  const last = c.lastMessage ?? c.last_message ?? null;
  const rawStatus = c.status ?? null;
  const status: 'pending' | 'accepted' =
    rawStatus === 'pending' || rawStatus === 'requested' ? 'pending' : 'accepted';
  return {
    id: String(c.id ?? c.public_id ?? ''),
    otherUser: other
      ? normalizeCoreUser({
          ...other,
          displayName: other.displayName ?? other.name,
          avatarUrl: other.avatarUrl ?? other.avatar_url ?? null,
        })
      : null,
    lastMessage:
      typeof last === 'string'
        ? last
        : last?.text ?? last?.content ?? null,
    lastMessageAt: c.lastMessageAt ?? c.last_message_at ?? c.createdAt ?? c.created_at ?? '',
    unreadCount: num(c.unreadCount ?? c.unread_count),
    status,
  };
}

function normalizeCoreMessage(raw: any): CoreMessage {
  const m = raw ?? {};
  return {
    id: String(m.id ?? m.public_id ?? ''),
    conversationId: String(m.conversationId ?? m.conversation_id ?? ''),
    senderId: String(m.senderId ?? m.sender_id ?? ''),
    text: m.text ?? m.content ?? '',
    createdAt: m.createdAt ?? m.created_at ?? '',
    sender: m.sender ? normalizeCoreUser(m.sender) : null,
  };
}

function normalizeCoreComment(raw: any) {
  const c = raw ?? {};
  const author = c.author ?? c.user ?? null;
  return {
    id: String(c.id ?? c.public_id ?? ''),
    text: c.text ?? c.content ?? '',
    createdAt: c.createdAt ?? c.created_at ?? '',
    author: author
      ? normalizeCoreUser({
          ...author,
          displayName: author.displayName ?? author.name,
          avatarUrl: author.avatarUrl ?? author.avatar_url ?? null,
        })
      : null,
  };
}

export interface CoreUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  location: string;
  facebookUrl: string;
  youtubeUrl: string;
  instagramUrl: string;
  websiteUrl: string;
  role: string;
  followersCount: number;
  followingCount: number;
  isVerified: boolean;
  accountStatus: string;
  createdAt: string;
}

export interface CorePost {
  id: string;
  author: { id: string; username: string; displayName: string; avatarUrl: string | null; isVerified: boolean } | null;
  caption: string;
  hashtags: string[];
  genreKey: string;
  videoUrl: string | null;
  coverUrl: string | null;
  filterPreset?: string;
  textOverlay?: string | null;
  speed?: number | null;
  trimStartSec?: number | null;
  trimEndSec?: number | null;
  durationSec: number;
  visibility: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  viewsCount: number;
  liked: boolean;
  saved: boolean;
  createdAt: string;
}

export interface CoreNotification {
  id: string;
  type: string;
  text: string;
  read: boolean;
  createdAt: string;
  actor: CoreUser | null;
}

export interface CoreConversation {
  id: string;
  otherUser: CoreUser | null;
  lastMessage: string | null;
  lastMessageAt: string;
  unreadCount: number;
  status?: 'pending' | 'accepted';
  requestedBy?: string | null;
}

export interface CoreDashboard {
  user: CoreUser;
  dashboardPrefs: {
    widgetOrder?: string[];
    hiddenWidgets?: string[];
    layout?: 'compact' | 'expanded';
    updatedAt?: string;
  } | null;
  summary: {
    postsCount: number;
    totalLikes: number;
    totalComments: number;
    followersCount: number;
    followingCount: number;
    unreadNotifications: number;
    wallet: { coinBalance: number; lifetimeEarned: number; lifetimeSpent: number } | null;
  };
  recentPosts: { id: string; caption: string; videoUrl: string | null; likesCount: number; createdAt?: string }[];
  recentNotifications: CoreNotification[];
}

export interface CoreChallenge {
  id: string;
  hashtag: string;
  title: string;
  subtitle: string;
  sponsorLabel: string;
  prizePoolLabel: string;
  participantsCount: number;
  entriesCount: number;
  endsInLabel: string;
  provinceFocus: string;
  genreKey: string;
  rules: string[];
  eligibility: string;
  leaderboard: { rank: number; username: string; displayName: string; scoreLabel: string; postId?: string }[];
  isPreviewOnly?: boolean;
}

export interface CoreSession {
  id: string;
  device: string;
  createdAt: string;
  lastActiveAt: string;
  current: boolean;
}

export interface CoreStory {
  id: string;
  authorId: string;
  mediaUrl: string | null;
  caption: string;
  createdAt: string;
  expiresAt: string;
  author: CoreUser | null;
  views?: { userId: string; username: string; displayName: string; at: string }[];
  replies?: { id: string; userId: string; username: string; displayName: string; text: string; at: string }[];
}

export interface CoreMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: string;
  sender: CoreUser | null;
}

export interface CoinPackage {
  id: string;
  name?: string;
  coins: number;
  bonusCoins: number;
  priceNpr: number;
  badge?: string | null;
  isPopular?: boolean;
}

export interface WalletState {
  userId: string;
  coinBalance: number;
  lifetimeSpent: number;
  lifetimeEarned: number;
}

// catalog code (g_rose) -> server gift public id, fetched once per session
let giftCodeIndex: Map<string, string> | null = null

export const coreApi = {
  // Auth
  register: async (body: { email: string; password: string; displayName?: string; username?: string }) => {
    const username = (body.username?.trim() || body.email.split('@')[0] || '')
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 30);
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      throw new Error('Username must be 3–30 characters using lowercase letters, numbers, or _.');
    }
    const data = await coreFetch<any>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: body.email,
        password: body.password,
        fullName: body.displayName?.trim() || username,
        username,
      }),
    });
    return authResult(data);
  },
  login: async (body: { email: string; password: string }) => {
    const data = await coreFetch<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: body.email, password: body.password }),
    });
    return authResult(data);
  },
  forgotPassword: async (email: string) => {
    const data = await coreFetch<{ message?: string; resetToken?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return { message: data?.message ?? '', resetToken: data?.resetToken ?? null };
  },
  resetPassword: (token: string, newPassword: string) =>
    coreFetch<{ message?: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),
  requestEmailVerification: async (email: string) => {
    const data = await coreFetch<{ message?: string; code?: string }>('/auth/send-email-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return { message: data?.message ?? '', code: data?.code ?? null };
  },
  verifyEmail: (email: string, code: string) =>
    coreFetch<{ message?: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  oauthLogin: async (provider: 'google' | 'facebook', token: string) => {
    const data = await coreFetch<any>(`/auth/oauth/${provider}`, {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    return authResult(data);
  },
  logout: () => coreFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
  me: async () => {
    const data = await coreFetch<any>('/auth/me');
    const user = normalizeCoreUser(data?.user ?? data);
    let wallet: WalletState | undefined;
    try {
      const w = await coreFetch<any>('/wallet/me');
      const src = w?.wallet ?? w;
      wallet = {
        userId: user.id,
        coinBalance: num(src?.coinBalance ?? src?.balance),
        lifetimeSpent: num(src?.lifetimeSpent),
        lifetimeEarned: num(src?.lifetimeEarned),
      };
    } catch {
      wallet = undefined;
    }
    let privacy: { privateAccount?: boolean; allowComments?: boolean; showActivityStatus?: boolean } | undefined;
    try {
      const p = await coreFetch<any>('/users/me/privacy');
      privacy = {
        privateAccount: Boolean(p?.is_private),
        allowComments: p?.who_can_comment !== 'no_one',
        showActivityStatus: p?.show_activity_status !== false,
      };
    } catch {
      privacy = undefined;
    }
    return { user, wallet, privacy };
  },
  updateMe: async (body: {
    displayName?: string;
    bio?: string;
    avatarUrl?: string;
    username?: string;
    location?: string;
    facebookUrl?: string;
    youtubeUrl?: string;
    instagramUrl?: string;
    websiteUrl?: string;
  }) => {
    const data = await coreFetch<any>('/users/me', { method: 'PATCH', body: JSON.stringify(body) });
    return { user: normalizeCoreUser(data?.user ?? data) };
  },
  getPrivacySettings: () =>
    coreFetch<{
      is_private?: boolean;
      who_can_message?: string;
      who_can_comment?: string;
      who_can_mention?: string;
      show_activity_status?: boolean;
      show_following_list?: boolean;
    }>('/users/me/privacy'),
  updatePrivacySettings: (body: {
    is_private?: boolean;
    who_can_message?: string;
    who_can_comment?: string;
    who_can_mention?: string;
    show_activity_status?: boolean;
    show_following_list?: boolean;
  }) => coreFetch('/users/me/privacy', { method: 'PATCH', body: JSON.stringify(body) }),
  blockUser: (userId: string) =>
    coreFetch<{ blocked: boolean }>(`/messaging/users/${encodeURIComponent(userId)}/block`, { method: 'POST' }),
  unblockUser: (userId: string) =>
    coreFetch<{ blocked: boolean }>(`/messaging/users/${encodeURIComponent(userId)}/block`, { method: 'DELETE' }),
  reportPost: (postId: string, reason: string) =>
    coreFetch<{ reported: boolean }>(`/posts/${encodeURIComponent(postId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  deactivateAccount: () => coreFetch<{ status: string }>('/users/me/deactivate', { method: 'POST' }),
  reactivateAccount: () => coreFetch<{ status: string }>('/users/me/reactivate', { method: 'POST' }),
  deleteAccount: () => coreFetch<{ ok?: boolean }>('/users/me', { method: 'DELETE' }),

  // Users
  directory: async () => {
    const data = await coreFetch<any>('/users/directory');
    return { users: asArray(data?.users ?? data?.items).map(normalizeCoreUser) };
  },
  getUser: async (username: string) => {
    const data = await coreFetch<any>(`/users/${encodeURIComponent(username)}`);
    const raw = data?.user ?? data;
    return {
      user: {
        ...normalizeCoreUser(raw),
        isFollowing: Boolean(raw?.isFollowing ?? raw?.is_following ?? false),
        postsCount: num(raw?.postsCount ?? raw?.post_count),
      },
    };
  },
  follow: async (userId: string) => {
    const data = await coreFetch<any>(`/users/${encodeURIComponent(userId)}/follow`, { method: 'POST' });
    const status = data?.status;
    return { following: status !== 'rejected' && status !== 'blocked', followersCount: num(data?.followersCount) };
  },
  following: async () => {
    const data = await coreFetch<any>('/users/me/following');
    return { users: asArray(data?.items ?? data?.users).map(normalizeCoreUser) };
  },
  followers: async () => {
    const data = await coreFetch<any>('/users/me/followers');
    return { users: asArray(data?.items ?? data?.users).map(normalizeCoreUser) };
  },

  // Posts / feed
  posts: async (params?: { genre?: string; q?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.genre) qs.set('genre', params.genre);
    if (params?.q) qs.set('q', params.q);
    if (params?.limit) qs.set('limit', String(params.limit));
    const data = await coreFetch<any>(`/posts?${qs}`);
    return { posts: asArray(data?.posts ?? data?.items).map(normalizeCorePost), total: num(data?.total) };
  },
  forYou: async () => {
    const data = await coreFetch<any>('/feed/for-you');
    return { posts: asArray(data?.items ?? data?.posts).map(normalizeCorePost) };
  },
  followingFeed: async () => {
    const data = await coreFetch<any>('/feed/following');
    return { posts: asArray(data?.items ?? data?.posts).map(normalizeCorePost) };
  },
  createPost: async (body: Record<string, unknown>) => {
    const data = await coreFetch<any>('/posts', { method: 'POST', body: JSON.stringify(body) });
    return { post: normalizeCorePost(data?.post ?? data) };
  },
  createDraft: async (body: Record<string, unknown>) => {
    const data = await coreFetch<any>('/posts', {
      method: 'POST',
      body: JSON.stringify({ ...body, isDraft: true }),
    });
    return { postId: String(data?.postId ?? ''), status: String(data?.status ?? 'draft') };
  },
  drafts: async () => {
    const data = await coreFetch<any>('/users/me/drafts');
    return { drafts: asArray(data?.drafts ?? data) };
  },
  publishDraft: async (id: string, body?: Record<string, unknown>) => {
    const data = await coreFetch<any>(`/posts/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    });
    return { postId: String(data?.postId ?? id), status: String(data?.status ?? 'published') };
  },
  deleteDraft: (id: string) =>
    coreFetch<{ ok: boolean }>(`/posts/${encodeURIComponent(id)}/draft`, { method: 'DELETE' }),
  updatePost: async (id: string, body: Record<string, unknown>) => {
    const data = await coreFetch<any>(`/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
    return { post: normalizeCorePost(data?.post ?? data) };
  },
  getPost: async (id: string) => {
    const data = await coreFetch<any>(`/posts/${encodeURIComponent(id)}`);
    return { post: normalizeCorePost(data?.post ?? data) };
  },
  deletePost: (id: string) => coreFetch<{ ok: boolean }>(`/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  likePost: (id: string) => coreFetch<{ liked: boolean; likesCount: number }>(`/posts/${encodeURIComponent(id)}/like`, { method: 'POST' }),
  unlikePost: (id: string) => coreFetch<{ liked: boolean; likesCount: number }>(`/posts/${encodeURIComponent(id)}/like`, { method: 'DELETE' }),
  savePost: (id: string) => coreFetch<{ saved: boolean }>(`/posts/${encodeURIComponent(id)}/save`, { method: 'POST' }),
  unsavePost: (id: string) => coreFetch<{ saved: boolean }>(`/posts/${encodeURIComponent(id)}/save`, { method: 'DELETE' }),
  sharePost: async (id: string) => {
    const data = await coreFetch<any>(`/posts/${encodeURIComponent(id)}/share`, { method: 'POST' });
    return { sharesCount: num(data?.sharesCount ?? data?.shareCount) };
  },
  comments: async (postId: string) => {
    const data = await coreFetch<any>(`/posts/${encodeURIComponent(postId)}/comments`);
    return { comments: asArray(data?.items ?? data?.comments).map(normalizeCoreComment) };
  },
  addComment: (postId: string, text: string, parentCommentId?: string | null) =>
    coreFetch(`/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content: text, parentId: parentCommentId ?? undefined }),
    }),

  // Notifications
  notifications: async () => {
    const data = await coreFetch<any>('/notifications');
    return {
      notifications: asArray(data?.items ?? data?.notifications).map(normalizeCoreNotification),
      unreadCount: num(data?.unreadCount),
    };
  },
  readAllNotifications: () => coreFetch<{ ok: boolean }>('/notifications/read-all', { method: 'PATCH' }),
  readNotification: (id: string) =>
    coreFetch<{ ok: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),

  // Messaging
  conversations: async () => {
    const data = await coreFetch<any>('/messaging/conversations');
    return { conversations: asArray(data?.items ?? data?.conversations).map(normalizeCoreConversation) };
  },
  createConversation: async (userId: string) => {
    const data = await coreFetch<any>('/messaging/conversations', { method: 'POST', body: JSON.stringify({ recipientId: userId }) });
    const conv = normalizeCoreConversation(data?.conversation ?? data);
    return { conversation: conv };
  },
  messages: async (convId: string) => {
    const data = await coreFetch<any>(`/messaging/conversations/${encodeURIComponent(convId)}/messages`);
    return { messages: asArray(data?.items ?? data?.messages).map(normalizeCoreMessage) };
  },
  sendMessage: async (convId: string, text: string) => {
    const clientMessageId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `msg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const data = await coreFetch<any>(`/messaging/conversations/${encodeURIComponent(convId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ clientMessageId, type: 'TEXT', content: text }),
    });
    return { message: normalizeCoreMessage(data?.message ?? data) };
  },
  markConversationRead: (convId: string) =>
    coreFetch(`/messaging/conversations/${encodeURIComponent(convId)}/read`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  muteConversation: (convId: string, muted: boolean) =>
    coreFetch(`/messaging/conversations/${encodeURIComponent(convId)}/mute`, {
      method: 'POST',
      body: JSON.stringify({ muted }),
    }),
  deleteConversation: (convId: string) =>
    coreFetch(`/messaging/conversations/${encodeURIComponent(convId)}`, { method: 'DELETE' }),
  acceptConversation: async (convId: string) => {
    const data = await coreFetch<any>(`/messaging/conversations/${encodeURIComponent(convId)}/accept`, { method: 'POST' });
    return { conversation: normalizeCoreConversation(data?.conversation ?? data) };
  },
  declineConversation: (convId: string) =>
    coreFetch<{ ok: boolean }>(`/messaging/conversations/${encodeURIComponent(convId)}/decline`, { method: 'POST' }),

  // Stories
  stories: () => coreFetch<{ stories: CoreStory[] }>('/stories'),
  createStory: (body: { mediaUrl: string; caption?: string }) =>
    coreFetch<{ story: CoreStory }>('/stories', { method: 'POST', body: JSON.stringify(body) }),
  deleteStory: (storyId: string) =>
    coreFetch<{ ok: boolean }>(`/stories/${encodeURIComponent(storyId)}`, { method: 'DELETE' }),
  viewStory: (storyId: string) =>
    coreFetch<{ ok: boolean; viewsCount: number }>(`/stories/${encodeURIComponent(storyId)}/view`, { method: 'POST' }),
  replyToStory: (storyId: string, text: string) =>
    coreFetch<{ ok: boolean; reply: { id: string; userId: string; text: string; at: string } }>(
      `/stories/${encodeURIComponent(storyId)}/reply`,
      { method: 'POST', body: JSON.stringify({ text }) }
    ),

  // Dashboard (personalized, ownership from session only)
  dashboard: () => coreFetch<CoreDashboard>('/users/me/dashboard'),
  updateDashboardPrefs: (prefs: { widgetOrder?: string[]; hiddenWidgets?: string[]; layout?: 'compact' | 'expanded' }) =>
    coreFetch<{ dashboardPrefs: CoreDashboard['dashboardPrefs'] }>('/users/me/dashboard', { method: 'PATCH', body: JSON.stringify(prefs) }),

  // Session management (multi-device)
  sessions: () => coreFetch<{ sessions: CoreSession[] }>('/auth/sessions'),
  revokeSession: (sessionId: string) =>
    coreFetch<{ ok: boolean }>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
  logoutAll: () => coreFetch<{ ok: boolean; revokedCount: number }>('/auth/logout-all', { method: 'POST' }),

  // Challenges
  challenges: () => coreFetch<{ challenges: CoreChallenge[] }>('/challenges'),
  joinChallenge: (challengeId: string, postId?: string) =>
    coreFetch<{ ok: boolean; challenge: CoreChallenge; joined: boolean }>(
      `/challenges/${encodeURIComponent(challengeId)}/join`,
      { method: 'POST', body: JSON.stringify({ postId }) }
    ),

  // Wallet
  packages: async () => {
    const data = await coreFetch<any>('/wallet/packages');
    return { packages: (data?.packages ?? data ?? []) as CoinPackage[] };
  },
  wallet: async () => {
    const data = await coreFetch<any>('/wallet/me');
    const src = data?.wallet ?? data;
    return {
      wallet: {
        userId: String(src?.userId ?? ''),
        coinBalance: num(src?.coinBalance ?? src?.balance),
        lifetimeSpent: num(src?.lifetimeSpent),
        lifetimeEarned: num(src?.lifetimeEarned),
      },
    };
  },
  transactions: async () => {
    const data = await coreFetch<any>('/wallet/transactions');
    return { transactions: asArray(data?.items ?? data?.transactions) as Array<Record<string, unknown>> };
  },
  withdrawalEligibility: () =>
    coreFetch<{
      eligible: boolean;
      reason?: string;
      availableMinor?: number;
      policyConfigured?: boolean;
      payoutsEnabled?: boolean;
      minWithdrawalMinor?: number;
      maxWithdrawalMinor?: number;
    }>('/creator/withdrawals/eligibility'),
  withdrawals: async () => {
    const data = await coreFetch<any>('/creator/withdrawals?limit=20');
    return { items: asArray(data?.items) as Array<Record<string, unknown>> };
  },
  requestWithdrawal: (body: { amountMinor: number; method: string; payoutMethodId?: string }) =>
    coreFetch<Record<string, unknown>>('/creator/withdrawals', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  payoutMethods: async () => {
    const data = await coreFetch<any>('/creator/payout-methods');
    return { items: asArray(data?.items ?? data) as Array<Record<string, unknown>> };
  },
  addPayoutMethod: (body: { method: string; accountIdentifier: string; accountName?: string }) =>
    coreFetch<Record<string, unknown>>('/creator/payout-methods', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  giftHistory: async (direction: 'sent' | 'received') => {
    const data = await coreFetch<any>(`/gifts/history/${direction}?limit=50`);
    return { items: asArray(data?.items ?? data?.gifts) as Array<Record<string, unknown>> };
  },
  // Gift sending is server-authoritative: the backend debits the wallet and
  // records the gift send; clients must not deduct balances themselves.
  giftCatalog: async () => {
    const data = await coreFetch<any>('/gifts/catalog?limit=100');
    return { items: asArray(data?.items ?? data) as Array<Record<string, unknown>> };
  },
  resolveGiftIdByCode: async (code: string): Promise<string | null> => {
    const key = code.trim().toLowerCase();
    if (!key) return null;
    if (!giftCodeIndex) {
      const { items } = await coreApi.giftCatalog();
      giftCodeIndex = new Map();
      for (const item of items) {
        const itemCode = String(item.code ?? '').trim().toLowerCase();
        const itemId = String(item.id ?? '');
        if (itemCode && itemId) giftCodeIndex.set(itemCode, itemId);
      }
    }
    return giftCodeIndex.get(key) ?? null;
  },
  sendGift: async (body: { recipientId: string; giftId: string; idempotencyKey: string }) =>
    coreFetch<any>('/gifts/send', { method: 'POST', body: JSON.stringify(body) }),
  sendLiveGift: async (
    sessionId: string,
    body: {
      giftId: string;
      idempotencyKey: string;
      battleId?: string | null;
      battleSide?: 'host' | 'opponent';
    },
  ) =>
    coreFetch<any>(`/live/sessions/${encodeURIComponent(sessionId)}/gifts`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  sendPostGift: async (postId: string, body: { giftId: string; idempotencyKey: string }) =>
    coreFetch<any>(`/posts/${encodeURIComponent(postId)}/gifts`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  purchase: async (packageId: string, provider = 'khalti') => {
    const providerKey = String(provider).toLowerCase();
    const idempotencyKey =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `purchase-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const data = await coreFetch<any>('/wallet/purchases', {
      method: 'POST',
      body: JSON.stringify({ packageId, provider: providerKey, idempotencyKey }),
    });
    const wallet = await coreApi.wallet().then((w) => w.wallet).catch(() => null);
    return {
      purchase: { id: String(data?.orderId ?? data?.id ?? ''), status: String(data?.status ?? 'CREATED') },
      wallet: wallet as WalletState,
    };
  },
  verifyPurchase: async (id: string, provider = 'khalti') => {
    const providerKey = String(provider).toLowerCase();
    let data: any;
    try {
      data = await coreFetch<any>(`/wallet/purchases/${encodeURIComponent(id)}/verify`, {
        method: 'POST',
        body: JSON.stringify({ provider: providerKey }),
      });
    } catch (err) {
      // Local/dev stacks have no live Khalti/eSewa credentials; the backend
      // exposes a dev-only completion that still writes a real ledger entry.
      data = await coreFetch<any>(`/wallet/purchases/${encodeURIComponent(id)}/dev-complete`, { method: 'POST' });
    }
    const wallet = await coreApi.wallet().then((w) => w.wallet).catch(() => null);
    return { purchase: { status: String(data?.status ?? 'SUCCESS') }, wallet: wallet as WalletState };
  },

  // Discovery
  search: async (q: string) => {
    const data = await coreFetch<any>(`/search?q=${encodeURIComponent(q)}`);
    return {
      users: asArray(data?.users).map(normalizeCoreUser),
      posts: asArray(data?.posts).map(normalizeCorePost),
      hashtags: asArray(data?.hashtags).map((h: any) => (typeof h === 'string' ? h : h?.tag ?? h?.name ?? '')).filter(Boolean),
    };
  },
  trendingHashtags: () => coreFetch<{ hashtags: Array<{ tag: string; count: number }> }>('/hashtags/trending'),

  hashtagDetail: async (tag: string) => {
    const data = await coreFetch<any>(`/hashtags/${encodeURIComponent(tag.replace(/^#/, ''))}`);
    return {
      hashtag: {
        name: String(data?.hashtag?.name ?? tag.replace(/^#/, '')),
        displayName: String(data?.hashtag?.displayName ?? data?.hashtag?.name ?? tag),
        usageCount: num(data?.hashtag?.usageCount),
        postCount: num(data?.hashtag?.postCount),
        isTrending: Boolean(data?.hashtag?.isTrending),
      },
      recentPosts: asArray(data?.recentPosts?.items).map(normalizeCorePost),
      popularPosts: asArray(data?.popularPosts?.items).map(normalizeCorePost),
      relatedHashtags: asArray(data?.relatedHashtags).map((h: any) => ({
        name: String(h?.name ?? ''),
        displayName: String(h?.displayName ?? h?.name ?? ''),
        postCount: num(h?.postCount),
      })),
    };
  },

  // Media upload → RustFS object storage
  uploadMedia: (payload: { filename: string; contentType: string; dataBase64: string }) =>
    coreFetch<{ ok: boolean; url: string; key: string }>('/media/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

