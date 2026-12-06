import crypto from 'node:crypto';
import { MediaMtxAdapter, mediaMtxAdapter } from './mediaMtxAdapter.ts';

export type LiveSessionState =
  | 'DRAFT'
  | 'PREPARING'
  | 'READY'
  | 'STARTING'
  | 'LIVE'
  | 'RECONNECTING'
  | 'ENDING'
  | 'ENDED'
  | 'FAILED';

export type CaptureProviderType = 'browser_camera' | 'browser_display' | 'obs_websocket' | 'external_rtmp';

export interface LiveParticipant {
  userId: string;
  username: string;
  displayName: string;
  role: 'HOST' | 'COHOST' | 'GUEST';
  seatIndex: number;
  micMuted: boolean;
  cameraOff: boolean;
  joinedAt: string;
}

export interface LiveModerationState {
  slowModeSec: number;
  blockedWords: string[];
  mutedUsernames: string[];
  moderatorUsernames: string[];
}

export interface LiveRoom {
  id: string;
  hostId: string;
  hostUsername: string;
  hostDisplayName: string;
  title: string;
  category: string;
  gameTag?: string;
  captureProvider: CaptureProviderType;
  state: LiveSessionState;
  streamPath: string;
  streamKeyToken: string;
  maxParticipants: 1 | 2 | 4 | 6 | 9 | 16;
  participants: LiveParticipant[];
  giftGoalCurrent: number;
  giftGoalTarget: number;
  verifiedPublisherConnected: boolean;
  viewerCount: number;
  moderation: LiveModerationState;
  activeBattleId: string | null;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  lastHeartbeatAt: string | null;
  failureReason?: string;
}

export type PublicLiveRoom = Omit<LiveRoom, 'streamKeyToken'> & {
  streamKeyMasked: string;
  whepPlaybackUrl: string;
  hlsPlaybackUrl: string;
};

export type BattleModeId = '1v1_standard' | 'gaming_blitz' | 'team_relay';

export interface BattleModeStrategy {
  id: BattleModeId;
  label: string;
  defaultDurationSec: number;
  scorePerCoin: number;
  surgeLastSec: number;
  surgeMultiplier: number;
}

export const BATTLE_MODE_STRATEGIES: Record<BattleModeId, BattleModeStrategy> = {
  '1v1_standard': {
    id: '1v1_standard',
    label: '1v1 Cross-Room PK',
    defaultDurationSec: 180,
    scorePerCoin: 1,
    surgeLastSec: 30,
    surgeMultiplier: 2,
  },
  gaming_blitz: {
    id: 'gaming_blitz',
    label: 'Gaming Blitz PK (90s)',
    defaultDurationSec: 90,
    scorePerCoin: 1,
    surgeLastSec: 20,
    surgeMultiplier: 2,
  },
  team_relay: {
    id: 'team_relay',
    label: 'Creator Team Relay (5m)',
    defaultDurationSec: 300,
    scorePerCoin: 1,
    surgeLastSec: 45,
    surgeMultiplier: 3,
  },
};

export type BattleState =
  | 'DRAFT'
  | 'INVITATION_PENDING'
  | 'ACCEPTED'
  | 'READY'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'INTERRUPTED';

export interface RoomMatchParticipation {
  roomId: string;
  hostUsername: string;
  hostDisplayName: string;
  side: 'A' | 'B';
  score: number;
  giftEventsCount: number;
  topContributorUsername: string | null;
}

export interface CrossRoomPkBattle {
  id: string;
  mode: BattleModeId;
  state: BattleState;
  challenger: RoomMatchParticipation;
  defender: RoomMatchParticipation;
  durationSec: number;
  startedAtMs: number | null;
  endsAtMs: number | null;
  completedAtMs: number | null;
  winnerSide: 'A' | 'B' | 'DRAW' | null;
  roundNumber: number;
  parentBattleId: string | null;
  processedEventIds: string[];
  createdAt: string;
}

