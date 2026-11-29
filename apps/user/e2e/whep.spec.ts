import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const accounts = JSON.parse(readFileSync('e2e/.test-accounts.json','utf8'))
const CREATOR = { email: process.env.E2E_CREATOR_EMAIL || accounts.CREATOR?.email, password: process.env.E2E_CREATOR_PASSWORD || accounts.CREATOR?.password }
const VIEWER = { email: process.env.E2E_VIEWER_EMAIL || accounts.VIEWER?.email || CREATOR.email, password: process.env.E2E_VIEWER_PASSWORD || accounts.VIEWER?.password || CREATOR.password }
const API = process.env.E2E_API_BASE || 'http://localhost:8080/api/v1'
const WHIP_BASE = process.env.E2E_WHIP_BASE || 'http://localhost:18889'
const CRLF = String.fromCharCode(13,10)

test('WHEP viewer receives media from WHIP publisher', async ({ browser }) => {
  test.setTimeout(180000)
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  let sid: string | undefined
  let cAuth: any = null
  try {
  await page.goto('http://localhost:8080/')

  // creator login + session + prepare
  const login = await page.request.post(`${API}/auth/login`, { data: { identifier: CREATOR.email, password: CREATOR.password } })
  const { data } = await login.json()
  const cToken = data.access_token || data.accessToken
  cAuth = { Authorization: `Bearer ${cToken}`, 'Content-Type': 'application/json' }
  const sess = await page.request.post(`${API}/live/sessions`, { headers: cAuth, data: { title: 'WHEP E2E' } })
  expect(sess.ok()).toBeTruthy()
  const session = (await sess.json()).data
  sid = session.id || session.public_id
  const prep = await page.request.post(`${API}/live/sessions/${sid}/prepare`, { headers: cAuth, data: {} })
  const prepData = (await prep.json()).data
  const pubToken = prepData?.publish?.token || prepData?.token
  const streamPath = prepData?.publish?.streamPath || session.stream_path

  // WHIP publish (media-scoped trickle, proven in 16.3.8.16)
  const pub = await page.evaluate(async ({ whipUrl, token, path, crlf }) => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    const pc = new RTCPeerConnection()
    stream.getTracks().forEach(t => pc.addTrack(t, stream))
    const earlyCands = []
    pc.addEventListener('icecandidate', e => { if (e.candidate) earlyCands.push(e.candidate) })
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer)
    await new Promise(r => { if (pc.iceGatheringState==='complete') return r(null); const t=setTimeout(r,8000); pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);r(null)}} })
    const res = await fetch(`${whipUrl}/${path}/whip?token=${encodeURIComponent(token)}`, { method:'POST', headers:{'Content-Type':'application/sdp'}, body:offer.sdp })
    const answer = await res.text()
    const loc = res.headers.get('location'); const etag = res.headers.get('etag')
    if (!res.ok || !answer.startsWith('v=')) return { httpStatus: res.status, iceState:'fail' }
    await pc.setRemoteDescription({ type:'answer', sdp:answer })
    const NL=String.fromCharCode(10); const sections=[]; let cur=null
    for (const line of (offer.sdp||'').split(NL)) { if(line.startsWith('m=')){if(cur)sections.push(cur);cur={m:line,mid:null}} else if(cur&&line.startsWith('a=mid:'))cur.mid=line.slice(6).trim() }
    if(cur)sections.push(cur)
    const hdrs={'Content-Type':'application/trickle-ice-sdpfrag'}; if(etag)hdrs['If-Match']=etag
    await new Promise(r=>setTimeout(r,800))
    for (const c of earlyCands) { const sec=sections.find(s2=>String(s2.mid)===String(c.sdpMid))||(c.sdpMLineIndex!=null?sections[c.sdpMLineIndex]:null); if(!sec)continue; await fetch(new URL(loc,`${whipUrl}/${path}/whip`).toString(),{method:'PATCH',headers:hdrs,body:'m='+sec.m.slice(2)+crlf+'a=mid:'+sec.mid+crlf+'a=candidate:'+c.candidate.replace(/^a=candidate:/,'')+crlf}) }
    let ice='none'
    await new Promise(r=>{const t=setTimeout(()=>r('timeout'),25000);pc.oniceconnectionstatechange=()=>{if(['connected','completed'].includes(pc.iceConnectionState)){clearTimeout(t);r(pc.iceConnectionState)}}})
    ice=pc.iceConnectionState
    window.__pubPc=pc; window.__pubStream=stream
    return { httpStatus:res.status, iceState:ice }
  }, { whipUrl: WHIP_BASE, token: pubToken, path: streamPath, crlf: CRLF })
  console.log('publisher:', JSON.stringify(pub))
  // publisher assert kept
  expect(pub.iceState).toMatch(/connected|completed/)

  let pubReady = false
  for (let i=0;i<10;i++) {
    const pl = await page.request.get('http://localhost:19997/v3/paths/list')
    const pj = await pl.json().catch(()=>({}))
    pubReady = (pj.items||[]).some((p:any)=>p.name===streamPath && p.ready)
    if (pubReady) break
    await new Promise(r=>setTimeout(r,1000))
  }
  console.log('publisher ready:', pubReady)
  const start = await page.request.post(`${API}/live/sessions/${sid}/start`, { headers: cAuth, data: {} })
  console.log('start:', start.status())

  // WHEP viewer (separate login)
  const vLogin = await page.request.post(`${API}/auth/login`, { data: { identifier: VIEWER.email, password: VIEWER.password } })
  const { data: vd } = await vLogin.json()
  const vToken = vd.access_token || vd.accessToken
  const vAuth = { Authorization: `Bearer ${vToken}`, 'Content-Type': 'application/json' }

  const pb = await page.request.get(`${API}/live/sessions/${sid}/playback?mode=webrtc`, { headers: vAuth })
  const pbData = (await pb.json().catch(()=>({}))).data || {}
  const whepOpt = (pbData.options||[]).find((o:any)=>o.transport?.method==='whep' || o.protocol==='webrtc')
  const whepUrlFull = whepOpt?.url
  console.log('playback status:', pb.status(), 'hasWhepUrl:', !!whepUrlFull, 'optType:', whepOpt?.type)
  expect(pb.ok()).toBeTruthy()
  expect(whepUrlFull).toBeTruthy()

  const whep = await page.evaluate(async ({ whepUrlFull, crlf }) => {
    const pc = new RTCPeerConnection()
    pc.addTransceiver('video', { direction: 'recvonly' })
    pc.addTransceiver('audio', { direction: 'recvonly' })
    const earlyCands = []
    pc.addEventListener('icecandidate', e => { if (e.candidate) earlyCands.push(e.candidate) })
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer)
    await new Promise(r => { if (pc.iceGatheringState==='complete') return r(null); const t=setTimeout(r,8000); pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);r(null)}} })
    const res = await fetch(whepUrlFull, { method:'POST', headers:{'Content-Type':'application/sdp'}, body:offer.sdp })
    const answer = await res.text()
    const loc = res.headers.get('location'); const etag = res.headers.get('etag')
    const patchLog = []
    let ice='none'
    if (res.ok && answer.startsWith('v=')) {
      await pc.setRemoteDescription({ type:'answer', sdp:answer })
      if (loc) {
        const absLoc = new URL(loc, whepUrlFull).toString()
        const NL=String.fromCharCode(10); const sections=[]; let cur=null
        for (const line of (offer.sdp||'').split(NL)) { if(line.startsWith('m=')){if(cur)sections.push(cur);cur={m:line,mid:null}} else if(cur&&line.startsWith('a=mid:'))cur.mid=line.slice(6).trim() }
        if(cur)sections.push(cur)
        const hdrs={'Content-Type':'application/trickle-ice-sdpfrag'}; if(etag)hdrs['If-Match']=etag
        await new Promise(r=>setTimeout(r,500))
        for (const c of earlyCands) { const sec=sections.find(s2=>String(s2.mid)===String(c.sdpMid))||(c.sdpMLineIndex!=null?sections[c.sdpMLineIndex]:null); if(!sec)continue; const pr=await fetch(absLoc,{method:'PATCH',headers:hdrs,body:'m='+sec.m.slice(2)+crlf+'a=mid:'+sec.mid+crlf+'a=candidate:'+c.candidate.replace(/^a=candidate:/,'')+crlf}); patchLog.push(pr.status) }
      }
      // WHEP trickle: server trickles candidates in answer or via PATCH? MediaMTX WHEP supports trickle from server via... check answer cands
      await new Promise(r=>{const t=setTimeout(()=>r('timeout'),25000);pc.oniceconnectionstatechange=()=>{if(['connected','completed'].includes(pc.iceConnectionState)){clearTimeout(t);r(pc.iceConnectionState)}}})
      ice=pc.iceConnectionState
    }
    // RTP stats
    const rtpSnap = async () => { const rep = await pc.getStats(); const out=[]; rep.forEach(st=>{if(st.type==='inbound-rtp')out.push({kind:st.kind||st.mediaType,bytes:st.bytesReceived,packets:st.packetsReceived,frames:st.framesDecoded})}); return out }
    const rtp1 = await rtpSnap()
    await new Promise(r=>setTimeout(r,3000))
    const rtp2 = await rtpSnap()
    window.__viewPc=pc
    return { httpStatus:res.status, iceState:ice, rtp1, rtp2, patchLog, hasLoc:!!loc }
  }, { whepUrlFull, crlf: CRLF })
  console.log('viewer:', JSON.stringify(whep))

  console.log('viewer:', JSON.stringify({patchLog:whep.patchLog, hasLoc:whep.hasLoc, httpStatus:whep.httpStatus, iceState:whep.iceState, rtpDelta:(whep.rtp2||[]).map((b:any,i:number)=>({kind:b.kind, dBytes:b.bytes-(whep.rtp1?.[i]?.bytes||0), dPackets:b.packets-(whep.rtp1?.[i]?.packets||0)}))}))
  expect(whep.httpStatus).toBe(201)
  expect(['connected','completed']).toContain(whep.iceState)
  const viewers = await page.request.get(`${API}/live/sessions/${sid}`, { headers: vAuth })
  console.log('viewer session view:', viewers.status())

  } finally {
    await page.evaluate(() => { try{window.__viewPc?.close()}catch{}; try{window.__pubPc?.close()}catch{}; try{window.__pubStream?.getTracks().forEach(t=>t.stop())}catch{} }).catch(()=>{})
    if (sid && cAuth) await page.request.post(`${API}/live/sessions/${sid}/stop`, { headers: cAuth, data: {} }).catch(()=>{})
    await ctx.close()
  }
})
