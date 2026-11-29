import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sanitizeResultPayload } from './lib/harness-core.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROLES = new Set(['publisher', 'viewer', 'host', 'guest1', 'guest2'])
const HOST_FIELDS = ['whipUrl', 'token', 'streamPath', 'sessionId', 'authToken', 'iceServers', 'role', 'capabilities']
const VIEWER_FIELDS = ['whepUrl', 'streamPath', 'sessionId', 'authToken', 'iceServers', 'role', 'capabilities']

function send(res, status, body, type = 'application/json') {
  const data = typeof body === 'string' ? body : JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(data)
}

function pickConfig(config, role) {
  const source = config?.[role]
  if (!source || typeof source !== 'object') return null
  const fields = ['host', 'publisher'].includes(role) ? HOST_FIELDS : VIEWER_FIELDS
  const safe = {}
  for (const field of fields) {
    if (source[field] !== undefined) safe[field] = source[field]
  }
  // Defense in depth: viewer responses never include a publish credential or WHIP URL.
  if (!['host', 'publisher'].includes(role)) {
    delete safe.token
    delete safe.whipUrl
    safe.capabilities = { publish: false, play: true }
  }
  return safe
}

export async function startHarnessServer({ config, onResult }) {
  const results = []
  const configRequests = []
  const servedRoles = new Set()
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1')
      if (req.method === 'GET' && ['/publisher', '/host'].includes(url.pathname)) {
        return send(res, 200, fs.readFileSync(path.join(__dirname, 'publisher.html'), 'utf8'), 'text/html; charset=utf-8')
      }
      if (req.method === 'GET' && ['/viewer', '/guest1', '/guest2'].includes(url.pathname)) {
        return send(res, 200, fs.readFileSync(path.join(__dirname, 'viewer.html'), 'utf8'), 'text/html; charset=utf-8')
      }
      if (req.method === 'GET' && url.pathname === '/publisher-stage3') {
        return send(res, 200, fs.readFileSync(path.join(__dirname, 'publisher-stage3.html'), 'utf8'), 'text/html; charset=utf-8')
      }
      if (req.method === 'GET' && url.pathname === '/viewer-stage3') {
        return send(res, 200, fs.readFileSync(path.join(__dirname, 'viewer-stage3.html'), 'utf8'), 'text/html; charset=utf-8')
      }
      if (req.method === 'GET' && url.pathname === '/config') {
        const role = url.searchParams.get('role')
        if (!ROLES.has(role)) {
          configRequests.push({ at: new Date().toISOString(), role, status: 404 })
          return send(res, 404, { error: 'unknown_role' })
        }
        if (servedRoles.has(role)) {
          configRequests.push({ at: new Date().toISOString(), role, status: 409 })
          return send(res, 409, { error: 'config_already_retrieved' })
        }
        const roleConfig = pickConfig(config, role)
        if (!roleConfig) {
          configRequests.push({ at: new Date().toISOString(), role, status: 404 })
          return send(res, 404, { error: 'role_not_ready' })
        }
        servedRoles.add(role)
        configRequests.push({ at: new Date().toISOString(), role, status: 200 })
        return send(res, 200, roleConfig)
      }
      if (req.method === 'POST' && url.pathname === '/result') {
        let size = 0
        const chunks = []
        for await (const chunk of req) {
          size += chunk.length
          if (size > 65536) return send(res, 413, { error: 'result_too_large' })
          chunks.push(chunk)
        }
        let payload = {}
        try { payload = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }
        catch { return send(res, 400, { error: 'invalid_json' }) }
        const entry = { at: new Date().toISOString(), ...sanitizeResultPayload(payload) }
        results.push(entry)
        try { onResult?.(entry) } catch {}
        return send(res, 200, { ok: true })
      }
      if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true })
      return send(res, 404, { error: 'not_found' })
    } catch {
      return send(res, 500, { error: 'internal_error' })
    }
  })

  return new Promise((resolve, reject) => {
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      resolve({
        server,
        port: address.port,
        results,
        configRequests,
        close: () => new Promise(resolveClose => {
          server.close(() => resolveClose())
          server.closeAllConnections?.()
        }),
      })
    })
  })
}