export interface DomainAuditEvent {
  id: string;
  type:
    | 'LiveRoomCreated'
    | 'LiveRoomStateChanged'
    | 'StreamKeyRotated'
    | 'BattleInvitationCreated'
    | 'BattleAccepted'
    | 'BattleRejected'
    | 'BattleStarted'
    | 'BattleScoreUpdated'
    | 'BattleCompleted'
    | 'BattleCancelled';
  aggregateId: string;
  actor: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

const ALLOWED_LIVE_TRANSITIONS: Record<LiveSessionState, LiveSessionState[]> = {
  DRAFT: ['PREPARING', 'READY', 'ENDED', 'FAILED'],
  PREPARING: ['READY', 'STARTING', 'ENDED', 'FAILED'],
  READY: ['STARTING', 'LIVE', 'ENDED', 'FAILED'],
  STARTING: ['LIVE', 'RECONNECTING', 'FAILED', 'ENDED'],
  LIVE: ['RECONNECTING', 'ENDING', 'ENDED', 'FAILED'],
  RECONNECTING: ['LIVE', 'ENDING', 'ENDED', 'FAILED'],
  ENDING: ['ENDED', 'FAILED'],
  ENDED: [],
  FAILED: [],
};

function generateStreamToken(): string {
  return `AVYRA_sk_${crypto.randomBytes(18).toString('hex')}`;
}

export function checkLiveHostEligibility(params: {
  followersCount: number;
  accountStatus?: string;
}): { eligible: boolean; reason?: string } {
  if (params.accountStatus && params.accountStatus !== 'active') {
    return { eligible: false, reason: 'Account must be active to host a LIVE broadcast.' };
  }
  if (!Number.isFinite(params.followersCount) || params.followersCount <= 1000) {
    return {
      eligible: false,
      reason: 'Hosting a LIVE broadcast requires strictly more than 1,000 followers (>= 1,001).',
    };
  }
  return { eligible: true };
}

export class LiveAndBattleEngine {
  private rooms = new Map<string, LiveRoom>();
  private battles = new Map<string, CrossRoomPkBattle>();
  private events: DomainAuditEvent[] = [];
  private mediaAdapter: MediaMtxAdapter;

  constructor(adapter: MediaMtxAdapter = mediaMtxAdapter) {
    this.mediaAdapter = adapter;
    if (process.env.SEED_DEMO === 'true') this.seedInitialCatalogRooms();
  }

