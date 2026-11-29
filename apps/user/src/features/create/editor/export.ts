import { BUILTIN_MUSIC, scheduleBuiltinMusic } from './builtin-music'
import {
  CONSTRAINED_OUTPUT_LONG_EDGE,
  DEFAULT_OUTPUT_LONG_EDGE,
  EXPORT_AUDIO_BITRATE,
  MAX_EXPORT_BYTES,
  MAX_EXPORT_SECONDS,
  clampCoverTime,
  clampOverlay,
  clampTrim,
  createInitialProject,
  editorHasVisualEdits,
  getExportBitrate,
  getExportExtension,
  getExportMimeType,
  getOutputDimensions,
  getPreset,
  outputDuration,
} from './model'
import { drawEditorFrame } from './render'
import type {
  BuiltinMusicId,
  EditorProject,
  EditorResult,
  EditorSource,
  ExportProgress,
} from './types'

export interface EditorExportOptions {
  onProgress?: (progress: ExportProgress) => void
  signal?: AbortSignal
}

interface VideoFrameMetadata {
  mediaTime: number
}

interface VideoWithFrameCallbacks {
  requestVideoFrameCallback?: (callback: (now: number, metadata: VideoFrameMetadata) => void) => number
  cancelVideoFrameCallback?: (handle: number) => void
}

interface WaitForMediaOptions {
  signal?: AbortSignal
  timeoutMs?: number
  timeoutMessage?: string
  errorMessage?: string
  ready?: () => boolean
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

function createAbortError(): DOMException {
  return new DOMException('Export cancelled.', 'AbortError')
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw createAbortError()
}

function waitForMediaEvent(
  target: EventTarget,
  eventName: string,
  options: WaitForMediaOptions = {},
): Promise<void> {
  if (options.signal?.aborted) return Promise.reject(createAbortError())
  if (options.ready?.()) return Promise.resolve()

  return new Promise((resolve, reject) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout>|null = null
    const cleanup = () => {
      target.removeEventListener(eventName, onEvent)
      target.removeEventListener('error', onError)
      options.signal?.removeEventListener('abort', onAbort)
      if (timer) clearTimeout(timer)
    }
    const succeed = () => {
      if (settled) return
      settled = true
      cleanup()
      resolve()
    }
    const fail = (error: Error) => {
      if (settled) return
      settled = true
      cleanup()
      reject(error)
    }
    const onEvent = () => {
      if (!options.ready || options.ready()) succeed()
    }
    const onError = () => {
      fail(new Error(options.errorMessage ?? 'The media file could not be read. Try another video or audio file.'))
    }
    const onAbort = () => fail(createAbortError())

    target.addEventListener(eventName, onEvent)
    target.addEventListener('error', onError)
    options.signal?.addEventListener('abort', onAbort, { once: true })
    timer = setTimeout(() => {
      fail(new Error(options.timeoutMessage ?? 'The media file took too long to load. Check your connection and try again.'))
    }, options.timeoutMs ?? 20_000)
  })
}

function createSourceVideo(source: EditorSource, muted: boolean): HTMLVideoElement {
  const video = document.createElement('video')
  if (/^https?:/i.test(source.url)) video.crossOrigin = 'anonymous'
  video.preload = 'auto'
  video.playsInline = true
  video.muted = muted
  video.volume = 1
  video.src = source.url
  video.load()
  return video
}

async function seekMedia(
  media: HTMLMediaElement,
  time: number,
  signal: AbortSignal|undefined,
  label: string,
) {
  throwIfAborted(signal)
  const target = Math.max(0, finiteOr(time, 0))
  try {
    media.currentTime = target
  } catch {
    throw new Error(`${label} could not seek to the selected start time. Try another file or start time.`)
  }

  await waitForMediaEvent(media, 'loadeddata', {
    signal,
    ready: () => media.readyState >= 2,
    timeoutMs: 20_000,
    timeoutMessage: `${label} did not produce a readable frame. Try another file.`,
    errorMessage: `${label} could not be decoded. Try an MP4 H.264/AAC or WebM file.`,
  })
  const isAtTarget = () => !media.seeking
    && Math.abs(media.currentTime - target) < 0.06
    && media.readyState >= 2
  if (!isAtTarget()) {
    await waitForMediaEvent(media, 'seeked', {
      signal,
      ready: isAtTarget,
      timeoutMs: 20_000,
      timeoutMessage: `${label} took too long to seek. Try another file or start time.`,
      errorMessage: `${label} could not be decoded. Try an MP4 H.264/AAC or WebM file.`,
    })
  }
}

