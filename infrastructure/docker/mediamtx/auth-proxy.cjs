'use strict'

const http = require('node:http')
const https = require('node:https')

const authPath = '/api/v1/internal/live/mediamtx/auth'
const maxBodyBytes = 128 * 1024
const secret = process.env.MEDIAMTX_HOOK_SECRET || ''
const upstream = new URL(process.env.MEDIAMTX_AUTH_UPSTREAM_URL || '')

if (!secret || /[\r\n]/.test(secret)) {
  console.error('MEDIAMTX_HOOK_SECRET must be configured without line breaks')
  process.exit(1)
}
if (
  !['http:', 'https:'].includes(upstream.protocol) ||
  upstream.username ||
  upstream.password ||
  upstream.search ||
  upstream.hash ||
  upstream.pathname !== authPath
) {
  console.error('MEDIAMTX_AUTH_UPSTREAM_URL must be the internal HTTP(S) auth endpoint without credentials or query parameters')
  process.exit(1)
}

const transport = upstream.protocol === 'https:' ? https : http
const hopByHopHeaders = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
])

function filteredHeaders(headers) {
  const result = {}
  for (const [name, value] of Object.entries(headers)) {
    if (!hopByHopHeaders.has(name.toLowerCase())) result[name] = value
  }
  return result
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end('{"ok":true}')
    return
  }
  if (req.method !== 'POST' || req.url !== authPath) {
    res.writeHead(404, { 'content-type': 'application/json' })
    res.end('{"ok":false}')
    return
  }

  const declaredLength = Number(req.headers['content-length'] || 0)
  if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
    res.writeHead(413, { 'content-type': 'application/json' })
    res.end('{"allowed":false}')
    req.resume()
    return
  }

  const chunks = []
  let size = 0
  req.on('data', (chunk) => {
    size += chunk.length
    if (size > maxBodyBytes) {
      res.writeHead(413, { 'content-type': 'application/json' })
      res.end('{"allowed":false}')
      req.destroy()
      return
    }
    chunks.push(chunk)
  })
  req.on('end', () => {
    if (res.destroyed) return
    const body = Buffer.concat(chunks)
    const headers = filteredHeaders(req.headers)
    headers.host = upstream.host
    headers['content-length'] = body.length
    headers['x-mediamtx-hook-secret'] = secret

    // agent:false — never pool upstream sockets. Docker Desktop's host gateway
    // silently drops idle connections; a reused stale socket hangs until timeout.
    const outbound = transport.request(upstream, { method: 'POST', headers, agent: false }, (upstreamRes) => {
      const responseChunks = []
      let responseSize = 0
      upstreamRes.on('data', (chunk) => {
        responseSize += chunk.length
        if (responseSize > maxBodyBytes) {
          upstreamRes.destroy()
          res.destroy()
          return
        }
        responseChunks.push(chunk)
      })
      upstreamRes.on('end', () => {
        if (res.destroyed) return
        res.writeHead(upstreamRes.statusCode || 502, filteredHeaders(upstreamRes.headers))
        res.end(Buffer.concat(responseChunks))
      })
    })
    outbound.setTimeout(10000, () => outbound.destroy(new Error('upstream_timeout')))
    outbound.on('error', (err) => {
      console.error('[auth-proxy] upstream error:', err && err.message ? err.message : err)
      if (res.destroyed) return
      res.writeHead(502, { 'content-type': 'application/json' })
      res.end('{"allowed":false}')
    })
    outbound.end(body)
  })
})

server.listen(3002, '0.0.0.0', () => {
  console.log('MediaMTX auth relay listening')
})
