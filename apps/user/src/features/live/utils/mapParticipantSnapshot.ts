import type { LiveParticipant, LiveParticipantRole } from '../types/live.types'
import type { LiveParticipantSnapshotPayload } from '../hooks/useLiveSocket'

const VALID_ROLES: ReadonlySet<LiveParticipantRole> = new Set(['host', 'guest', 'co-host', 'moderator'])

export function mapSnapshotEntry(entry: any): LiveParticipant | null {
  if (entry === null || entry === undefined || typeof entry !== 'object') return null
  if (typeof entry.publicId !== 'string' || entry.publicId === '') return null
  if (typeof entry.userId !== 'string' || entry.userId === '') return null
  if (!VALID_ROLES.has(entry.role)) return null
  if (entry.mediaState !== null && (
    typeof entry.mediaState !== 'object' ||
    entry.mediaState === null ||
    typeof entry.mediaState.video !== 'boolean' ||
    typeof entry.mediaState.audio !== 'boolean'
  )) return null
  if (typeof entry.state !== 'string' || entry.state === '') return null
  if (typeof entry.isHost !== 'boolean') return null
  return {
    id: entry.publicId,
    publicId: entry.publicId,
    userId: entry.userId,
    userPublicId: typeof entry.userPublicId === 'string' ? entry.userPublicId : null,
    user: entry.user && typeof entry.user.id === 'string' ? entry.user : null,
    role: entry.role,
    mediaState: entry.mediaState,
    state: entry.state,
    joinedAt: entry.joinedAt ?? null,
    leftAt: null,
    isHost: entry.isHost,
  }
}

export interface SnapshotApplicationResult {
  applied: boolean
  participants: LiveParticipant[]
  capacity: number | null
}

export function applySnapshot(
  payload: LiveParticipantSnapshotPayload | null | undefined,
  snapshotApplied: boolean,
  setParticipants: (participants: LiveParticipant[]) => void,
  setCapacity: (capacity: number) => void
): SnapshotApplicationResult {
  if (!payload || typeof payload !== 'object') return { applied: false, participants: [], capacity: null }
  if (!Array.isArray(payload.participants)) return { applied: false, participants: [], capacity: null }
  if (snapshotApplied) return { applied: false, participants: [], capacity: null }

  const mapped: LiveParticipant[] = []
  const seen = new Set<string>()
  for (const entry of payload.participants) {
    const participant = mapSnapshotEntry(entry)
    if (!participant) continue
    if (seen.has(participant.publicId)) continue
    seen.add(participant.publicId)
    mapped.push(participant)
  }

  setParticipants(mapped)
  const capacity = typeof payload.maxVideoParticipants === 'number' ? payload.maxVideoParticipants : null
  if (capacity !== null) {
    setCapacity(capacity)
  }

  return { applied: true, participants: mapped, capacity }
}