async function waitForPresentedFrame(video: HTMLVideoElement, signal?: AbortSignal) {
  throwIfAborted(signal)
  const frameVideo = video as HTMLVideoElement & VideoWithFrameCallbacks
  if (typeof frameVideo.requestVideoFrameCallback === 'function') {
    return new Promise<void>((resolve, reject) => {
      let settled = false
      let handle: number|null = null
      let timer: ReturnType<typeof setTimeout>|null = null
      const cleanup = () => {
        if (handle !== null) frameVideo.cancelVideoFrameCallback?.(handle)
        if (timer) clearTimeout(timer)
        signal?.removeEventListener('abort', onAbort)
      }
      const succeed = () => {
        if (settled) return
        settled = true
        cleanup()
        resolve()
      }
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        cleanup()
        reject(error)
      }
      const onAbort = () => fail(createAbortError())
      signal?.addEventListener('abort', onAbort, { once: true })
      handle = frameVideo.requestVideoFrameCallback(() => succeed())
      timer = setTimeout(() => {
        if (video.readyState >= 2) succeed()
        else fail(new Error('The cover frame could not be prepared. Try another cover time.'))
      }, 2_500)
    })
  }

  await waitForMediaEvent(video, 'loadeddata', {
    signal,
    ready: () => video.readyState >= 2,
    timeoutMessage: 'The cover frame could not be prepared. Try another cover time.',
  })
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
  throwIfAborted(signal)
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob|null> {
  if (typeof canvas.toBlob !== 'function') {
    return Promise.reject(new Error('This browser cannot save a canvas image. Use an up-to-date Chrome or Edge browser.'))
  }
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      reject(new Error('Saving the cover image took too long. Try again.'))
    }, 10_000)
    try {
      canvas.toBlob(blob => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(blob)
      }, type, quality)
    } catch {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(new Error('The cover image could not be encoded. Try again.'))
    }
  })
}

function normalizeProject(sourceDuration: number, project?: EditorProject): EditorProject {
  const base = project ?? createInitialProject(sourceDuration)
  const trim = clampTrim(base, sourceDuration)
  const duration = outputDuration(trim)
  return {
    ...base,
    ...trim,
    presetId: getPreset(base.presetId).id,
    presetIntensity: clamp(finiteOr(base.presetIntensity, 1), 0, 1),
    intensity: clamp(finiteOr(base.intensity, 0), 0, 1),
    overlays: base.overlays.map(overlay => clampOverlay(overlay, duration)),
    originalVolume: clamp(finiteOr(base.originalVolume, 1), 0, 1),
    coverTime: clampCoverTime(trim, base.coverTime),
    music: base.music
      ? {
          ...base.music,
          offset: Math.max(0, finiteOr(base.music.offset, 0)),
          volume: clamp(finiteOr(base.music.volume, 1), 0, 1),
        }
      : null,
  }
}

