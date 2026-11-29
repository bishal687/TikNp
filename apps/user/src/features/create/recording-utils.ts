export const MAX_RECORDING_SECONDS = 60

const PREFERRED_MIME_TYPES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
]

export function selectRecordingMimeType(isTypeSupported: (mimeType: string) => boolean): string | null {
  for (const mimeType of PREFERRED_MIME_TYPES) {
    try {
      if (isTypeSupported(mimeType)) return mimeType
    } catch { }
  }
  return null
}

export function getRecordingFileType(mimeType: string): 'video/mp4' | 'video/webm' | null {
  const normalized = mimeType.toLowerCase()
  if (normalized.startsWith('video/mp4')) return 'video/mp4'
  if (normalized.startsWith('video/webm')) return 'video/webm'
  return null
}

export function getRecordingExtension(mimeType: string): string {
  return getRecordingFileType(mimeType) === 'video/mp4' ? 'mp4' : 'webm'
}

export function formatRecordingTime(seconds: number): string {
  const wholeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  const minutes = Math.floor(wholeSeconds / 60)
  return `${minutes}:${(wholeSeconds % 60).toString().padStart(2, '0')}`
}
