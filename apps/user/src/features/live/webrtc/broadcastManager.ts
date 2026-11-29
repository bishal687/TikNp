import type { WebRtcPublisher } from './webrtc-publisher'

export interface LiveBroadcastHandle {
  sessionId: string
  publisher: WebRtcPublisher
  stream: MediaStream | null
  startedAt: number
}

let active: LiveBroadcastHandle | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((fn) => { try { fn() } catch {} })
}

/**
 * Module-level owner of the active WHIP publish + camera stream.
 * The studio page registers here once the backend verifies the broadcast;
 * the live room (and any other page) can read it without the publish
 * dying when the studio unmounts.
 */
export const broadcastManager = {
  register(handle: LiveBroadcastHandle) {
    active = handle
    emit()
  },
  get(): LiveBroadcastHandle | null {
    return active
  },
  clear() {
    active = null
    emit()
  },
  async stop() {
    const h = active
    active = null
    emit()
    try { await h?.publisher.stop() } catch {}
    try { h?.stream?.getTracks().forEach((t) => t.stop()) } catch {}
  },
  subscribe(fn: () => void): () => void {
    listeners.add(fn)
    return () => { listeners.delete(fn) }
  },
}
