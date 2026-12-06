export interface PlatformConfigResponse {
  version: string;
  aiConfigured: boolean;
  flags: Record<string, boolean>;
  featureList: Array<{
    key: string;
    label: string;
    description: string;
    enabled: boolean;
    category: string;
    environmentScope: string;
    updatedAt: string;
    updatedBy: string;
  }>;
  mediaServer: {
    reachable: boolean;
    provider: 'mediamtx';
    apiUrl: string;
    activePathsCount: number;
    activePathNames: string[];
    latencyMs: number | null;
    checkedAt: string;
    detail: string;
  };
  battleModes: Array<{
    id: '1v1_standard' | 'gaming_blitz' | 'team_relay';
    label: string;
    defaultDurationSec: number;
    scorePerCoin: number;
    surgeLastSec: number;
    surgeMultiplier: number;
  }>;
  financialPolicy: {
    coinPurchaseFeeRate: number;
    twentyPercentRuleStatus: string;
    unapprovedDeductionsActive: boolean;
  };
  giftManifestVersion: string;
}

export interface ServerLiveRoomDto {
  id: string;
  hostId: string;
  hostUsername: string;
  hostDisplayName: string;
  title: string;
  category: string;
  gameTag?: string;
  captureProvider: 'browser_camera' | 'browser_display' | 'obs_websocket' | 'external_rtmp';
  state: string;
  streamPath: string;
  maxParticipants: 1 | 2 | 4 | 6 | 9 | 16;
  giftGoalCurrent: number;
  giftGoalTarget: number;
  verifiedPublisherConnected: boolean;
  viewerCount: number;
  activeBattleId: string | null;
  streamKeyMasked: string;
  whepPlaybackUrl: string;
  hlsPlaybackUrl: string;
  createdAt: string;
  startedAt: string | null;
}

export interface CrossRoomPkBattleDto {
  id: string;
  mode: '1v1_standard' | 'gaming_blitz' | 'team_relay';
  state: string;
  challenger: {
    roomId: string;
    hostUsername: string;
    hostDisplayName: string;
    side: 'A';
    score: number;
    giftEventsCount: number;
    topContributorUsername: string | null;
  };
  defender: {
    roomId: string;
    hostUsername: string;
    hostDisplayName: string;
    side: 'B';
    score: number;
    giftEventsCount: number;
    topContributorUsername: string | null;
  };
  durationSec: number;
  startedAtMs: number | null;
  endsAtMs: number | null;
  completedAtMs: number | null;
  winnerSide: 'A' | 'B' | 'DRAW' | null;
  roundNumber: number;
}

export interface VerifiedRecordingDto {
  id: string;
  creatorUsername: string;
  roomId: string | null;
  title: string;
  gameCategory: string;
  captureSource: 'browser_display' | 'browser_camera' | 'obs_local';
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  localBlobKey: string;
  verified: boolean;
  retentionDays: number;
  highlights: Array<{ id: string; atSec: number; label: string; createdAt: string }>;
  clipStartSec: number;
  clipEndSec: number;
  publishedPostId: string | null;
  createdAt: string;
}

import { getCoreToken } from './coreApi';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getCoreToken();
  const resp = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const data = (await resp.json().catch(() => ({}))) as T & {
    error?: string;
    message?: string | string[];
  };
  if (!resp.ok) {
    const detail = Array.isArray(data.message) ? data.message.join(', ') : data.message || data.error;
    throw new Error(detail || `Request failed (${resp.status})`);
  }
  return data;
}

