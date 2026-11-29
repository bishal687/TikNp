import assert from 'assert/strict'
import { randomBytes } from 'crypto'
import { LiveInternalController } from '../../src/live/controllers/live-internal.controller'

async function main() {
  const secret = randomBytes(24).toString('hex')
  const calls: string[] = []
  const live = {
    authorizePublish: async () => ({ allowed: true }),
    authorizeRead: async () => ({ allowed: true }),
    markPublishingByPath: async () => { calls.push('publishing') },
    confirmPublishingState: async () => { calls.push('online') },
    interruptByPath: async () => { calls.push('offline') },
  }
  const config = {
    get(key: string) {
      if (key === 'MEDIAMTX_HOOK_SECRET') return secret
      if (key === 'app.nodeEnv') return 'production'
      if (key === 'mediamtx.allowInsecureHookInDev') return false
      return undefined
    },
  }
  const controller = new LiveInternalController(live as any, {} as any, config as any)
  const body = { action: 'publish', path: 'live/sess-1', token: 'token' }

  assert.deepEqual(await controller.mediamtxAuth(body, secret), { allowed: true })
  assert.ok(calls.includes('publishing'))
  assert.ok(calls.includes('online'))
  await assert.rejects(() => controller.mediamtxAuth(body), /Missing hook secret/)
  await assert.rejects(() => controller.mediamtxAuth(body, 'invalid'), /Invalid hook secret/)

  assert.deepEqual(await controller.mediamtxPublishHook({ action: 'online', path: 'live/sess-1' }, secret), { ok: true })
  assert.deepEqual(await controller.mediamtxPublishHook({ action: 'offline', path: 'live/sess-1' }, secret), { ok: true })
  assert.ok(calls.includes('offline'))
  assert.deepEqual(await controller.mediamtxPublishHook({ action: 'unknown', path: 'live/sess-1' }, secret), { ok: false })

  await assert.rejects(
    () => (controller.mediamtxAuth as any)(body, undefined, secret),
    /Missing hook secret/,
  )
  await assert.rejects(
    () => (controller.mediamtxPublishHook as any)({ action: 'offline', path: 'live/sess-1' }, undefined, secret),
    /Missing hook secret/,
  )

  console.log('live-internal-controller-tests: PASS')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