  private seedInitialCatalogRooms() {
    const now = new Date().toISOString();
    const roomA: LiveRoom = {
      id: 'room_sarangi_1',
      hostId: 'c3',
      hostUsername: 'sarangi_sessions',
      hostDisplayName: 'Prakash Gandharba',
      title: 'Live Sarangi & Acoustic Requests from Patan Durbar',
      category: 'Music',
      captureProvider: 'external_rtmp',
      state: 'LIVE',
      streamPath: 'live/1',
      streamKeyToken: generateStreamToken(),
      maxParticipants: 16,
      participants: [
        {
          userId: 'c3',
          username: 'sarangi_sessions',
          displayName: 'Prakash Gandharba',
          role: 'HOST',
          seatIndex: 0,
          micMuted: false,
          cameraOff: false,
          joinedAt: now,
        },
      ],
      giftGoalCurrent: 3650,
      giftGoalTarget: 5000,
      verifiedPublisherConnected: false,
      viewerCount: 0,
      moderation: {
        slowModeSec: 0,
        blockedWords: [],
        mutedUsernames: [],
        moderatorUsernames: ['sita_pokhara'],
      },
      activeBattleId: null,
      createdAt: now,
      startedAt: now,
      endedAt: null,
      lastHeartbeatAt: now,
    };

    const roomB: LiveRoom = {
      id: 'room_gaming_3',
      hostId: 'c9',
      hostUsername: 'pubg_nepal_pro',
      hostDisplayName: 'Kiran Magar',
      title: 'Nepal Scrims PK Battle â€” Butwal vs Biratnagar',
      category: 'Gaming',
      gameTag: 'PUBG Mobile',
      captureProvider: 'obs_websocket',
      state: 'LIVE',
      streamPath: 'live/3',
      streamKeyToken: generateStreamToken(),
      maxParticipants: 16,
      participants: [
        {
          userId: 'c9',
          username: 'pubg_nepal_pro',
          displayName: 'Kiran Magar',
          role: 'HOST',
          seatIndex: 0,
          micMuted: false,
          cameraOff: false,
          joinedAt: now,
        },
      ],
      giftGoalCurrent: 4100,
      giftGoalTarget: 6000,
      verifiedPublisherConnected: false,
      viewerCount: 0,
      moderation: {
        slowModeSec: 3,
        blockedWords: [],
        mutedUsernames: [],
        moderatorUsernames: ['nep_tech_lab'],
      },
      activeBattleId: 'pk_option_b_demo',
      createdAt: now,
      startedAt: now,
      endedAt: null,
      lastHeartbeatAt: now,
    };

    const roomC: LiveRoom = {
      id: 'room_gaming_4',
      hostId: 'c6',
      hostUsername: 'nep_tech_lab',
      hostDisplayName: 'Sujan Adhikari',
      title: 'Valorant Custom Lobby & Kathmandu Tech Stream',
      category: 'Gaming',
      gameTag: 'Valorant',
      captureProvider: 'obs_websocket',
      state: 'LIVE',
      streamPath: 'live/4',
      streamKeyToken: generateStreamToken(),
      maxParticipants: 9,
      participants: [
        {
          userId: 'c6',
          username: 'nep_tech_lab',
          displayName: 'Sujan Adhikari',
          role: 'HOST',
          seatIndex: 0,
          micMuted: false,
          cameraOff: false,
          joinedAt: now,
        },
      ],
      giftGoalCurrent: 620,
      giftGoalTarget: 1500,
      verifiedPublisherConnected: false,
      viewerCount: 0,
      moderation: {
        slowModeSec: 0,
        blockedWords: [],
        mutedUsernames: [],
        moderatorUsernames: [],
      },
      activeBattleId: 'pk_option_b_demo',
      createdAt: now,
      startedAt: now,
      endedAt: null,
      lastHeartbeatAt: now,
    };

    this.rooms.set(roomA.id, roomA);
    this.rooms.set(roomB.id, roomB);
    this.rooms.set(roomC.id, roomC);

    const startedAtMs = Date.now();
    this.battles.set('pk_option_b_demo', {
      id: 'pk_option_b_demo',
      mode: 'gaming_blitz',
      state: 'ACTIVE',
      challenger: {
        roomId: roomB.id,
        hostUsername: roomB.hostUsername,
        hostDisplayName: roomB.hostDisplayName,
        side: 'A',
        score: 0,
        giftEventsCount: 0,
        topContributorUsername: null,
      },
      defender: {
        roomId: roomC.id,
        hostUsername: roomC.hostUsername,
        hostDisplayName: roomC.hostDisplayName,
        side: 'B',
        score: 0,
        giftEventsCount: 0,
        topContributorUsername: null,
      },
      durationSec: 180,
      startedAtMs,
      endsAtMs: startedAtMs + 180_000,
      completedAtMs: null,
      winnerSide: null,
      roundNumber: 1,
      parentBattleId: null,
      processedEventIds: [],
      createdAt: now,
    });
  }

  private emit(
    type: DomainAuditEvent['type'],
    aggregateId: string,
    actor: string,
    payload: Record<string, unknown>
  ) {
    this.events.unshift({
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      aggregateId,
      actor,
      timestamp: new Date().toISOString(),
      payload,
    });
    if (this.events.length > 250) {
      this.events.length = 250;
    }
  }

  toPublicRoom(room: LiveRoom): PublicLiveRoom {
    const endpoints = this.mediaAdapter.buildEndpoints({
      streamPath: room.streamPath,
      ingestToken: room.streamKeyToken,
      includeRawToken: false,
    });
    const { streamKeyToken: _omitted, ...rest } = room;
    return {
      ...rest,
      streamKeyMasked: endpoints.streamKeyMasked,
      whepPlaybackUrl: endpoints.whepPlaybackUrl,
      hlsPlaybackUrl: endpoints.hlsPlaybackUrl,
    };
  }

  listRooms(filter?: { category?: string; state?: LiveSessionState }): PublicLiveRoom[] {
    let list = Array.from(this.rooms.values());
    if (filter?.category && filter.category !== 'All') {
      const cat = filter.category.toLowerCase();
      list = list.filter((r) => r.category.toLowerCase() === cat);
    }
    if (filter?.state) {
      list = list.filter((r) => r.state === filter.state);
    }
    return list.map((r) => this.toPublicRoom(r));
  }

  getRoom(roomId: string): LiveRoom | null {
    return this.rooms.get(roomId) ?? null;
  }

