import type { LiveParticipant, LiveParticipantRole } from '../types/live.types'

export const CAN_MANAGE_ROLES: LiveParticipantRole[] = ['host', 'co-host', 'moderator']

export function participantPublicId(participant: LiveParticipant): string {
  return participant.userPublicId || participant.user?.id || participant.userId
}

/**
 * True when the current user is a host, co-host, or moderator in the session.
 * These roles may manage participants (invite, remove, change roles, change
 * other participants' media state) per the backend authorization contract.
 */
export function canManage(participants: LiveParticipant[], currentUserId: string): boolean {
  return participants.some(
    (p) => participantPublicId(p) === currentUserId && CAN_MANAGE_ROLES.includes(p.role),
  )
}

/**
 * True when the current user is the session host (role === 'host').
 */
export function isHost(participants: LiveParticipant[], currentUserId: string): boolean {
  return participants.some((p) => participantPublicId(p) === currentUserId && p.role === 'host')
}

/**
 * Invite uses the same manager authorization as other participant management.
 */
export function canInvite(participants: LiveParticipant[], currentUserId: string): boolean {
  return canManage(participants, currentUserId)
}

/**
 * True when the current user may toggle the target participant's media state.
 * The target's owner may toggle their own media; managers may toggle any
 * participant's media. Guests may only toggle their own.
 */
export function canToggleMedia(
  participants: LiveParticipant[],
  currentUserId: string,
  targetUserId: string,
): boolean {
  const isSelf = currentUserId === targetUserId && participants.some((p) => participantPublicId(p) === currentUserId)
  if (isSelf) return true
  return canManage(participants, currentUserId)
}

export interface RemoveParticipantParams {
  sessionId: string
  removeParticipant: (sessionId: string, participantId: string) => Promise<{ ok: boolean }>
  onConfirmed?: () => void
  onError?: (participantId: string, error: unknown) => void
}

/**
 * Creates a removal handler that sends the removal to the backend via the
 * provided API function and tracks in-flight requests per participant to
 * prevent duplicate requests while one is pending.
 *
 * Shared context is NOT mutated here: the authoritative backend emits
 * `participant:left` to the participant room after a successful removal, and
 * LiveRoomPage maps that socket event to `context.removeParticipant`.
 */
export function createRemoveParticipantHandler(params: RemoveParticipantParams) {
  const { sessionId, removeParticipant, onConfirmed, onError } = params
  const pending = new Set<string>()

  return async (participantId: string): Promise<void> => {
    if (pending.has(participantId)) return
    pending.add(participantId)
    try {
      await removeParticipant(sessionId, participantId)
      onConfirmed?.()
    } catch (err) {
      onError?.(participantId, err)
    } finally {
      pending.delete(participantId)
    }
  }
}

export interface UpdateMediaStateParams {
  sessionId: string
  updateParticipant: (
    sessionId: string,
    participantId: string,
    body: { mediaState: { video?: boolean; audio?: boolean } },
  ) => Promise<LiveParticipant>
  onConfirmed?: () => void
  onError?: (
    participantId: string,
    mediaState: { video?: boolean; audio?: boolean },
    error: unknown,
  ) => void
}

/**
 * Creates a media-state update handler that sends the change to the backend via
 * the provided API function and tracks in-flight requests per participant to
 * prevent duplicate requests while one is pending.
 *
 * Shared context is NOT mutated here: the authoritative backend emits
 * `participant:media-state` to the participant room after a successful update,
 * and LiveRoomPage maps that socket event to `context.upsertParticipant`.
 */
export function createUpdateMediaStateHandler(params: UpdateMediaStateParams) {
  const { sessionId, updateParticipant, onConfirmed, onError } = params
  const pending = new Set<string>()

  return async (
    participantId: string,
    mediaState: { video?: boolean; audio?: boolean },
  ): Promise<void> => {
    if (pending.has(participantId)) return
    pending.add(participantId)
    try {
      await updateParticipant(sessionId, participantId, { mediaState })
      onConfirmed?.()
    } catch (err) {
      onError?.(participantId, mediaState, err)
    } finally {
      pending.delete(participantId)
    }
  }
}

/**
 * Applies a partial media-state patch to an existing participant, merging with
 * the participant's current media state. Returns null when the participant is
 * not present (e.g. the socket event arrived before the snapshot).
 */
export function applyMediaStatePatch(
  participants: LiveParticipant[],
  participantId: string,
  patch: { video?: boolean; audio?: boolean },
): LiveParticipant | null {
  const existing = participants.find((p) => p.publicId === participantId)
  if (!existing) return null
  const current = existing.mediaState ?? { video: true, audio: true }
  return {
    ...existing,
    mediaState: { ...current, ...patch },
  }
}

export function applyRolePatch(
  participants: LiveParticipant[],
  participantId: string,
  role: LiveParticipantRole,
): LiveParticipant | null {
  const existing = participants.find((p) => p.publicId === participantId)
  if (!existing) return null
  return { ...existing, role }
}

export interface InviteParticipantParams {
  sessionId: string
  addParticipant: (
    sessionId: string,
    body: { userId: string; role?: LiveParticipantRole },
  ) => Promise<LiveParticipant>
  onConfirmed?: (userId: string) => void
  onError?: (userId: string, error: unknown) => void
}

/**
 * Creates an invitation handler that sends the add-participant request to the
 * backend via the provided API function and tracks in-flight requests per
 * target user to prevent duplicate submissions while one is pending.
 *
 * Shared context is NOT mutated here: on backend success the participant is
 * added authoritatively and announced via `participant:joined`, which
 * LiveRoomPage already maps to `context.upsertParticipant`.
 */
export function createInviteParticipantHandler(params: InviteParticipantParams) {
  const { sessionId, addParticipant, onConfirmed, onError } = params
  const pending = new Set<string>()

  return async (userId: string): Promise<void> => {
    if (pending.has(userId)) return
    pending.add(userId)
    try {
      await addParticipant(sessionId, { userId, role: 'guest' })
      onConfirmed?.(userId)
    } catch (err) {
      onError?.(userId, err)
    } finally {
      pending.delete(userId)
    }
  }
}

export interface UpdateParticipantRoleParams {
  sessionId: string
  updateParticipant: (
    sessionId: string,
    participantId: string,
    body: { role?: LiveParticipantRole; mediaState?: { video?: boolean; audio?: boolean } },
  ) => Promise<LiveParticipant>
  onConfirmed?: (participantId: string) => void
  onError?: (participantId: string, error: unknown) => void
}

/**
 * Creates a role-change handler that sends the role update to the backend via
 * the provided API function and tracks in-flight requests per participant to
 * prevent duplicate submissions while one is pending.
 *
 * Shared context is NOT mutated here: on backend success the participant's role
 * is updated authoritatively and announced via `participant:role-changed`,
 * which LiveRoomPage maps to `context.upsertParticipant`.
 */
export function createUpdateParticipantRoleHandler(params: UpdateParticipantRoleParams) {
  const { sessionId, updateParticipant, onConfirmed, onError } = params
  const pending = new Set<string>()

  return async (participantId: string, role: LiveParticipantRole): Promise<void> => {
    if (pending.has(participantId)) return
    pending.add(participantId)
    try {
      await updateParticipant(sessionId, participantId, { role })
      onConfirmed?.(participantId)
    } catch (err) {
      onError?.(participantId, err)
    } finally {
      pending.delete(participantId)
    }
  }
}

