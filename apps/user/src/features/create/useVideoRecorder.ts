import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MAX_RECORDING_SECONDS,
  formatRecordingTime,
  getRecordingExtension,
  getRecordingFileType,
  selectRecordingMimeType,
} from './recording-utils'

export type RecorderPhase = 'requesting' | 'ready' | 'recording' | 'paused' | 'stopping' | 'review' | 'error'
export type CameraFacingMode = 'environment' | 'user'

function stopTracks(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => {
    try { track.stop() } catch { }
  })
}

function mediaErrorMessage(error: unknown): string {
  const name = (error as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera or microphone access was denied. Allow access in your browser settings, then try again or upload a video.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera or microphone was found. Connect one or upload a video from your device.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'The camera or microphone is unavailable. Close other apps using it, then try again or upload a video.'
  }
  if (name === 'OverconstrainedError') {
    return 'The requested camera is unavailable. Try flipping the camera or upload a video from your device.'
  }
  if (name === 'AbortError') {
    return 'Camera setup was interrupted. Try again or upload a video from your device.'
  }
  return 'Unable to start the camera and microphone. Try again or upload a video from your device.'
}

export function useVideoRecorder() {
  const [phase, setPhase] = useState<RecorderPhase>('requesting')
  const [error, setError] = useState<string | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [facingMode, setFacingMode] = useState<CameraFacingMode>('environment')
  const [recordedFile, setRecordedFile] = useState<File | null>(null)
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null)

  const mountedRef = useRef(false)
  const mediaRequestRef = useRef(0)
  const recorderSessionRef = useRef(0)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const selectedMimeRef = useRef<string | null>(null)
  const facingModeRef = useRef<CameraFacingMode>('environment')
  const chunksRef = useRef<Blob[]>([])
  const discardRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const startedAtRef = useRef<number | null>(null)
  const accumulatedMsRef = useRef(0)
  const recordingUrlRef = useRef<string | null>(null)
  const stopRecordingRef = useRef<() => void>(() => {})

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (autoStopRef.current) clearTimeout(autoStopRef.current)
    timerRef.current = null
    autoStopRef.current = null
  }, [])

  const getElapsedMs = useCallback(() => {
    const activeMs = startedAtRef.current === null ? 0 : performance.now() - startedAtRef.current
    return Math.min(MAX_RECORDING_SECONDS * 1000, accumulatedMsRef.current + activeMs)
  }, [])

  const failRecording = useCallback((message: string) => {
    recorderSessionRef.current += 1
    discardRef.current = true
    clearTimers()
    const recorder = recorderRef.current
    recorderRef.current = null
    if (recorder) {
      recorder.ondataavailable = null
      recorder.onerror = null
      recorder.onstop = null
      if (recorder.state !== 'inactive') {
        try { recorder.stop() } catch { }
      }
    }
    stopTracks(streamRef.current)
    streamRef.current = null
    chunksRef.current = []
    startedAtRef.current = null
    setStream(null)
    setError(message)
    setPhase('error')
  }, [clearTimers])

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state === 'inactive') return
    accumulatedMsRef.current = getElapsedMs()
    startedAtRef.current = null
    clearTimers()
    setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000))
    setPhase('stopping')
    try {
      recorder.stop()
    } catch {
      failRecording('Recording failed. Try again or upload a video from your device.')
    }
  }, [clearTimers, failRecording, getElapsedMs])

  stopRecordingRef.current = stopRecording

  const beginTiming = useCallback(() => {
    clearTimers()
    startedAtRef.current = performance.now()
    timerRef.current = setInterval(() => {
      const elapsedMs = getElapsedMs()
      setElapsedSeconds(Math.floor(elapsedMs / 1000))
      if (elapsedMs >= MAX_RECORDING_SECONDS * 1000) stopRecordingRef.current()
    }, 200)
    const remainingMs = Math.max(0, MAX_RECORDING_SECONDS * 1000 - accumulatedMsRef.current)
    autoStopRef.current = setTimeout(() => stopRecordingRef.current(), remainingMs)
  }, [clearTimers, getElapsedMs])

  const requestCamera = useCallback(async (cameraFacingMode: CameraFacingMode) => {
    const requestId = ++mediaRequestRef.current
    setError(null)
    setPhase('requesting')

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is unavailable in this browser. Use HTTPS or localhost, or upload a video from your device.')
      setPhase('error')
      return
    }
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
      setError('This browser cannot record in a supported video format. Upload a video from your device instead.')
      setPhase('error')
      return
    }

    const mimeType = selectRecordingMimeType(mimeType => MediaRecorder.isTypeSupported(mimeType))
    if (!mimeType) {
      setError('This browser cannot record in a supported video format. Upload a video from your device instead.')
      setPhase('error')
      return
    }

    stopTracks(streamRef.current)
    streamRef.current = null
    setStream(null)

    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: cameraFacingMode },
          width: { ideal: 1080 },
          height: { ideal: 1920 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      })
      if (!mountedRef.current || requestId !== mediaRequestRef.current) {
        stopTracks(nextStream)
        return
      }
      stopTracks(streamRef.current)
      streamRef.current = nextStream
      selectedMimeRef.current = mimeType
      facingModeRef.current = cameraFacingMode
      setFacingMode(cameraFacingMode)
      setStream(nextStream)
      setPhase('ready')
    } catch (cameraError) {
      if (!mountedRef.current || requestId !== mediaRequestRef.current) return
      setError(mediaErrorMessage(cameraError))
      setPhase('error')
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    void requestCamera('environment')
    return () => {
      mountedRef.current = false
      mediaRequestRef.current += 1
      recorderSessionRef.current += 1
      discardRef.current = true
      clearTimers()
      const recorder = recorderRef.current
      recorderRef.current = null
      if (recorder) {
        recorder.ondataavailable = null
        recorder.onerror = null
        recorder.onstop = null
        if (recorder.state !== 'inactive') {
          try { recorder.stop() } catch { }
        }
      }
      stopTracks(streamRef.current)
      streamRef.current = null
      chunksRef.current = []
      if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current)
      recordingUrlRef.current = null
    }
  }, [clearTimers, requestCamera])

  const startRecording = useCallback(() => {
    const currentStream = streamRef.current
    const mimeType = selectedMimeRef.current
    if (!currentStream || !mimeType || phase !== 'ready') return

    recorderSessionRef.current += 1
    const session = recorderSessionRef.current
    discardRef.current = false
    chunksRef.current = []
    accumulatedMsRef.current = 0
    setElapsedSeconds(0)
    setError(null)

    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(currentStream, { mimeType })
    } catch {
      failRecording('Video recording is not supported in this browser. Upload a video from your device instead.')
      return
    }

    recorderRef.current = recorder
    recorder.ondataavailable = event => {
      if (session === recorderSessionRef.current && event.data.size > 0) chunksRef.current.push(event.data)
    }
    recorder.onerror = () => {
      if (session === recorderSessionRef.current && mountedRef.current) {
        failRecording('Recording failed. Try again or upload a video from your device.')
      }
    }
    recorder.onstop = () => {
      if (session !== recorderSessionRef.current || !mountedRef.current || discardRef.current) return
      recorderRef.current = null
      clearTimers()
      startedAtRef.current = null
      stopTracks(streamRef.current)
      streamRef.current = null
      setStream(null)

      const chunks = chunksRef.current
      chunksRef.current = []
      if (chunks.length === 0 || chunks.every(chunk => chunk.size === 0)) {
        setError('The recording was empty. Try again or upload a video from your device.')
        setPhase('error')
        return
      }

      const recordedMimeType = recorder.mimeType || mimeType
      const fileType = getRecordingFileType(recordedMimeType)
      if (!fileType) {
        setError('The recording format is not supported. Try again or upload an MP4 or WebM video.')
        setPhase('error')
        return
      }

      try {
        const blob = new Blob(chunks, { type: fileType })
        const file = new File(
          [blob],
          `tiknp-${Date.now()}.${getRecordingExtension(fileType)}`,
          { type: fileType, lastModified: Date.now() },
        )
        const url = URL.createObjectURL(file)
        recordingUrlRef.current = url
        setRecordedFile(file)
        setRecordingUrl(url)
        setPhase('review')
      } catch {
        setError('The recording could not be saved. Try again or upload a video from your device.')
        setPhase('error')
      }
    }

    try {
      recorder.start(1000)
      beginTiming()
      setPhase('recording')
    } catch {
      failRecording('Recording could not start. Try again or upload a video from your device.')
    }
  }, [beginTiming, failRecording, phase])

  const pauseRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'recording') return
    if (getElapsedMs() >= MAX_RECORDING_SECONDS * 1000) {
      stopRecording()
      return
    }
    accumulatedMsRef.current = getElapsedMs()
    startedAtRef.current = null
    clearTimers()
    setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000))
    try {
      recorder.pause()
      setPhase('paused')
    } catch {
      failRecording('Recording could not be paused. Try again or upload a video from your device.')
    }
  }, [clearTimers, failRecording, getElapsedMs, stopRecording])

  const resumeRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'paused') return
    try {
      recorder.resume()
      beginTiming()
      setPhase('recording')
    } catch {
      failRecording('Recording could not resume. Try again or upload a video from your device.')
    }
  }, [beginTiming, failRecording])

  const flipCamera = useCallback(() => {
    if (phase !== 'ready') return
    void requestCamera(facingModeRef.current === 'environment' ? 'user' : 'environment')
  }, [phase, requestCamera])

  const retake = useCallback(() => {
    if (phase !== 'review') return
    recorderSessionRef.current += 1
    discardRef.current = true
    clearTimers()
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current)
    recordingUrlRef.current = null
    chunksRef.current = []
    accumulatedMsRef.current = 0
    startedAtRef.current = null
    setRecordedFile(null)
    setRecordingUrl(null)
    setElapsedSeconds(0)
    void requestCamera(facingModeRef.current)
  }, [clearTimers, phase, requestCamera])

  return {
    phase,
    error,
    elapsedSeconds,
    timerLabel: formatRecordingTime(elapsedSeconds),
    stream,
    facingMode,
    recordedFile,
    recordingUrl,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    flipCamera,
    retake,
    requestCamera: () => requestCamera(facingModeRef.current),
  }
}
