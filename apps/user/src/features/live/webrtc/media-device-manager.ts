export async function enumerateDevices() {
  if (!navigator.mediaDevices?.enumerateDevices) return { cameras: [] as MediaDeviceInfo[], microphones: [] as MediaDeviceInfo[] }
  const devices = await navigator.mediaDevices.enumerateDevices()
  return {
    cameras: devices.filter((d) => d.kind === 'videoinput'),
    microphones: devices.filter((d) => d.kind === 'audioinput'),
  }
}

export async function getUserMediaSafe(constraints: MediaStreamConstraints): Promise<{ stream?: MediaStream; error?: string }> {
  if (!navigator.mediaDevices?.getUserMedia) return { error: 'Camera/microphone not supported in this browser/context. Use HTTPS or localhost.' }
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints)
    return { stream }
  } catch (e: any) {
    const name = e?.name || ''
    if (name === 'NotAllowedError' || name === 'SecurityError') return { error: 'Camera/microphone permission denied.' }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return { error: 'Requested camera or microphone not found.' }
    if (name === 'NotReadableError' || name === 'TrackStartError') return { error: 'Camera or microphone is already in use or unavailable.' }
    return { error: e?.message || 'Failed to access camera/microphone.' }
  }
}

export function stopStream(stream?: MediaStream | null) {
  if (!stream) return
  for (const t of stream.getTracks()) {
    try { t.stop() } catch {}
  }
}

export async function replaceTrack(
  pc: RTCPeerConnection | null,
  newTrack: MediaStreamTrack,
  kind: 'audio' | 'video'
): Promise<{ success: boolean; error?: string; requiresReconnect?: boolean }> {
  if (!pc || pc.connectionState === 'closed') {
    return { success: false, error: 'PeerConnection is closed', requiresReconnect: true }
  }

  const senders = pc.getSenders().filter(s => s.track?.kind === kind)
  if (senders.length === 0) {
    return { success: false, error: `No sender found for ${kind} track`, requiresReconnect: true }
  }

  const sender = senders[0]

  try {
    await sender.replaceTrack(newTrack)
    return { success: true }
  } catch (e: any) {
    if (e.name === 'InvalidModificationError' || e.name === 'InvalidStateError') {
      return { success: false, error: `Track replacement failed: ${e.message}`, requiresReconnect: true }
    }
    return { success: false, error: `Track replacement failed: ${e.message}` }
  }
}

export function onDeviceChange(callback: () => void): () => void {
  if (!navigator.mediaDevices?.addEventListener) return () => {}
  navigator.mediaDevices.addEventListener('devicechange', callback)
  return () => navigator.mediaDevices.removeEventListener('devicechange', callback)
}