export async function extractEditorCover(
  source: EditorSource,
  project: EditorProject,
  coverTime: number,
): Promise<File> {
  if (!Number.isFinite(source.duration) || source.duration <= 0) {
    throw new Error('The source video needs a valid duration before a cover can be created.')
  }
  const safeProject = normalizeProject(source.duration, project)
  const relativeTime = clampCoverTime(safeProject, coverTime)
  const latestSeek = Math.max(0, source.duration - 0.05)
  const targetTime = Math.min(safeProject.trimStart + relativeTime, latestSeek)
  const video = createSourceVideo(source, true)

  try {
    await waitForMediaEvent(video, 'loadedmetadata', {
      ready: () => video.readyState >= 1,
      timeoutMessage: 'The source video took too long to load. Try another video.',
      errorMessage: 'The source video could not be opened. Try an MP4 H.264/AAC or WebM file.',
    })
    await seekMedia(video, targetTime, undefined, 'The source video')
    await waitForPresentedFrame(video)

    const dimensions = getOutputDimensions(source.width, source.height)
    const canvas = document.createElement('canvas')
    canvas.width = dimensions.width
    canvas.height = dimensions.height
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Canvas rendering is unavailable in this browser. Use an up-to-date Chrome or Edge browser.')
    try {
      drawEditorFrame(context, video, safeProject, relativeTime, dimensions.width, dimensions.height)
    } catch {
      throw new Error('The cover frame could not be rendered. Try another cover time or an MP4 H.264/AAC source.')
    }

    let blob = await canvasToBlob(canvas, 'image/jpeg', 0.92).catch(() => null)
    let extension = 'jpg'
    let mimeType = 'image/jpeg'
    if (!blob || blob.type !== 'image/jpeg') {
      blob = await canvasToBlob(canvas, 'image/png').catch(() => null)
      extension = 'png'
      mimeType = 'image/png'
    }
    if (!blob || blob.size === 0) {
      throw new Error('The cover image could not be saved. Try another cover time or browser.')
    }

    const baseName = source.file.name.replace(/\.[^.]+$/, '') || 'tiknp-video'
    return new File([blob], `${baseName}-cover-${Date.now()}.${extension}`, {
      type: mimeType,
      lastModified: Date.now(),
    })
  } finally {
    video.pause()
    video.removeAttribute('src')
    video.load()
  }
}

export async function continueWithoutEditing(
  source: EditorSource,
  project?: EditorProject,
): Promise<EditorResult> {
  const safeProject = normalizeProject(source.duration, project)
  const duration = outputDuration(safeProject)
  const isFullSource = Math.abs(safeProject.trimStart) < 0.02
    && Math.abs(safeProject.trimEnd - source.duration) < 0.02
  const hasNoEdits = !editorHasVisualEdits(safeProject)
    && safeProject.music === null
    && safeProject.originalVolume === 1
  const canPassThrough = isFullSource
    && hasNoEdits
    && source.duration <= MAX_EXPORT_SECONDS
    && source.file.size <= MAX_EXPORT_BYTES

  if (canPassThrough) {
    const cover = await extractEditorCover(source, safeProject, safeProject.coverTime)
    return {
      file: source.file,
      cover,
      duration,
      width: source.width,
      height: source.height,
      project: safeProject,
    }
  }
  return exportEditedVideo(source, safeProject)
}

function getAudioContextConstructor(): typeof AudioContext|null {
  if (typeof window === 'undefined') return null
  if (typeof window.AudioContext === 'function') return window.AudioContext
  const webkitWindow = window as unknown as { webkitAudioContext?: typeof AudioContext }
  return typeof webkitWindow.webkitAudioContext === 'function' ? webkitWindow.webkitAudioContext : null
}

