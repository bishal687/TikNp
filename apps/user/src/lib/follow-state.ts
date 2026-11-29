export type FollowState = 'following' | 'requested' | 'not-following' | 'unknown'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function parseFollowState(value: unknown): FollowState {
  if (!isRecord(value)) return 'unknown'

  const status = typeof value.status === 'string' ? value.status.toLowerCase() : null
  if (
    value.requested === true
    || value.is_requested === true
    || status === 'pending'
    || status === 'requested'
  ) {
    return 'requested'
  }

  const followingFlag = [value.is_following, value.isFollowing, value.following]
    .find((item): item is boolean => typeof item === 'boolean')
  if (typeof followingFlag === 'boolean') return followingFlag ? 'following' : 'not-following'

  if (status === 'accepted' || status === 'following' || status === 'followed') return 'following'
  if (
    status === 'not_following'
    || status === 'not-following'
    || status === 'unfollowed'
    || status === 'none'
    || status === 'rejected'
    || status === 'declined'
    || status === 'cancelled'
    || (Object.prototype.hasOwnProperty.call(value, 'status') && value.status === null)
  ) {
    return 'not-following'
  }

  return 'unknown'
}