export const platformApi = {
  getConfig: () => fetchJson<PlatformConfigResponse>('/api/v1/platform/config'),

  listLiveRooms: (category?: string) => {
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    return fetchJson<{ rooms: ServerLiveRoomDto[] }>(`/api/v1/live/rooms${qs}`);
  },

  createLiveRoom: (payload: {
    hostId: string;
    hostUsername: string;
    hostDisplayName: string;
    followersCount: number;
    accountStatus: string;
    title: string;
    category: string;
    gameTag?: string;
    captureProvider: 'browser_camera' | 'browser_display' | 'obs_websocket' | 'external_rtmp';
    giftGoalTarget?: number;
    maxParticipants?: 1 | 2 | 4 | 6 | 9 | 16;
  }) =>
    fetchJson<{
      ok: boolean;
      room: ServerLiveRoomDto;
      ingestCredentials: {
        whipPublishUrl: string;
        whepPlaybackUrl: string;
        hlsPlaybackUrl: string;
        rtmpIngestServerUrl: string;
        streamKeyMasked: string;
        rawStreamKeyToken: string;
      };
    }>('/api/v1/live/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLiveChat: (roomId: string) =>
    fetchJson<{ messages: Array<{ id: string; senderName: string; senderUsername: string; text: string; createdAt: string }> }>(
      `/api/v1/live/rooms/${encodeURIComponent(roomId)}/chat`
    ),

  sendLiveChatMessage: (roomId: string, payload: { senderName: string; senderUsername: string; text: string }) =>
    fetchJson<{ message: { id: string } }>(`/api/v1/live/rooms/${encodeURIComponent(roomId)}/chat`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  transitionRoom: (
    roomId: string,
    payload: {
      nextState: string;
      actorUsername: string;
      verifiedPublisherConnected?: boolean;
      failureReason?: string;
    }
  ) =>
    fetchJson<{ ok: boolean; room: ServerLiveRoomDto }>(
      `/api/v1/live/rooms/${encodeURIComponent(roomId)}/transition`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  rotateStreamKey: (roomId: string, actorUsername: string) =>
    fetchJson<{
      ok: boolean;
      ingestCredentials: {
        whipPublishUrl: string;
        rtmpIngestServerUrl: string;
        streamKeyMasked: string;
        rawStreamKeyToken: string;
      };
    }>(`/api/v1/live/rooms/${encodeURIComponent(roomId)}/rotate-key`, {
      method: 'POST',
      body: JSON.stringify({ actorUsername }),
    }),

  probeMediaMtx: (payload: { host?: string; apiPort?: number; useTls?: boolean }) =>
    fetchJson<PlatformConfigResponse['mediaServer']>('/api/v1/live/mediamtx/probe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listBattles: () => fetchJson<{ battles: CrossRoomPkBattleDto[] }>('/api/v1/battles'),

  createCrossRoomChallenge: (payload: {
    challengerRoomId: string;
    defenderRoomId: string;
    actorUsername: string;
    mode?: '1v1_standard' | 'gaming_blitz' | 'team_relay';
    durationSec?: number;
  }) =>
    fetchJson<{ ok: boolean; battle: CrossRoomPkBattleDto }>('/api/v1/battles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  respondToBattle: (
    battleId: string,
    payload: { actorUsername: string; accept: boolean }
  ) =>
    fetchJson<{ ok: boolean; battle: CrossRoomPkBattleDto }>(
      `/api/v1/battles/${encodeURIComponent(battleId)}/respond`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  completeBattle: (battleId: string, actorUsername: string) =>
    fetchJson<{ ok: boolean; battle: CrossRoomPkBattleDto }>(
      `/api/v1/battles/${encodeURIComponent(battleId)}/complete`,
      { method: 'POST', body: JSON.stringify({ actorUsername }) }
    ),

  listRecordings: (creator?: string) => {
    const qs = creator ? `?creator=${encodeURIComponent(creator)}` : '';
    return fetchJson<{ recordings: VerifiedRecordingDto[] }>(`/api/v1/recordings${qs}`);
  },

  registerRecording: (payload: {
    creatorUsername: string;
    roomId?: string | null;
    title: string;
    gameCategory: string;
    captureSource: 'browser_display' | 'browser_camera' | 'obs_local';
    mimeType: string;
    durationSec: number;
    sizeBytes: number;
    localBlobKey: string;
    highlights?: Array<{ id: string; atSec: number; label: string; createdAt: string }>;
  }) =>
    fetchJson<{ ok: boolean; recording: VerifiedRecordingDto }>('/api/v1/recordings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addHighlight: (id: string, atSec: number, label: string) =>
    fetchJson<{ ok: boolean; recording: VerifiedRecordingDto }>(
      `/api/v1/recordings/${encodeURIComponent(id)}/highlights`,
      { method: 'POST', body: JSON.stringify({ atSec, label }) }
    ),

  updateTrim: (id: string, clipStartSec: number, clipEndSec: number) =>
    fetchJson<{ ok: boolean; recording: VerifiedRecordingDto }>(
      `/api/v1/recordings/${encodeURIComponent(id)}/trim`,
      { method: 'PATCH', body: JSON.stringify({ clipStartSec, clipEndSec }) }
    ),

  deleteRecording: (id: string) =>
    fetchJson<{ ok: boolean }>(`/api/v1/recordings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
