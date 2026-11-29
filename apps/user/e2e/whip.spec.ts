import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const accounts = JSON.parse(readFileSync('e2e/.test-accounts.json','utf8'))
const CREATOR = { email: process.env.E2E_CREATOR_EMAIL || accounts.CREATOR?.email, password: process.env.E2E_CREATOR_PASSWORD || accounts.CREATOR?.password }
const API = process.env.E2E_API_BASE || 'http://localhost:8080/api/v1'
const WHIP_BASE = process.env.E2E_WHIP_BASE || 'http://localhost:18889'
const CRLF = String.fromCharCode(13,10)

test('WHIP publish -> MediaMTX publisher -> backend LIVE', async ({ browser }) => {
  test.setTimeout(120000)
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  page.on('console', m => { const t=m.text(); if(!/token|jwt|secret|authorization/i.test(t)) console.log('[browser]', t.slice(0,200)) })
  await page.goto('http://localhost:8080/')
  const login = await page.request.post(`${API}/auth/login`, { data: { identifier: CREATOR.email, password: CREATOR.password } })
  expect(login.ok()).toBeTruthy()
  const { data } = await login.json()
  const token = data.access_token || data.accessToken
  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

  let sid = process.env.E2E_SESSION_ID, session: any = {}
  if (!sid) {
    const sess = await page.request.post(`${API}/live/sessions`, { headers: auth, data: { title: 'WHIP E2E' } })
    expect(sess.ok()).toBeTruthy()
    session = (await sess.json()).data
    sid = session.id || session.public_id
  }

  const prep = await page.request.post(`${API}/live/sessions/${sid}/prepare`, { headers: auth, data: {} })
  expect(prep.ok()).toBeTruthy()
  const prepData = (await prep.json()).data
  const publishToken = prepData?.publish?.token || prepData?.token
  const streamPath = prepData?.publish?.streamPath || session.stream_path
  expect(publishToken).toBeTruthy()

  const result = await page.evaluate(async ({ whipUrl, token, path, crlf }) => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    const pc = new RTCPeerConnection()
    stream.getTracks().forEach(t => pc.addTrack(t, stream))
    const earlyCands = []
    pc.addEventListener('icecandidate', e => { if (e.candidate) earlyCands.push(e.candidate) })
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    await new Promise(r => { if (pc.iceGatheringState === 'complete') return r(null); const t=setTimeout(r,8000); pc.onicegatheringstatechange=()=>{ if(pc.iceGatheringState==='complete'){clearTimeout(t);r(null)} } })
    const states = []
    const statsDump = []
    const NL = String.fromCharCode(10)
    const candLines = (sdp) => (sdp||'').split(NL).filter(l=>l.indexOf('a=candidate')===0).map(l=>{const m=l.match(/candidate:\S+ \d+ \w+ \d+ (\S+) \d+ typ (\w+)/);return m?{addr:m[1].indexOf('.local')>=0?'mDNS':m[1],typ:m[2]}:null}).filter(Boolean)
    const offerCands = candLines(offer.sdp)
    pc.oniceconnectionstatechange = () => states.push(pc.iceConnectionState)
    const res = await fetch(`${whipUrl}/${path}/whip?token=${encodeURIComponent(token)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: offer.sdp,
    })
    const answerSdp = await res.text()
    const answerCands = candLines(answerSdp)
    const loc = res.headers.get('location')
    const etag = res.headers.get('etag')
    let iceState = 'none'
    const patchLog = []
    if (res.ok && answerSdp.startsWith('v=')) {
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })
      if (loc) {
        const absLoc = new URL(loc, `${whipUrl}/${path}/whip`).toString()
        const cands = earlyCands.slice()
        await new Promise(r => setTimeout(r, 800))
        const hdrs = { 'Content-Type': 'application/trickle-ice-sdpfrag' }
        if (etag) hdrs['If-Match'] = etag
        // parse offer media sections: mid -> {mLine, mid}
        const NL = String.fromCharCode(10)
        const sections = []
        let cur = null
        for (const line of (offer.sdp||'').split(NL)) {
          if (line.startsWith('m=')) { if (cur) sections.push(cur); cur = { m: line, mid: null } }
          else if (cur && line.startsWith('a=mid:')) cur.mid = line.slice(6).trim()
        }
        if (cur) sections.push(cur)
        const fragFor = (cand) => {
          const mid = cand.sdpMid != null ? String(cand.sdpMid) : null
          const idx = cand.sdpMLineIndex
          const sec = sections.find(s2 => s2.mid === mid) || (idx != null ? sections[idx] : null)
          if (!sec || !sec.mid) return null
          return 'm=' + sec.m.slice(2) + crlf + 'a=mid:' + sec.mid + crlf + 'a=candidate:' + cand.candidate.replace(/^a=candidate:/,'') + crlf
        }
        let okCount = 0
        for (const c of cands) {
          const frag = fragFor(c)
          if (!frag) { patchLog.push('nomap:' + (c.sdpMid ?? c.sdpMLineIndex)); continue }
          const pr = await fetch(absLoc, { method: 'PATCH', headers: hdrs, body: frag })
          patchLog.push(pr.status); if (pr.status === 204 || pr.status === 200) okCount++
        }
        // end-of-candidates per media section that received candidates
        const midsUsed = new Set(cands.map(c => fragFor(c) ? (c.sdpMid ?? sections[c.sdpMLineIndex]?.mid) : null).filter(Boolean))
        for (const mid of midsUsed) {
          const sec = sections.find(s2 => String(s2.mid) === String(mid))
          if (sec) await fetch(absLoc, { method: 'PATCH', headers: hdrs, body: 'm=' + sec.m.slice(2) + crlf + 'a=mid:' + sec.mid + crlf + 'a=end-of-candidates' + crlf })
        }
        patchLog.push('cands:' + cands.length + ' ok:' + okCount)
      }
      await new Promise(r => {
        const t = setTimeout(() => r('timeout'), 25000)
        pc.oniceconnectionstatechange = () => { states.push(pc.iceConnectionState); if (['connected','completed'].includes(pc.iceConnectionState)) { clearTimeout(t); r(pc.iceConnectionState) } }
      })
      iceState = pc.iceConnectionState
      try {
        const rep = await pc.getStats()
        const cands2 = {}; const pairs = []
        rep.forEach(st => { if (st.type==='local-candidate'||st.type==='remote-candidate') cands2[st.id]={t:st.candidateType,proto:st.protocol,addr:st.address?String(st.address).split('.').slice(0,3).join('.')+'.x':st.address,port:st.port}; if (st.type==='candidate-pair') pairs.push({state:st.state,nominated:st.nominated,bS:st.bytesSent,bR:st.bytesReceived}) })
        statsDump.push({pairs, cands: cands2})
      } catch(e) { statsDump.push({err:String(e)}) }
    }
    window.__whipPc = pc; window.__whipStream = stream
    return { httpStatus: res.status, iceState, states, patchLog, hasLoc: !!loc, offerCands, answerCands, ufrag: /a=ice-ufrag/.test(offer.sdp), pwd: /a=ice-pwd/.test(offer.sdp), stats: statsDump }
  }, { whipUrl: WHIP_BASE, token: publishToken, path: streamPath, crlf: CRLF })
  console.log('WHIP result:', JSON.stringify(result))
  expect(result.httpStatus).toBe(201)
  expect(['connected','completed']).toContain(result.iceState)

  // poll MediaMTX for publisher while pc is still open (bounded)
  let hasPublisher = false
  for (let i=0;i<10;i++) {
    const paths = await page.request.get('http://localhost:19997/v3/paths/list')
    const pj = await paths.json().catch(()=>({}))
    hasPublisher = (pj.items||[]).some((p:any)=>p.name===streamPath && p.ready)
    if (hasPublisher) break
    await new Promise(r=>setTimeout(r,1000))
  }
  console.log('MediaMTX publisher:', hasPublisher)

  const start = await page.request.post(`${API}/live/sessions/${sid}/start`, { headers: auth, data: {} })
  const startData = await start.json().catch(()=>({}))
  console.log('start:', start.status(), JSON.stringify(startData?.data?.status || startData?.message))

  const sessGet = await page.request.get(`${API}/live/sessions/${sid}`, { headers: auth })
  const sessState = await sessGet.json().catch(()=>({}))
  console.log('session status:', sessState?.data?.status)

  // now teardown
  await page.evaluate(() => { try{window.__whipPc?.close()}catch{}; try{window.__whipStream?.getTracks().forEach(t=>t.stop())}catch{} })
  await page.request.post(`${API}/live/sessions/${sid}/stop`, { headers: auth, data: {} }).catch(()=>{})
  await ctx.close()
})