function browserName(): string {
  const userAgent = navigator.userAgent
  if (/Firefox\//i.test(userAgent)) return 'Firefox'
  if (/Edg\//i.test(userAgent)) return 'Microsoft Edge'
  if (/Chrome\//i.test(userAgent) || /Chromium\//i.test(userAgent)) return 'Chrome'
  if (/Safari\//i.test(userAgent) || /iPhone|iPad|iPod/i.test(userAgent)) return 'Safari'
  return 'This browser'
}

function unsupportedExport(feature: string): Error {
  return new Error(`${browserName()} ${feature}. Use an up-to-date Chrome or Edge browser on HTTPS, or upload the original video without editing.`)
}

function preflightExport(): string {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof navigator === 'undefined') {
    throw new Error('Video export is only available in a browser.')
  }
  if (window.isSecureContext === false) {
    throw new Error('Video export requires HTTPS or localhost. Open TikNP in a secure browser tab and try again.')
  }
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    throw unsupportedExport('does not provide the required MediaRecorder support')
  }
  if (typeof HTMLCanvasElement === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    throw unsupportedExport('does not support Canvas video capture')
  }
  const AudioContextConstructor = getAudioContextConstructor()
  if (!AudioContextConstructor
    || typeof AudioContextConstructor.prototype.createMediaStreamDestination !== 'function'
    || typeof AudioContextConstructor.prototype.createMediaElementSource !== 'function') {
    throw unsupportedExport('does not support the Web Audio mixing needed for export')
  }
  if (typeof requestAnimationFrame !== 'function') {
    throw unsupportedExport('does not support animation-frame rendering')
  }

  const mimeType = getExportMimeType(mimeType => MediaRecorder.isTypeSupported(mimeType))
  if (!mimeType) {
    const formatHint = /Firefox\//i.test(navigator.userAgent)
      ? 'Firefox needs VP8 or VP9 WebM recording support'
      : /Safari\//i.test(navigator.userAgent) || /iPhone|iPad|iPod/i.test(navigator.userAgent)
        ? 'Safari needs MP4 H.264/AAC recording support'
        : 'No H.264/AAC MP4 or VP8/VP9 WebM recorder is available'
    throw new Error(`${formatHint} in ${browserName()}. Use an up-to-date Chrome or Edge browser, or upload the original video without editing.`)
  }
  return mimeType
}

function isConstrainedDevice(): boolean {
  const userAgent = navigator.userAgent
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)
    || (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches)
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const coreCount = navigator.hardwareConcurrency
  return mobile
    || (Number.isFinite(deviceMemory) && (deviceMemory as number) <= 4)
    || (Number.isFinite(coreCount) && coreCount > 0 && coreCount <= 4)
}

function mediaPlaybackError(error: unknown): Error {
  const name = (error as { name?: string }|null)?.name
  if (name === 'NotAllowedError') {
    return new Error('The browser blocked media playback for export. Keep this tab active and tap Export again.')
  }
  if (name === 'NotSupportedError') {
    return new Error('This browser cannot play the selected video or audio codec. Try MP4 H.264/AAC or WebM media.')
  }
  return new Error('The selected media could not be played. Try another file or keep TikNP open in the foreground.')
}

export function exportEditedVideo(
  source: EditorSource,
  project: EditorProject,
  options: EditorExportOptions = {},
): Promise<EditorResult> {
  return new Promise((resolve, reject) => {
    let active = true
    let ending = false
    let intentionalPause = false
    let playbackStarted = false
    let safeProject: EditorProject|null = null
    let selectedMimeType = ''
    let outputWidth = 0
    let outputHeight = 0
    let canvas: HTMLCanvasElement|null = null
    let mediaStream: MediaStream|null = null
    let audioContext: AudioContext|null = null
    let audioDestination: MediaStreamAudioDestinationNode|null = null
    let video: HTMLVideoElement|null = null
    let musicElement: HTMLAudioElement|null = null
    let musicObjectUrl: string|null = null
    let stopBuiltinMusic: (() => void)|null = null
    let recorder: MediaRecorder|null = null
    let chunks: Blob[] = []
    let animationFrame: number|null = null
    let videoFrameHandle: number|null = null
    let stallTimer: ReturnType<typeof setTimeout>|null = null
    let lastProgressTime = 0
    const audioNodes: AudioNode[] = []
    let onVisibilityChange: (() => void)|null = null
    let onUnexpectedPause: (() => void)|null = null
    let onUnexpectedSeeking: (() => void)|null = null
    let onVideoEnded: (() => void)|null = null

    const reportProgress = (elapsedSeconds: number, totalSeconds: number, percent: number) => {
      try {
        options.onProgress?.({
          percent: clamp(percent, 0, 100),
          elapsedSeconds: clamp(elapsedSeconds, 0, totalSeconds),
          totalSeconds,
        })
      } catch { }
    }

    const clearStallTimer = () => {
      if (stallTimer) clearTimeout(stallTimer)
      stallTimer = null
    }

    const resetStallTimer = () => {
      clearStallTimer()
      stallTimer = setTimeout(() => {
        if (!active || ending) return
        fail(new Error('Export stalled because the source stopped advancing. Keep this tab active and retry the export.'))
      }, 12_000)
    }

    const cancelDrawLoop = () => {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame)
      if (videoFrameHandle !== null && video) {
        const frameVideo = video as HTMLVideoElement & VideoWithFrameCallbacks
        frameVideo.cancelVideoFrameCallback?.(videoFrameHandle)
      }
      animationFrame = null
      videoFrameHandle = null
    }

    const removePlaybackListeners = () => {
      if (!video) return
      if (onUnexpectedPause) video.removeEventListener('pause', onUnexpectedPause)
      if (onUnexpectedSeeking) video.removeEventListener('seeking', onUnexpectedSeeking)
      if (onVideoEnded) video.removeEventListener('ended', onVideoEnded)
      onUnexpectedPause = null
      onUnexpectedSeeking = null
      onVideoEnded = null
    }

    const dispose = () => {
      cancelDrawLoop()
      clearStallTimer()
      removePlaybackListeners()
      if (onVisibilityChange) document.removeEventListener('visibilitychange', onVisibilityChange)
      onVisibilityChange = null
      options.signal?.removeEventListener('abort', onAbort)

      if (recorder) {
        recorder.ondataavailable = null
        recorder.onerror = null
        recorder.onstop = null
        if (recorder.state !== 'inactive') {
          try { recorder.stop() } catch { }
        }
      }
      mediaStream?.getTracks().forEach(track => {
        try { track.stop() } catch { }
      })
      if (stopBuiltinMusic) {
        try { stopBuiltinMusic() } catch { }
        stopBuiltinMusic = null
      }

      intentionalPause = true
      video?.pause()
      musicElement?.pause()
      if (video) {
        video.removeAttribute('src')
        video.load()
      }
      if (musicElement) {
        musicElement.removeAttribute('src')
        musicElement.load()
      }
      if (musicObjectUrl) {
        URL.revokeObjectURL(musicObjectUrl)
        musicObjectUrl = null
      }

      audioNodes.forEach(node => {
        try { node.disconnect() } catch { }
      })
      audioNodes.length = 0
      if (audioContext && audioContext.state !== 'closed') {
        void audioContext.close().catch(() => {})
      }
      if (canvas) {
        canvas.width = 1
        canvas.height = 1
      }
      chunks = []
    }

    const fail = (reason: unknown) => {
      if (!active) return
      active = false
      dispose()
      reject(reason instanceof Error ? reason : new Error('Video export failed. Try again or upload the original video.'))
    }

    const onAbort = () => fail(createAbortError())

    const finishRecording = () => {
      if (!active || ending) return
      ending = true
      cancelDrawLoop()
      clearStallTimer()
      removePlaybackListeners()
      if (onVisibilityChange) document.removeEventListener('visibilitychange', onVisibilityChange)
      onVisibilityChange = null
      if (stopBuiltinMusic) {
        try { stopBuiltinMusic() } catch { }
        stopBuiltinMusic = null
      }
      intentionalPause = true
      video?.pause()
      musicElement?.pause()
      const duration = safeProject ? outputDuration(safeProject) : 0
      reportProgress(duration, duration, 100)
      if (!recorder || recorder.state === 'inactive') {
        fail(new Error('The browser recorder stopped before the export completed. Retry with Chrome or Edge.'))
        return
      }
      try {
        recorder.stop()
      } catch {
        fail(new Error('The browser recorder could not stop cleanly. Retry with an up-to-date Chrome or Edge browser.'))
      }
    }

    const scheduleNextFrame = () => {
      if (!active || ending || !video) return
      const frameVideo = video as HTMLVideoElement & VideoWithFrameCallbacks
      if (typeof frameVideo.requestVideoFrameCallback === 'function') {
        videoFrameHandle = frameVideo.requestVideoFrameCallback((_now, metadata) => {
          videoFrameHandle = null
          const mediaTime = Number.isFinite(metadata.mediaTime) ? metadata.mediaTime : video?.currentTime ?? 0
          drawFrame(mediaTime)
        })
      } else {
        animationFrame = requestAnimationFrame(() => {
          animationFrame = null
          drawFrame(video?.currentTime ?? 0)
        })
      }
    }

    const drawFrame = (mediaTime: number) => {
      if (!active || ending || !safeProject || !video || !canvas) return
      try {
        const duration = outputDuration(safeProject)
        const elapsed = clamp(mediaTime - safeProject.trimStart, 0, duration)
        const context = canvas.getContext('2d')
        if (!context) {
          fail(new Error('Canvas rendering became unavailable during export. Reload TikNP and try again.'))
          return
        }
        drawEditorFrame(context, video, safeProject, elapsed, outputWidth, outputHeight)
        if (elapsed - lastProgressTime > 0.02 || elapsed >= duration) {
          lastProgressTime = elapsed
          resetStallTimer()
        }
        reportProgress(elapsed, duration, duration > 0 ? elapsed / duration * 99 : 100)
        if (elapsed >= Math.max(0, duration - 0.025)) {
          finishRecording()
          return
        }
        scheduleNextFrame()
      } catch (error) {
        fail(error instanceof Error ? error : new Error('A canvas frame could not be rendered during export.'))
      }
    }

    const finalizeRecording = () => {
      if (!active) return
      if (!ending) {
        fail(new Error('The browser recorder stopped before the export completed. Keep TikNP active and retry.'))
        return
      }
      const finishedProject = safeProject
      if (!finishedProject || !recorder) {
        fail(new Error('The browser recorder ended without a complete export session. Retry the export.'))
        return
      }
      try {
        const recordedMimeType = recorder.mimeType || selectedMimeType
        const extension = getExportExtension(recordedMimeType)
        if (extension === 'bin') {
          fail(new Error('The browser produced an unsupported video format. Try an up-to-date Chrome or Edge browser.'))
          return
        }
        const blob = new Blob(chunks, { type: recordedMimeType.split(';')[0] })
        chunks = []
        if (blob.size === 0) {
          fail(new Error('The export was empty. Try a shorter clip or another browser.'))
          return
        }
        if (blob.size > MAX_EXPORT_BYTES) {
          fail(new Error('The export exceeded the 100 MB limit. Trim the clip shorter and try again.'))
          return
        }

        const file = new File([blob], `tiknp-edited-${Date.now()}.${extension}`, {
          type: blob.type,
          lastModified: Date.now(),
        })
        void (async () => {
          try {
            throwIfAborted(options.signal)
            const cover = await extractEditorCover(source, finishedProject, finishedProject.coverTime)
            if (!active) return
            const result: EditorResult = {
              file,
              cover,
              duration: outputDuration(finishedProject),
              width: outputWidth,
              height: outputHeight,
              project: finishedProject,
            }
            active = false
            dispose()
            resolve(result)
          } catch (error) {
            fail(error)
          }
        })()
      } catch (error) {
        fail(error)
      }
    }

    const run = async () => {
      try {
        throwIfAborted(options.signal)
        if (!active) return
        if (!Number.isFinite(source.duration) || source.duration <= 0) {
          throw new Error('The source video needs a valid finite duration before it can be edited.')
        }
        safeProject = normalizeProject(source.duration, project)
        const duration = outputDuration(safeProject)
        if (duration <= 0) throw new Error('Choose at least one second of video to export.')
        selectedMimeType = preflightExport()
        if (document.hidden) throw new Error('Keep the TikNP tab visible during export, then retry.')
        onVisibilityChange = () => {
          if (document.hidden && active && !ending) {
            fail(new Error('Export paused because the tab was hidden. Keep TikNP open in the foreground and retry.'))
          }
        }
        document.addEventListener('visibilitychange', onVisibilityChange)

        const longEdge = isConstrainedDevice() ? CONSTRAINED_OUTPUT_LONG_EDGE : DEFAULT_OUTPUT_LONG_EDGE
        const dimensions = getOutputDimensions(source.width, source.height, longEdge)
        outputWidth = dimensions.width
        outputHeight = dimensions.height
        canvas = document.createElement('canvas')
        canvas.width = outputWidth
        canvas.height = outputHeight
        const context = canvas.getContext('2d', { alpha: false, desynchronized: true })
        if (!context) throw new Error('Canvas rendering is unavailable. Use an up-to-date Chrome or Edge browser.')
        mediaStream = canvas.captureStream(30)
        if (mediaStream.getVideoTracks().length === 0) {
          throw new Error('The browser could not capture the editor canvas. Try Chrome or Edge.')
        }

        const AudioContextConstructor = getAudioContextConstructor()
        if (!AudioContextConstructor) throw unsupportedExport('does not provide Web Audio')
        audioContext = new AudioContextConstructor()
        try {
          await audioContext.resume()
        } catch {
          throw new Error('Audio export could not start. Tap Export again while this tab is active, or mute the audio and retry.')
        }
        throwIfAborted(options.signal)
        if (!active) return
        if (audioContext.state !== 'running') {
          throw new Error('The browser kept audio export suspended. Keep TikNP in the foreground and tap Export again.')
        }

        audioDestination = audioContext.createMediaStreamDestination()
        const audioTrack = audioDestination.stream.getAudioTracks()[0]
        if (!audioTrack) throw new Error('The browser could not create an audio track for export.')
        mediaStream.addTrack(audioTrack)
        const compressor = audioContext.createDynamicsCompressor()
        compressor.threshold.value = -8
        compressor.knee.value = 12
        compressor.ratio.value = 4
        compressor.attack.value = 0.003
        compressor.release.value = 0.2
        compressor.connect(audioDestination)
        audioNodes.push(audioDestination, compressor)

        video = createSourceVideo(source, false)
        await waitForMediaEvent(video, 'loadedmetadata', {
          signal: options.signal,
          ready: () => video?.readyState ? video.readyState >= 1 : false,
          timeoutMessage: 'The source video took too long to load. Try another video.',
          errorMessage: 'The source video could not be opened. Try MP4 H.264/AAC or WebM.',
        })
        throwIfAborted(options.signal)
        if (!active) return

        const originalGain = audioContext.createGain()
        originalGain.gain.value = safeProject.originalVolume
        originalGain.connect(compressor)
        const originalSource = audioContext.createMediaElementSource(video)
        originalSource.connect(originalGain)
        audioNodes.push(originalSource, originalGain)

        let musicGain: GainNode|null = null
        const music = safeProject.music
        if (music) {
          musicGain = audioContext.createGain()
          musicGain.gain.value = music.volume
          musicGain.connect(compressor)
          audioNodes.push(musicGain)

          if (music.source === 'builtin') {
            const builtinId = music.generatorId
              ?? (BUILTIN_MUSIC.some(track => track.id === music.id) ? music.id as BuiltinMusicId : null)
            if (!builtinId) throw new Error('This built-in music track is unavailable. Choose another track.')
          } else {
            const audioUrl = music.localFile
              ? URL.createObjectURL(music.localFile)
              : music.audioUrl
            if (!audioUrl) throw new Error('The selected music has no playable audio URL. Choose it again.')
            if (music.localFile) musicObjectUrl = audioUrl
            musicElement = document.createElement('audio')
            musicElement.crossOrigin = 'anonymous'
            musicElement.preload = 'auto'
            musicElement.setAttribute('playsinline', '')
            musicElement.muted = false
            musicElement.volume = 1
            musicElement.src = audioUrl
            musicElement.load()
            await waitForMediaEvent(musicElement, 'loadedmetadata', {
              signal: options.signal,
              ready: () => musicElement?.readyState ? musicElement.readyState >= 1 : false,
              timeoutMessage: 'The selected music took too long to load. Check your connection and try again.',
              errorMessage: 'The selected music could not be loaded. For remote tracks, check the same-origin proxy and CORS headers.',
            })
            throwIfAborted(options.signal)
            if (!active) return
            if (Number.isFinite(musicElement.duration) && musicElement.duration > 0 && music.offset >= musicElement.duration - 0.01) {
              throw new Error('The music offset is past the end of this track. Choose an earlier offset.')
            }
            await seekMedia(musicElement, music.offset, options.signal, 'The selected music')
            const musicSource = audioContext.createMediaElementSource(musicElement)
            musicSource.connect(musicGain)
            audioNodes.push(musicSource)
          }
        }

        await seekMedia(video, safeProject.trimStart, options.signal, 'The source video')
        throwIfAborted(options.signal)
        if (!active) return
        drawEditorFrame(context, video, safeProject, 0, outputWidth, outputHeight)

        const bitrate = getExportBitrate(duration)
        try {
          recorder = new MediaRecorder(mediaStream, {
            mimeType: selectedMimeType,
            videoBitsPerSecond: bitrate,
            audioBitsPerSecond: EXPORT_AUDIO_BITRATE,
          })
        } catch {
          throw new Error('The browser could not start a recorder for this canvas. Try an up-to-date Chrome or Edge browser.')
        }

        recorder.ondataavailable = event => {
          if (active && event.data.size > 0) chunks.push(event.data)
        }
        recorder.onerror = () => {
          fail(new Error('The browser recorder failed during export. Try a shorter clip or an up-to-date Chrome or Edge browser.'))
        }
        recorder.onstop = finalizeRecording

        reportProgress(0, duration, 0)
        try {
          recorder.start(1000)
        } catch {
          throw new Error('The browser recorder could not start. Try Chrome or Edge or export a shorter clip.')
        }

        const startAt = audioContext.currentTime + 0.08
        if (music?.source === 'builtin') {
          const builtinId = music.generatorId
            ?? (BUILTIN_MUSIC.some(track => track.id === music.id) ? music.id as BuiltinMusicId : null)
          if (!builtinId) throw new Error('This built-in music track is unavailable. Choose another track.')
          stopBuiltinMusic = scheduleBuiltinMusic(audioContext, musicGain as GainNode, builtinId, startAt, duration, music.offset)
        }

        try {
          const videoPlayback = video.play()
          const musicPlayback = musicElement?.play()
          await Promise.all([videoPlayback, musicPlayback])
        } catch (error) {
          throw mediaPlaybackError(error)
        }
        throwIfAborted(options.signal)
        if (!active) return
        playbackStarted = true
        onUnexpectedPause = () => {
          if (active && !ending && !intentionalPause && !video?.ended) {
            fail(new Error('Source playback paused unexpectedly. Keep TikNP in the foreground and retry the export.'))
          }
        }
        onUnexpectedSeeking = () => {
          if (active && !ending && playbackStarted) {
            fail(new Error('The source video seeked unexpectedly during export. Retry with the original file.'))
          }
        }
        onVideoEnded = () => {
          if (!active || ending || !safeProject || !video) return
          const elapsed = clamp(video.currentTime - safeProject.trimStart, 0, duration)
          if (elapsed >= duration - 0.2) finishRecording()
          else fail(new Error('The source video ended before the selected trim. Try another source or trim range.'))
        }
        video.addEventListener('pause', onUnexpectedPause)
        video.addEventListener('seeking', onUnexpectedSeeking)
        video.addEventListener('ended', onVideoEnded)
        resetStallTimer()
        drawFrame(video.currentTime)
      } catch (error) {
        fail(error)
      }
    }

    options.signal?.addEventListener('abort', onAbort, { once: true })
    if (options.signal?.aborted) onAbort()
    void run()
  })
}