  // MediaMTX external-auth hook: validates publish/read against known rooms.
  authorizeMediaPath(path: string, action: string, token?: string): { allowed: boolean; reason?: string } {
    const norm = (p: string) => p.replace(/[^a-zA-Z0-9]/g, '');
    const room = Array.from(this.rooms.values()).find((r) => norm(r.streamPath) === norm(path));
    if (!room) return { allowed: false, reason: 'unknown_path' };
    if (action === 'publish' && (!token || token !== room.streamKeyToken)) {
      return { allowed: false, reason: 'invalid_token' };
    }
    return { allowed: true };
  }

  createRoom(params: {
    hostId: string;
    hostUsername: string;
    hostDisplayName: string;
    followersCount: number;
    accountStatus?: string;
    title: string;
    category: string;
    gameTag?: string;
    captureProvider: CaptureProviderType;
    giftGoalTarget?: number;
    maxParticipants?: 1 | 2 | 4 | 6 | 9 | 16;
  }): { room: PublicLiveRoom; ingestCredentials: ReturnType<MediaMtxAdapter['buildEndpoints']> & { rawStreamKeyToken: string } } {
    const eligibility = checkLiveHostEligibility({
      followersCount: params.followersCount,
      accountStatus: params.accountStatus,
    });
    if (!eligibility.eligible) {
      throw new Error(eligibility.reason);
    }

    const now = new Date().toISOString();
    const id = `room_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const streamPath = `live/${params.hostUsername.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now().toString(36)}`;
    const streamKeyToken = generateStreamToken();

    const room: LiveRoom = {
      id,
      hostId: params.hostId,
      hostUsername: params.hostUsername,
      hostDisplayName: params.hostDisplayName,
      title: params.title.trim().slice(0, 120) || 'AVYRA LIVE Studio',
      category: params.category.trim().slice(0, 40) || 'Gaming',
      gameTag: params.gameTag?.trim().slice(0, 60) || undefined,
      captureProvider: params.captureProvider,
      state: 'READY',
      streamPath,
      streamKeyToken,
      maxParticipants: params.maxParticipants ?? 16,
      participants: [
        {
          userId: params.hostId,
          username: params.hostUsername,
          displayName: params.hostDisplayName,
          role: 'HOST',
          seatIndex: 0,
          micMuted: false,
          cameraOff: false,
          joinedAt: now,
        },
      ],
      giftGoalCurrent: 0,
      giftGoalTarget: Math.max(100, Math.min(100_000, Math.round(params.giftGoalTarget ?? 2000))),
      verifiedPublisherConnected: false,
      viewerCount: 0,
      moderation: {
        slowModeSec: 0,
        blockedWords: [],
        mutedUsernames: [],
        moderatorUsernames: [],
      },
      activeBattleId: null,
      createdAt: now,
      startedAt: null,
      endedAt: null,
      lastHeartbeatAt: now,
    };

    this.rooms.set(room.id, room);
    this.emit('LiveRoomCreated', room.id, params.hostUsername, {
      category: room.category,
      gameTag: room.gameTag,
      captureProvider: room.captureProvider,
    });

    const ingest = this.mediaAdapter.buildEndpoints({
      streamPath: room.streamPath,
      ingestToken: room.streamKeyToken,
      includeRawToken: true,
    });
    return {
      room: this.toPublicRoom(room),
      ingestCredentials: { ...ingest, rawStreamKeyToken: streamKeyToken },
    };
  }

  transitionRoomState(params: {
    roomId: string;
    nextState: LiveSessionState;
    actorUsername: string;
    verifiedPublisherConnected?: boolean;
    failureReason?: string;
    isAdmin?: boolean;
  }): PublicLiveRoom {
    const room = this.rooms.get(params.roomId);
    if (!room) {
      throw new Error(`LIVE room not found: ${params.roomId}`);
    }
    if (!params.isAdmin && room.hostUsername !== params.actorUsername) {
      throw new Error('Only the room host or an admin can transition LIVE session state.');
    }

    // Idempotent same-state transition when already in target terminal/active state
    if (room.state === params.nextState) {
      return this.toPublicRoom(room);
    }

    const allowed = ALLOWED_LIVE_TRANSITIONS[room.state];
    if (!allowed.includes(params.nextState)) {
      throw new Error(`Invalid LIVE transition: ${room.state} -> ${params.nextState}`);
    }

    const prevState = room.state;
    const now = new Date().toISOString();
    room.state = params.nextState;
    room.lastHeartbeatAt = now;
    if (typeof params.verifiedPublisherConnected === 'boolean') {
      room.verifiedPublisherConnected = params.verifiedPublisherConnected;
    }
    if (params.nextState === 'LIVE' && !room.startedAt) {
      room.startedAt = now;
    }
    if (params.nextState === 'ENDED' || params.nextState === 'FAILED') {
      room.endedAt = now;
      if (params.failureReason) {
        room.failureReason = params.failureReason.slice(0, 180);
      }
      if (room.activeBattleId) {
        const activeBattle = this.battles.get(room.activeBattleId);
        if (activeBattle && activeBattle.state === 'ACTIVE') {
          activeBattle.state = 'INTERRUPTED';
          activeBattle.completedAtMs = Date.now();
          this.emit('BattleCompleted', activeBattle.id, params.actorUsername, {
            reason: `Room ${room.id} entered ${params.nextState}`,
            state: 'INTERRUPTED',
          });
        }
      }
    }

    this.emit('LiveRoomStateChanged', room.id, params.actorUsername, {
      from: prevState,
      to: room.state,
      verifiedPublisherConnected: room.verifiedPublisherConnected,
    });

    return this.toPublicRoom(room);
  }

  rotateStreamKey(params: {
    roomId: string;
    actorUsername: string;
  }): ReturnType<MediaMtxAdapter['buildEndpoints']> & { rawStreamKeyToken: string } {
    const room = this.rooms.get(params.roomId);
    if (!room) throw new Error('LIVE room not found.');
    if (room.hostUsername !== params.actorUsername) {
      throw new Error('Only the room host can rotate ingest credentials.');
    }
    room.streamKeyToken = generateStreamToken();
    this.emit('StreamKeyRotated', room.id, params.actorUsername, {
      masked: `${room.streamKeyToken.slice(0, 4)}â€¢â€¢â€¢â€¢`,
    });
    const endpoints = this.mediaAdapter.buildEndpoints({
      streamPath: room.streamPath,
      ingestToken: room.streamKeyToken,
      includeRawToken: true,
    });
    return { ...endpoints, rawStreamKeyToken: room.streamKeyToken };
  }

  // ===========================================================================
  // Cross-Room PK Battle (Option B: Pairing Two Independent LIVE Rooms)
  // ===========================================================================

  listBattles(): CrossRoomPkBattle[] {
    return Array.from(this.battles.values());
  }

  getBattle(battleId: string): CrossRoomPkBattle | null {
    return this.battles.get(battleId) ?? null;
  }

  createCrossRoomChallenge(params: {
    challengerRoomId: string;
    defenderRoomId: string;
    actorUsername: string;
    mode?: BattleModeId;
    durationSec?: number;
    parentBattleId?: string | null;
    roundNumber?: number;
  }): CrossRoomPkBattle {
    if (params.challengerRoomId === params.defenderRoomId) {
      throw new Error('Cross-Room PK Battle requires two distinct LIVE rooms.');
    }
    const roomA = this.rooms.get(params.challengerRoomId);
    const roomB = this.rooms.get(params.defenderRoomId);
    if (!roomA || !roomB) {
      throw new Error('Both challenger and defender LIVE rooms must exist.');
    }
    if (roomA.state !== 'LIVE' || roomB.state !== 'LIVE') {
      throw new Error('Both paired rooms must currently be in LIVE state.');
    }
    if (roomA.hostUsername !== params.actorUsername) {
      throw new Error('Only the challenger room host may initiate a PK battle invitation.');
    }
    if (roomA.activeBattleId) {
      const b = this.battles.get(roomA.activeBattleId);
      if (b && (b.state === 'ACTIVE' || b.state === 'INVITATION_PENDING')) {
        throw new Error('Challenger room already has an active or pending PK battle.');
      }
    }

    const mode: BattleModeId = params.mode && BATTLE_MODE_STRATEGIES[params.mode] ? params.mode : '1v1_standard';
    const strategy = BATTLE_MODE_STRATEGIES[mode];
    const durationSec = Math.max(30, Math.min(600, params.durationSec ?? strategy.defaultDurationSec));
    const now = new Date().toISOString();
    const battleId = `pk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    const battle: CrossRoomPkBattle = {
      id: battleId,
      mode,
      state: 'INVITATION_PENDING',
      challenger: {
        roomId: roomA.id,
        hostUsername: roomA.hostUsername,
        hostDisplayName: roomA.hostDisplayName,
        side: 'A',
        score: 0,
        giftEventsCount: 0,
        topContributorUsername: null,
      },
      defender: {
        roomId: roomB.id,
        hostUsername: roomB.hostUsername,
        hostDisplayName: roomB.hostDisplayName,
        side: 'B',
        score: 0,
        giftEventsCount: 0,
        topContributorUsername: null,
      },
      durationSec,
      startedAtMs: null,
      endsAtMs: null,
      completedAtMs: null,
      winnerSide: null,
      roundNumber: params.roundNumber ?? 1,
      parentBattleId: params.parentBattleId ?? null,
      processedEventIds: [],
      createdAt: now,
    };

    this.battles.set(battle.id, battle);
    this.emit('BattleInvitationCreated', battle.id, params.actorUsername, {
      challengerRoomId: roomA.id,
      defenderRoomId: roomB.id,
      mode,
    });
    return battle;
  }

