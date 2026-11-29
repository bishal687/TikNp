import { api, HarnessFailure } from './lib/harness-core.mjs'
import { loginWithEnvironment, safeFailure } from './lib/legacy-credentials.mjs'

const OFFER = `v=0
o=- 0 0 IN IP4 127.0.0.1
s=-
t=0 0
a=group:BUNDLE 0 1
a=msid-semantic: WMS
m=audio 9 UDP/TLS/RTP/SAVPF 111
c=IN IP4 0.0.0.0
a=rtcp:9 IN IP4 0.0.0.0
a=ice-ufrag:test
a=ice-pwd:test123456789012
a=ice-options:trickle
a=fingerprint:sha-256 00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00
a=setup:actpass
a=mid:0
a=sendonly
a=rtcp-mux
a=rtpmap:111 opus/48000/2
a=fmtp:111 minptime=10;useinbandfec=1
a=ssrc:11111111 cname:test
m=video 9 UDP/TLS/RTP/SAVPF 96
c=IN IP4 0.0.0.0
a=rtcp:9 IN IP4 0.0.0.0
a=ice-ufrag:test
a=ice-pwd:test123456789012
a=ice-options:trickle
a=fingerprint:sha-256 00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00
a=setup:actpass
a=mid:1
a=sendonly
a=rtcp-mux
a=rtpmap:96 VP8/90000
a=fmtp:96 max-fr=30;max-fs=1200
a=ssrc:22222222 cname:test
`

let sessionId = null
let bearer = null

try {
  const login = await loginWithEnvironment('HOST')
  bearer = login.data.access_token
  const created = await api('POST', '/live/sessions', { title: 'legacy WHIP smoke test' }, bearer, { apiBase: login.apiBase })
  if (!created.ok || !created.json?.data?.id) throw new HarnessFailure('session_create_failed', 'session')
  sessionId = created.json.data.id

  const prepared = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/prepare`, undefined, bearer, { apiBase: login.apiBase })
  const publish = prepared.json?.data?.publish
  if (!prepared.ok || !publish?.whipUrl || !publish?.token) throw new HarnessFailure('session_prepare_failed', 'prepare')

  const url = new URL(publish.whipUrl)
  url.searchParams.set('token', publish.token)
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: OFFER,
  })
  const answer = await response.text()
  console.log('WHIP status:', response.status)
  console.log('WHIP answer bytes:', answer.length)
  if (!response.ok || !response.headers.get('Location')) throw new HarnessFailure('whip_offer_rejected', 'whip')
  console.log('WHIP smoke test passed; credential-bearing URLs and SDP bodies were not logged.')
} catch (error) {
  console.error('WHIP smoke test failed:', safeFailure(error))
  process.exitCode = 1
} finally {
  if (sessionId && bearer) {
    const ended = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'legacy WHIP smoke cleanup' }, bearer, {
      apiBase: process.env.API_BASE || 'http://localhost:3001/api/v1',
    })
    console.log('Cleanup end status:', ended.status)
  }
}
