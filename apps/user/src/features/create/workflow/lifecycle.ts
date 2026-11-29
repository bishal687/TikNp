import { useEffect, useState } from 'react'

export function stopCreateMediaTracks(stream: Pick<MediaStream, 'getTracks'> | null | undefined): void {
  stream?.getTracks().forEach(track => {
    try { track.stop() } catch { }
  })
}

export function revokeCreateObjectUrl(
  url: string | null,
  revoke: (value: string) => void = URL.revokeObjectURL,
): void {
  if (url) revoke(url)
}

export function releaseCreateMediaElement(element: HTMLMediaElement | null): void {
  if (!element) return
  try { element.pause() } catch { }
  element.removeAttribute('src')
  element.load()
}

export function useCreateObjectUrl(file: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!file) {
      setUrl(null)
      return
    }
    const nextUrl = URL.createObjectURL(file)
    setUrl(nextUrl)
    return () => revokeCreateObjectUrl(nextUrl)
  }, [file])
  return url
}