  respondToChallenge(params: {
    battleId: string;
    actorUsername: string;
    accept: boolean;
  }): CrossRoomPkBattle {
    const battle = this.battles.get(params.battleId);
    if (!battle) throw new Error('PK battle not found.');
    if (battle.state !== 'INVITATION_PENDING') {
      throw new Error(`Cannot respond when battle is in state ${battle.state}.`);
    }
    if (battle.defender.hostUsername !== params.actorUsername) {
      throw new Error('Only the defender room host can accept or reject this battle invitation.');
    }

    if (!params.accept) {
      battle.state = 'REJECTED';
      this.emit('BattleRejected', battle.id, params.actorUsername, {});
      return battle;
    }

    const roomA = this.rooms.get(battle.challenger.roomId);
    const roomB = this.rooms.get(battle.defender.roomId);
    if (!roomA || !roomB || roomA.state !== 'LIVE' || roomB.state !== 'LIVE') {
      battle.state = 'CANCELLED';
      throw new Error('One of the paired LIVE rooms is no longer LIVE.');
    }

    const nowMs = Date.now();
    battle.state = 'ACTIVE';
    battle.startedAtMs = nowMs;
    battle.endsAtMs = nowMs + battle.durationSec * 1000;
    roomA.activeBattleId = battle.id;
    roomB.activeBattleId = battle.id;

    this.emit('BattleAccepted', battle.id, params.actorUsername, {});
    this.emit('BattleStarted', battle.id, params.actorUsername, {
      mode: battle.mode,
      endsAtMs: battle.endsAtMs,
    });
    return battle;
  }

