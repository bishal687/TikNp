import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/features/live/pages/LiveRoomPage.tsx', import.meta.url), 'utf8')

function section(start: string, end: string): string {
  const startIndex = source.indexOf(start)
  const endIndex = source.indexOf(end, startIndex)
  assert.ok(startIndex >= 0, `missing section start: ${start}`)
  assert.ok(endIndex > startIndex, `missing section end: ${end}`)
  return source.slice(startIndex, endIndex)
}

describe('LiveRoomPage Phase 0 auth and join lifecycle', () => {
  it('uses reactive shared auth state instead of reading a localStorage token', () => {
    assert.match(source, /const \{ token, user, isLoading: authLoading \} = useAuth\(\)/)
    assert.match(source, /const currentUserId = user\?\.id \|\| ''/)
    assert.match(source, /if \(!tokenRef\.current\)/)
    assert.doesNotMatch(source, /localStorage\.getItem\(['"]tiknp_access_token['"]\)/)
    assert.doesNotMatch(source, /decodeJwtPayload/)
  })

  it('leaves joining out of the initial fetch and detects a later transition into LIVE', () => {
    const initialFetch = section('const pb = await liveApi.playback', 'const hb = setInterval')
    assert.doesNotMatch(initialFetch, /joinViewer\(/)

    assert.match(source, /const enteredLive = isLiveStatus\(status\) && !isLiveStatus\(previousSessionStatusRef\.current\)/)
    assert.match(source, /if \(enteredLive\) liveTransitionPendingRef\.current = true/)
    assert.match(source, /liveTransitionPendingRef\.current = false\s+void joinViewer\(/)
  })

  it('claims a join before the async boundary so duplicate effects cannot join twice', () => {
    const join = section('const joinViewer = useCallback', 'const leaveViewer = useCallback')
    assert.match(join, /joinedRef\.current \|\| joiningRef\.current/)
    assert.ok(join.indexOf('joiningRef.current = true') < join.indexOf('await liveApi.join'))
    assert.match(join, /attempt === joinAttemptRef\.current/)
    assert.match(join, /!sessionEndedRef\.current/)
    assert.match(join, /currentUserIdRef\.current === joinUserId/)
  })

  it('cleans up viewer playback and membership on terminal session states', () => {
    const lifecycle = section('if (isTerminalLiveStatus(status))', 'if (authLoading || !isLiveStatus(status)')
    assert.match(lifecycle, /sessionEndedRef\.current = true/)
    assert.match(lifecycle, /joinAttemptRef\.current \+= 1/)
    assert.match(lifecycle, /void leaveViewer\(true\)/)
    assert.match(lifecycle, /stopPlayback\(\)/)
    assert.match(source, /if \(sessionEndedRef\.current \|\| playerRef\.current !== player\)/)
  })

  it('does not capture the initial token for heartbeat or visibility rejoins', () => {
    assert.doesNotMatch(source, /const hasToken/)
    assert.match(source, /joinedRef\.current && tokenRef\.current/)
    assert.match(source, /!joiningRef\.current && tokenRef\.current/)
  })
})
