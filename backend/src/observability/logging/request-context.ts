import { randomUUID } from 'crypto'
import type { NextFunction, Request, Response } from 'express'

export interface RequestWithId extends Request {
  requestId?: string
}

export function requestIdMiddleware(req: RequestWithId, res: Response, next: NextFunction) {
  const incoming = (req.headers['x-request-id'] || req.headers['x-correlation-id']) as string | undefined
  const id = (incoming && String(incoming).slice(0, 128).replace(/[^a-zA-Z0-9._:-]/g, '')) || randomUUID()
  req.requestId = id
  res.setHeader('x-request-id', id)
  next()
}

export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  next()
}

export function isPrivateIp(ip?: string | null): boolean {
  if (!ip) return false
  const v = String(ip).replace('::ffff:', '').trim()
  if (v === '127.0.0.1' || v === '::1' || v === 'localhost') return true
  if (v.startsWith('10.') || v.startsWith('192.168.')) return true
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(v)) return true
  return false
}

export function sanitizeRoutePath(path: string): string {
  return String(path || '/')
    .split('?')[0]
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
    .replace(/\/[0-9]+(?=\/|$)/g, '/:id')
}