  processBattleGiftEvent(params: {
    battleId: string;
    eventId: string;
    roomId: string;
    senderUsername: string;
    coins: number;
    nowMs?: number;
  }): {
    accepted: boolean;
    duplicate: boolean;
    pointsAwarded: number;
    multiplier: number;
    side: 'A' | 'B' | null;
    reason?: string;
    battle: CrossRoomPkBattle;
  } {
    const battle = this.battles.get(params.battleId);
    if (!battle) throw new Error('PK battle not found.');

    const cleanEventId = String(params.eventId || '').trim();
    if (!cleanEventId) {
      throw new Error('Unique idempotency eventId is required for battle gift scoring.');
    }

    // Idempotency guard â€” duplicate delivery returns safe NO-OP
    if (battle.processedEventIds.includes(cleanEventId)) {
      return {
        accepted: false,
        duplicate: true,
        pointsAwarded: 0,
        multiplier: 1,
        side: null,
        reason: 'Duplicate gift eventId ignored safely.',
        battle,
      };
    }

    const nowMs = params.nowMs ?? Date.now();
    if (battle.state !== 'ACTIVE') {
      return {
        accepted: false,
        duplicate: false,
        pointsAwarded: 0,
        multiplier: 1,
        side: null,
        reason: `Battle is ${battle.state}; late or inactive scores rejected.`,
        battle,
      };
    }

    if (battle.endsAtMs !== null && nowMs > battle.endsAtMs) {
      this.completeBattle(battle.id, 'system', nowMs);
      return {
        accepted: false,
        duplicate: false,
        pointsAwarded: 0,
        multiplier: 1,
        side: null,
        reason: 'Battle clock expired; finalized battle cannot accept late gifts.',
        battle,
      };
    }

    let targetSide: RoomMatchParticipation | null = null;
    if (battle.challenger.roomId === params.roomId) {
      targetSide = battle.challenger;
    } else if (battle.defender.roomId === params.roomId) {
      targetSide = battle.defender;
    }

    if (!targetSide) {
      return {
        accepted: false,
        duplicate: false,
        pointsAwarded: 0,
        multiplier: 1,
        side: null,
        reason: 'Room does not belong to this Cross-Room PK battle.',
        battle,
      };
    }

    const safeCoins = Math.floor(Number(params.coins));
    if (!Number.isFinite(safeCoins) || safeCoins < 1) {
      throw new Error('Gift coin amount must be at least 1.');
    }

    const strategy = BATTLE_MODE_STRATEGIES[battle.mode];
    const remainingSec =
      battle.endsAtMs !== null ? Math.max(0, Math.ceil((battle.endsAtMs - nowMs) / 1000)) : 999;
    const isSurge = remainingSec > 0 && remainingSec <= strategy.surgeLastSec;
    const multiplier = isSurge ? strategy.surgeMultiplier : 1;
    const pointsAwarded = safeCoins * strategy.scorePerCoin * multiplier;

    targetSide.score += pointsAwarded;
    targetSide.giftEventsCount += 1;
    targetSide.topContributorUsername = params.senderUsername;
    battle.processedEventIds.push(cleanEventId);

    this.emit('BattleScoreUpdated', battle.id, params.senderUsername, {
      eventId: cleanEventId,
      roomId: params.roomId,
      side: targetSide.side,
      pointsAwarded,
      multiplier,
      scores: { A: battle.challenger.score, B: battle.defender.score },
    });

    return {
      accepted: true,
      duplicate: false,
      pointsAwarded,
      multiplier,
      side: targetSide.side,
      battle,
    };
  }

