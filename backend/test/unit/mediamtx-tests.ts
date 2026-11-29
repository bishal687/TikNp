import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { MediaMtxConfigService } from '../../src/mediamtx/mediamtx.config'
import { MediaMtxService } from '../../src/mediamtx/mediamtx.service'
import { MediaMtxClient } from '../../src/mediamtx/mediamtx.client'

function makeConfig(values: Record<string, any> = {}) {
  const defaults: Record<string, any> = {
    'mediamtx.enabled': true,
    'mediamtx.apiBaseUrl': 'http://mediamtx:9997',
    'mediamtx.apiUsername': '',
    'mediamtx.apiPassword': '',
    'mediamtx.metricsUrl': '',
    'mediamtx.publicWebrtcBaseUrl': 'http://localhost:8889',
    'mediamtx.publicHlsBaseUrl': 'http://localhost:8888',
    'mediamtx.publicPlaybackBaseUrl': '',
    'mediamtx.publishBaseUrl': 'http://localhost:8889',
    'mediamtx.requestTimeoutMs': 5000,
    'mediamtx.externalAuthEnabled': false,
  }
  const merged = { ...defaults, ...values }
  return {
    get: (key: string) => merged[key],
  } as unknown as ConfigService
}

let passed = 0
let failed = 0

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn()
    console.log(`  PASS: ${name}`)
    passed++
  } catch (err: any) {
    console.log(`  FAIL: ${name} - ${err?.message ?? err}`)
    failed++
  }
}

async function run() {
  console.log('\n=== MediaMTX Adapter Unit Tests ===\n')

  await test('config: disabled reports disabled', async () => {
    const cfgSvc = new MediaMtxConfigService(makeConfig({ 'mediamtx.enabled': false }))
    const client = { probe: async () => ({ ok: true, status: 200, latencyMs: 1 }) } as unknown as MediaMtxClient
    const svc = new MediaMtxService(cfgSvc, client)
    const h = await svc.checkHealth()
    if (h.status !== 'disabled' || h.issue !== 'disabled') throw new Error(`unexpected ${JSON.stringify(h)}`)
  })

  await test('config: missing api url reports configuration_error', async () => {
    const cfgSvc = new MediaMtxConfigService(makeConfig({ 'mediamtx.apiBaseUrl': '' }))
    const client = { probe: async () => ({ ok: true, status: 200, latencyMs: 1 }) } as unknown as MediaMtxClient
    const svc = new MediaMtxService(cfgSvc, client)
    const h = await svc.checkHealth()
    if (h.status !== 'degraded' || h.issue !== 'configuration_error') throw new Error(`unexpected ${JSON.stringify(h)}`)
  })

  await test('client auth failure maps to authentication_failure', async () => {
    const cfgSvc = new MediaMtxConfigService(makeConfig())
    const client = { probe: async () => ({ ok: false, status: 401, latencyMs: 5 }) } as unknown as MediaMtxClient
    const svc = new MediaMtxService(cfgSvc, client)
    const h = await svc.checkHealth()
    if (h.issue !== 'authentication_failure' || h.reachable !== false) throw new Error(`unexpected ${JSON.stringify(h)}`)
  })

  await test('reachable returns healthy', async () => {
    const cfgSvc = new MediaMtxConfigService(makeConfig())
    const client = { probe: async () => ({ ok: true, status: 200, latencyMs: 7 }) } as unknown as MediaMtxClient
    const svc = new MediaMtxService(cfgSvc, client)
    const h = await svc.checkHealth()
    if (h.status !== 'healthy' || h.issue !== 'reachable' || h.reachable !== true) throw new Error(`unexpected ${JSON.stringify(h)}`)
  })

  await test('endpoint config returns public values only', async () => {
    const cfgSvc = new MediaMtxConfigService(makeConfig())
    const client = { probe: async () => ({ ok: true, status: 200, latencyMs: 1 }) } as unknown as MediaMtxClient
    const svc = new MediaMtxService(cfgSvc, client)
    const e = svc.getEndpointConfiguration()
    if (e.internalApiUrl !== 'http://mediamtx:9997') throw new Error('internal url mismatch')
    if (e.publicHlsBaseUrl !== 'http://localhost:8888') throw new Error('hls mismatch')
  })

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`)
  if (failed > 0) process.exit(1)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})