import type { IceServerConfig, WebRtcConnectionConfig } from './webrtc-types'

export function normalizeIceServers(input: any): IceServerConfig[] {
  if (!Array.isArray(input)) return []
  return input
    .map((s) => {
      if (!s) return null
      const urls = s.urls ?? s.url
      if (!urls) return null
      const out: IceServerConfig = { urls }
      if (s.username) out.username = String(s.username)
      if (s.credential) out.credential = String(s.credential)
      return out
    })
    .filter(Boolean) as IceServerConfig[]
}

export function withToken(url?: string | null, token?: string | null): string | null {
  if (!url) return null
  if (!token) return url
  try {
    const u = new URL(url)
    if (!u.searchParams.get('token')) u.searchParams.set('token', token)
    return u.toString()
  } catch {
    const sep = url.includes('?') ? '&' : '?'
    return `${url}${sep}token=${encodeURIComponent(token)}`
  }
}

export function resolveResourceUrl(location: string | null, baseUrl?: string | null): string | null {
  if (!location) return null
  try {
    new URL(location)
    return location
  } catch {
    const base = baseUrl ?? (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_BASE_URL) ?? 'http://localhost:3001/api/v1'
    try {
      return new URL(location, base).toString()
    } catch {
      return location
    }
  }
}

export function buildConfig(opts: {
  whipUrl?: string | null
  whepUrl?: string | null
  streamPath?: string | null
  token?: string | null
  iceServers?: any
  iceTransportPolicy?: 'all' | 'relay'
}): WebRtcConnectionConfig {
  return {
    whipUrl: opts.whipUrl ?? null,
    whepUrl: opts.whepUrl ?? null,
    streamPath: opts.streamPath ?? null,
    token: opts.token ?? null,
    iceServers: normalizeIceServers(opts.iceServers),
    iceTransportPolicy: opts.iceTransportPolicy,
  }
}

export function extractIceCredentialsFromSdp(sdp: string): { ufrag: string; pwd: string } | null {
  const ufragMatch = sdp.match(/a=ice-ufrag:(\S+)/)
  const pwdMatch = sdp.match(/a=ice-pwd:(\S+)/)
  if (ufragMatch && pwdMatch) {
    return { ufrag: ufragMatch[1], pwd: pwdMatch[1] }
  }
  return null
}

export function createIceRestartOffer(pc: RTCPeerConnection): Promise<RTCSessionDescriptionInit> {
  return pc.createOffer({ iceRestart: true })
}