  completeBattle(battleId: string, actorUsername: string, nowMs = Date.now()): CrossRoomPkBattle {
    const battle = this.battles.get(battleId);
    if (!battle) throw new Error('PK battle not found.');
    if (battle.state === 'COMPLETED') {
      return battle;
    }
    battle.state = 'COMPLETED';
    battle.completedAtMs = nowMs;
    if (battle.challenger.score > battle.defender.score) {
      battle.winnerSide = 'A';
    } else if (battle.defender.score > battle.challenger.score) {
      battle.winnerSide = 'B';
    } else {
      battle.winnerSide = 'DRAW';
    }

    const roomA = this.rooms.get(battle.challenger.roomId);
    const roomB = this.rooms.get(battle.defender.roomId);
    if (roomA && roomA.activeBattleId === battle.id) roomA.activeBattleId = null;
    if (roomB && roomB.activeBattleId === battle.id) roomB.activeBattleId = null;

    this.emit('BattleCompleted', battle.id, actorUsername, {
      winnerSide: battle.winnerSide,
      finalScores: { A: battle.challenger.score, B: battle.defender.score },
    });
    return battle;
  }

  getAuditEvents(limit = 50): DomainAuditEvent[] {
    return this.events.slice(0, Math.max(1, Math.min(200, limit)));
  }
}

export const liveEngine = new LiveAndBattleEngine();

import { registerStore } from './jsonStore.ts';
registerStore({
  name: 'live-engine',
  dump: () => ({
    rooms: Array.from((liveEngine as any).rooms.entries()),
    battles: Array.from((liveEngine as any).battles.entries()),
    events: (liveEngine as any).events,
  }),
  restore: (d: any) => {
    if (d?.rooms) (liveEngine as any).rooms = new Map(d.rooms);
    if (d?.battles) (liveEngine as any).battles = new Map(d.battles);
    if (Array.isArray(d?.events)) (liveEngine as any).events = d.events;
    return true;
  },
});

// Postgres hydration: merge durable app_live_rooms/app_battles rows into the
// engine maps after JSON restore (pg rows win per-id; JSON-only rooms kept).
import { isPgEnabled, pgStore } from './pgStore.ts';
if (isPgEnabled()) {
  void (async () => {
    try {
      const [rooms, battles] = await Promise.all([pgStore.listLiveRooms(), pgStore.listBattles()]);
      const eng = liveEngine as any;
      for (const r of rooms) if (r?.id) eng.rooms.set(r.id, r);
      for (const b of battles) if (b?.id) eng.battles.set(b.id, b);
    } catch {
      /* pg unavailable â€” JSON state remains */
    }
  })();
}

