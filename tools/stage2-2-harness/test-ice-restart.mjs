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
let apiBase = null
let resourceUrl = null
let resourceToken = null

try {
  const login = await loginWithEnvironment('HOST')
  bearer = login.data.access_token
  apiBase = login.apiBase
  const created = await api('POST', '/live/sessions', { title: 'legacy ICE restart smoke test' }, bearer, { apiBase })
  if (!created.ok || !created.json?.data?.id) throw new HarnessFailure('session_create_failed', 'session')
  sessionId = created.json.data.id

  const prepared = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/prepare`, undefined, bearer, { apiBase })
  const publish = prepared.json?.data?.publish
  if (!prepared.ok || !publish?.whipUrl || !publish?.token) throw new HarnessFailure('session_prepare_failed', 'prepare')

  const publishUrl = new URL(publish.whipUrl)
  publishUrl.searchParams.set('token', publish.token)
  const response = await fetch(publishUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: OFFER,
  })
  const location = response.headers.get('Location')
  const etag = response.headers.get('ETag')
  const answerBytes = (await response.text()).length
  console.log('WHIP status:', response.status, 'answer bytes:', answerBytes)
  if (!response.ok || !location) throw new HarnessFailure('whip_offer_rejected', 'whip')

  const located = new URL(location, 'http://localhost:8889/')
  resourceToken = located.searchParams.get('token')
  located.searchParams.delete('token')
  resourceUrl = located.toString()

  const restartOffer = OFFER
    .replaceAll('a=ice-ufrag:test', 'a=ice-ufrag:test2')
    .replaceAll('a=ice-pwd:test123456789012', 'a=ice-pwd:test1234567890123')
  const headers = { 'Content-Type': 'application/trickle-ice-sdpfrag' }
  if (etag) headers['If-Match'] = etag
  if (resourceToken) headers.Authorization = `Bearer ${resourceToken}`
  const patched = await fetch(resourceUrl, { method: 'PATCH', headers, body: restartOffer })
  const patchBytes = (await patched.text()).length
  console.log('PATCH status:', patched.status, 'response bytes:', patchBytes)
  if (!patched.ok) throw new HarnessFailure('ice_restart_patch_rejected', 'ice-restart')
  console.log('ICE restart smoke test passed; tokens, URLs, and SDP bodies were not logged.')
} catch (error) {
  console.error('ICE restart smoke test failed:', safeFailure(error))
  process.exitCode = 1
} finally {
  if (resourceUrl) {
    const headers = resourceToken ? { Authorization: `Bearer ${resourceToken}` } : {}
    const deleted = await fetch(resourceUrl, { method: 'DELETE', headers }).catch(() => null)
    console.log('Resource cleanup status:', deleted?.status ?? 'unavailable')
  }
  if (sessionId && bearer && apiBase) {
    await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'legacy ICE restart cleanup' }, bearer, { apiBase })
  }
}
