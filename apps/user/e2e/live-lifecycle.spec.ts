import { test, expect } from '@playwright/test'
import { io } from 'socket.io-client'
import { readFileSync } from 'node:fs'

const accounts = JSON.parse(readFileSync('e2e/.test-accounts.json','utf8'))
const CREATOR = { email: process.env.E2E_CREATOR_EMAIL || accounts.CREATOR?.email, password: process.env.E2E_CREATOR_PASSWORD || accounts.CREATOR?.password }
const VIEWER = { email: process.env.E2E_VIEWER_EMAIL || 'prodviewer1@test.local', password: process.env.E2E_VIEWER_PASSWORD || 'ProdView!23456' }
const API = process.env.E2E_API_BASE || 'http://localhost:8080/api/v1'
const WHIP_BASE = process.env.E2E_WHIP_BASE || 'http://localhost:18889'
const CRLF = String.fromCharCode(13,10)

test('viewer socket lifecycle on LIVE session', async ({ browser }) => {
  test.setTimeout(150000)
  test.skip(!!process.env.CI, 'requires local prod stack')
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  await page.goto('http://localhost:8080/')
  let sid: string | undefined, cAuth: any, vToken: string | undefined
  const sock = { current: null as any }
  try {
    const login = await page.request.post(`${API}/auth/login`, { data: { identifier: CREATOR.email, password: CREATOR.password } })
    const { data } = await login.json()
    const cToken = data.access_token || data.accessToken
    cAuth = { Authorization: `Bearer ${cToken}`, 'Content-Type': 'application/json' }
    const sess = await page.request.post(`${API}/live/sessions`, { headers: cAuth, data: { title: 'Lifecycle E2E' } })
    expect(sess.ok()).toBeTruthy()
    const session = (await sess.json()).data
    sid = session.id || session.public_id
    const prep = await page.request.post(`${API}/live/sessions/${sid}/prepare`, { headers: cAuth, data: {} })
    const prepData = (await prep.json()).data
    const pubToken = prepData?.publish?.token || prepData?.token
    const streamPath = prepData?.publish?.streamPath || session.stream_path

    // WHIP publish (media-scoped trickle — proven)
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
      let ice='none'
      if (res.ok && answer.startsWith('v=')) {
        await pc.setRemoteDescription({ type:'answer', sdp:answer })
        if (loc) {
          const absLoc = new URL(loc, `${whipUrl}/${path}/whip`).toString()
          const NL=String.fromCharCode(10); const sections=[]; let cur=null
          for (const line of (offer.sdp||'').split(NL)) { if(line.startsWith('m=')){if(cur)sections.push(cur);cur={m:line,mid:null}} else if(cur&&line.startsWith('a=mid:'))cur.mid=line.slice(6).trim() }
          if(cur)sections.push(cur)
          const hdrs={'Content-Type':'application/trickle-ice-sdpfrag'}; if(etag)hdrs['If-Match']=etag
          await new Promise(r=>setTimeout(r,500))
          for (const c of earlyCands) { const sec=sections.find(s2=>String(s2.mid)===String(c.sdpMid))||(c.sdpMLineIndex!=null?sections[c.sdpMLineIndex]:null); if(!sec)continue; await fetch(absLoc,{method:'PATCH',headers:hdrs,body:'m='+sec.m.slice(2)+crlf+'a=mid:'+sec.mid+crlf+'a=candidate:'+c.candidate.replace(/^a=candidate:/,'')+crlf}) }
        }
        await new Promise(r=>{const t=setTimeout(()=>r('timeout'),25000);pc.oniceconnectionstatechange=()=>{if(['connected','completed'].includes(pc.iceConnectionState)){clearTimeout(t);r(pc.iceConnectionState)}}})
        ice=pc.iceConnectionState
      }
      window.__pubPc=pc; window.__pubStream=stream
      return { httpStatus:res.status, iceState:ice }
    }, { whipUrl: WHIP_BASE, token: pubToken, path: streamPath, crlf: CRLF })
    console.log('publisher:', JSON.stringify(pub))
    expect(pub.iceState).toMatch(/connected|completed/)

    let ready=false
    for (let i=0;i<10;i++){ const pl=await page.request.get('http://localhost:19997/v3/paths/list'); const pj=await pl.json().catch(()=>({})); ready=(pj.items||[]).some((p:any)=>p.name===streamPath&&p.ready); if(ready)break; await new Promise(r=>setTimeout(r,1000)) }
    console.log('ready:',ready)
    const start = await page.request.post(`${API}/live/sessions/${sid}/start`, { headers: cAuth, data: {} })
    console.log('start:', start.status())
    expect(start.status()).toBe(201)

    // viewer login + socket lifecycle
    const vLogin = await page.request.post(`${API}/auth/login`, { data: { identifier: VIEWER.email, password: VIEWER.password } })
    const { data: vd } = await vLogin.json()
    vToken = vd.access_token || vd.accessToken
    const events: any[] = []
    const socket = io('http://localhost:8080/live', { auth: { token: vToken }, transports:['websocket'], reconnection:false })
    sock.current = socket
    socket.on('connect', () => events.push('connect'))
    socket.on('live.session.joined', (d:any)=>events.push({ev:'joined',count:d.viewerCount}))
    socket.on('live.viewer.joined', (d:any)=>events.push({ev:'vjoined',count:d.viewerCount}))
    socket.on('live.viewer.count.updated', (d:any)=>events.push({ev:'count',count:d.count}))
    socket.on('live.viewer.left', (d:any)=>events.push({ev:'vleft',count:d.viewerCount}))
    socket.on('live.session.left', (d:any)=>events.push({ev:'left',count:d.viewerCount}))
    await new Promise(r=>socket.on('connect',r))
    const joinAck = await socket.emitWithAck('live.session.join', { sessionId: sid, mode:'webrtc' })
    console.log('joinAck:', JSON.stringify(joinAck))
    await new Promise(r=>setTimeout(r,800))
    const hbAck = await socket.emitWithAck('live.viewer.heartbeat', { sessionId: sid }).catch(e=>({err:String(e)}))
    console.log('hbAck:', JSON.stringify(hbAck))
    await new Promise(r=>setTimeout(r,500))
    const leaveAck = await socket.emitWithAck('live.session.leave', { sessionId: sid }).catch(e=>({err:String(e)}))
    console.log('leaveAck:', JSON.stringify(leaveAck))
    await new Promise(r=>setTimeout(r,800))
    console.log('events:', JSON.stringify(events))
    // publisher still LIVE?
    const chk = await page.request.get(`${API}/live/sessions/${sid}`, { headers: cAuth })
    const chkData = await chk.json().catch(()=>({}))
    console.log('session status after viewer leave:', chkData?.data?.status)
  } finally {
    try { sock.current?.disconnect() } catch {}
    await page.evaluate(() => { try{window.__pubPc?.close()}catch{}; try{window.__pubStream?.getTracks().forEach(t=>t.stop())}catch{} }).catch(()=>{})
    if (sid && cAuth) await page.request.post(`${API}/live/sessions/${sid}/stop`, { headers: cAuth, data: {} }).catch(()=>{})
    await ctx.close()
  }
})
