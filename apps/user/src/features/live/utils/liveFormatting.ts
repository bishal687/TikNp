export function formatViewerCount(n?: number | null): string {
  if (n == null || Number.isNaN(n as number)) return '0'
  const v = Math.max(0, Number(n))
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(Math.floor(v))
}

export function isLiveStatus(status?: string | null): boolean {
  return (status || '').toUpperCase() === 'LIVE'
}

export function isDiscoverableActiveStatus(status?: string | null): boolean {
  const s = (status || '').toUpperCase()
  return s === 'LIVE' || s === 'PUBLISHING' || s === 'PREPARING'
}

export function liveStatusLabel(status?: string | null): string {
  const s = (status || '').toUpperCase()
  switch (s) {
    case 'LIVE': return 'LIVE'
    case 'PUBLISHING': return 'CONNECTING'
    case 'PREPARING': return 'PREPARING'
    case 'INTERRUPTED': return 'INTERRUPTED'
    case 'ENDED': return 'ENDED'
    case 'FAILED': return 'FAILED'
    case 'CANCELLED': return 'CANCELLED'
    case 'CREATED': return 'CREATED'
    case 'ENDING': return 'ENDING'
    default: return status || 'UNKNOWN'
  }
}

export function liveSessionTitle(s?: { title?: string | null } | null): string {
  const t = (s?.title || '').trim()
  return t || 'Untitled stream'
}
