import { useState, useCallback, useRef, useEffect } from 'react'
import { api } from '../services/api'
import {
  buildVideoMediaPayload,
  createUploadStages,
  formatBytes,
  getNextUploadStage,
  markUploadStageComplete,
  mergeVideoMetadata,
  resetCoverUploadStages,
  type UploadIntent,
  type UploadStage,
  type UploadStages,
  type VideoMetadata,
} from './video-upload-flow'

export type VisibilityOption = 'public' | 'followers_only' | 'private'
export type UploadSuccessKind = 'published' | 'draft'

export type UploadStep = 'idle' | 'selecting' | 'uploading' | 'processing' | 'publishing' | 'success' | 'error'

export interface UploadMetadata {
  duration: number
  width: number
  height: number
}

export interface UploadProgressInfo {
  percent: number
  uploadedBytes: number
  totalBytes: number
  speedBps: number
  speed: string
  etaSeconds: number | null
  eta: string
}

export interface UseVideoUploadInitialState {
  caption?: string
  visibility?: VisibilityOption
}

export interface UseVideoUploadReturn {
  file: File | null
  previewUrl: string | null
  coverFile: File | null
  coverPreviewUrl: string | null
  coverError: string | null
  duration: number | null
  width: number | null
  height: number | null
  step: UploadStep
  progress: UploadProgressInfo
  error: string | null
  postId: string | null
  mediaId: string | null
  thumbnailUrl: string | null
  videoUrl: string | null
  successKind: UploadSuccessKind | null
  caption: string
  visibility: VisibilityOption
  allowComments: boolean
  allowSharing: boolean
  allowDownloads: boolean
  setCaption: (v: string) => void
  setVisibility: (v: VisibilityOption) => void
  setAllowComments: (v: boolean) => void
  setAllowSharing: (v: boolean) => void
  setAllowDownloads: (v: boolean) => void
  selectFile: (file: File | null, metadata?: UploadMetadata) => Promise<void>
  removeFile: () => void
  replaceFile: (file: File, metadata?: UploadMetadata) => Promise<void>
  selectCover: (file: File | null) => void
  saveDraft: () => Promise<void>
  publish: () => Promise<void>
  retry: () => Promise<void>
  reset: () => void
  isUploading: boolean
  canPublish: boolean
  canEditCover: boolean
}

interface MediaUploadInit {
  mediaId: string
  objectKey: string
  uploadUrl: string
  method: string
  expiresIn: number
  headers?: Record<string, string>
  displayOrder: number
}

interface CoverUploadInit {
  mediaId: string
  objectKey: string
  uploadUrl: string
  method: string
  expiresIn: number
  headers?: Record<string, string>
}

interface MediaStatusItem {
  mediaId: string
  mediaType: string
  uploadStatus: 'pending' | 'uploaded' | 'failed'
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed'
  durationSeconds: number | null
  width: number | null
  height: number | null
  thumbnailUrl: string | null
  url: string | null
  error: string | null
}

interface DraftDto {
  postId: string
  media: MediaStatusItem[]
}

const MAX_FILE_SIZE = 100 * 1024 * 1024
const MAX_COVER_SIZE = 10 * 1024 * 1024
const MAX_DURATION_SECONDS = 60
const ALLOWED_VIDEO_MIME_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']
const ALLOWED_COVER_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const POLL_INTERVAL_MS = 2000
const POLL_TIMEOUT_MS = 300000

function formatSpeed(bps: number): string {
  if (bps === 0) return '--'
  return `${formatBytes(bps)}/s`
}

function formatETA(seconds: number | null): string {
  if (seconds === null || seconds < 0) return '--'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const message = (err as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return fallback
}

function extractVideoDuration(file: File): Promise<VideoMetadata> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.src = url
    const cleanup = () => {
      URL.revokeObjectURL(url)
    }
    video.onloadedmetadata = () => {
      cleanup()
      resolve({
        duration: isFinite(video.duration) ? video.duration : null,
        width: video.videoWidth || null,
        height: video.videoHeight || null,
      })
    }
    video.onerror = () => {
      cleanup()
      resolve({ duration: null, width: null, height: null })
    }
  })
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Unable to read cover image'))
    image.src = url
  })
}

async function prepareCoverForUpload(file: File): Promise<File> {
  if (file.type === 'image/jpeg') return file

  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const scale = Math.min(1, 4096 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Unable to prepare cover image')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', 0.9)
    })
    if (!blob) throw new Error('Unable to convert cover image')
    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'cover'
    return new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: file.lastModified,
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function useVideoUpload(initial: UseVideoUploadInitialState = {}): UseVideoUploadReturn {
  const [file, setFileState] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [coverFile, setCoverFileState] = useState<File | null>(null)
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null)
  const [coverError, setCoverError] = useState<string | null>(null)
  const [duration, setDuration] = useState<number | null>(null)
  const [width, setWidth] = useState<number | null>(null)
  const [height, setHeight] = useState<number | null>(null)
  const [step, setStep] = useState<UploadStep>('idle')
  const [progress, setProgress] = useState<UploadProgressInfo>({
    percent: 0,
    uploadedBytes: 0,
    totalBytes: 0,
    speedBps: 0,
    speed: '--',
    etaSeconds: null,
    eta: '--',
  })
  const [error, setError] = useState<string | null>(null)
  const [postId, setPostId] = useState<string | null>(null)
  const [mediaId, setMediaId] = useState<string | null>(null)
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [successKind, setSuccessKind] = useState<UploadSuccessKind | null>(null)
  const [caption, setCaptionState] = useState(initial.caption ?? '')
  const [visibility, setVisibilityState] = useState<VisibilityOption>(initial.visibility ?? 'public')
  const [allowComments, setAllowCommentsState] = useState(true)
  const [allowSharing, setAllowSharingState] = useState(true)
  const [allowDownloads, setAllowDownloadsState] = useState(true)

  const fileRef = useRef<File | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const coverFileRef = useRef<File | null>(null)
  const coverPreviewUrlRef = useRef<string | null>(null)
  const coverUploadFileRef = useRef<{ source: File; upload: File } | null>(null)
  const metadataRef = useRef<VideoMetadata>({ duration: null, width: null, height: null })
  const postIdRef = useRef<string | null>(null)
  const mediaIdRef = useRef<string | null>(null)
  const videoInitRef = useRef<MediaUploadInit | null>(null)
  const coverInitRef = useRef<CoverUploadInit | null>(null)
  const stagesRef = useRef<UploadStages>(createUploadStages())
  const operationIntentRef = useRef<UploadIntent>('publish')
  const operationIdRef = useRef(0)
  const selectionIdRef = useRef(0)
  const mountedRef = useRef(true)
  const runningRef = useRef(false)
  const xhrRef = useRef<XMLHttpRequest | null>(null)
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cleanupRef = useRef<(invalidateSelection?: boolean) => void>(() => {})

  useEffect(() => {
    mountedRef.current = true
    if (fileRef.current && !previewUrlRef.current) {
      previewUrlRef.current = URL.createObjectURL(fileRef.current)
      setPreviewUrl(previewUrlRef.current)
    }
    if (coverFileRef.current && !coverPreviewUrlRef.current) {
      coverPreviewUrlRef.current = URL.createObjectURL(coverFileRef.current)
      setCoverPreviewUrl(coverPreviewUrlRef.current)
    }
    return () => {
      mountedRef.current = false
      cleanupRef.current(false)
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      if (coverPreviewUrlRef.current) URL.revokeObjectURL(coverPreviewUrlRef.current)
      previewUrlRef.current = null
      coverPreviewUrlRef.current = null
    }
  }, [])

  const resetProgress = useCallback(() => {
    setProgress({
      percent: 0,
      uploadedBytes: 0,
      totalBytes: 0,
      speedBps: 0,
      speed: '--',
      etaSeconds: null,
      eta: '--',
    })
  }, [])

  const cleanup = useCallback((invalidateSelection = true) => {
    operationIdRef.current += 1
    if (invalidateSelection) selectionIdRef.current += 1
    runningRef.current = false
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current)
      pollTimerRef.current = null
    }
    if (xhrRef.current) {
      xhrRef.current.abort()
      xhrRef.current = null
    }
  }, [])

  cleanupRef.current = cleanup

  const setErrorState = useCallback((msg: string | null) => {
    setError(msg)
    if (msg) setStep('error')
  }, [])

  const clearPipelineState = useCallback(() => {
    stagesRef.current = createUploadStages()
    operationIntentRef.current = 'publish'
    videoInitRef.current = null
    coverInitRef.current = null
    coverUploadFileRef.current = null
    postIdRef.current = null
    mediaIdRef.current = null
    setPostId(null)
    setMediaId(null)
    setThumbnailUrl(null)
    setVideoUrl(null)
    setSuccessKind(null)
  }, [])

  const clearCover = useCallback(() => {
    if (coverPreviewUrlRef.current) {
      URL.revokeObjectURL(coverPreviewUrlRef.current)
      coverPreviewUrlRef.current = null
    }
    coverFileRef.current = null
    coverUploadFileRef.current = null
    setCoverFileState(null)
    setCoverPreviewUrl(null)
  }, [])

  const removeFile = useCallback(() => {
    selectionIdRef.current += 1
    cleanup()
    resetProgress()
    clearPipelineState()
    clearCover()
    setCoverError(null)
    setError(null)
    setStep('idle')
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    fileRef.current = null
    metadataRef.current = { duration: null, width: null, height: null }
    setFileState(null)
    setPreviewUrl(null)
    setDuration(null)
    setWidth(null)
    setHeight(null)
  }, [cleanup, clearCover, clearPipelineState, resetProgress])

  const selectFile = useCallback(async (f: File | null, metadata?: UploadMetadata) => {
    if (!f) {
      removeFile()
      return
    }
    if (runningRef.current) return

    const mime = f.type.toLowerCase()
    if (!ALLOWED_VIDEO_MIME_TYPES.includes(mime)) {
      setErrorState(`Unsupported file type: ${f.type || 'unknown'}. Use MP4, MOV, or WebM.`)
      return
    }
    if (f.size > MAX_FILE_SIZE) {
      setErrorState(`File too large: ${formatBytes(f.size)}. Maximum is ${formatBytes(MAX_FILE_SIZE)}.`)
      return
    }

    cleanup()
    const selectionId = ++selectionIdRef.current
    const isCurrentSelection = () => mountedRef.current && selectionId === selectionIdRef.current
    resetProgress()
    setError(null)
    setSuccessKind(null)
    setStep('selecting')

    const preferred = mergeVideoMetadata(metadata, null)
    let meta = preferred
    if (preferred.duration === null || preferred.width === null || preferred.height === null) {
      try {
        const extracted = await extractVideoDuration(f)
        if (!isCurrentSelection()) return
        meta = mergeVideoMetadata(preferred, extracted)
      } catch {
        if (!isCurrentSelection()) return
        setErrorState('Failed to read video file. It may be corrupted.')
        return
      }
    }

    if (!isCurrentSelection()) return
    if (meta.duration === null) {
      setErrorState('Unable to read video duration. The file may be corrupted.')
      return
    }
    if (meta.duration > MAX_DURATION_SECONDS) {
      setErrorState(`Video too long: ${Math.floor(meta.duration)}s. Maximum is ${MAX_DURATION_SECONDS} seconds.`)
      return
    }

    clearPipelineState()
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }

    const newPreviewUrl = URL.createObjectURL(f)
    fileRef.current = f
    previewUrlRef.current = newPreviewUrl
    metadataRef.current = meta
    setFileState(f)
    setPreviewUrl(newPreviewUrl)
    setDuration(meta.duration)
    setWidth(meta.width)
    setHeight(meta.height)
    setStep('idle')
  }, [cleanup, clearPipelineState, removeFile, resetProgress, setErrorState])

  const replaceFile = useCallback(async (f: File, metadata?: UploadMetadata) => {
    await selectFile(f, metadata)
  }, [selectFile])

  const selectCover = useCallback((f: File | null) => {
    if (!mountedRef.current || runningRef.current || step === 'success') return
    if (stagesRef.current.coverConfirmed) {
      setCoverError('Reset the upload to change its confirmed cover.')
      return
    }

    if (f) {
      const mime = f.type.toLowerCase()
      if (!ALLOWED_COVER_MIME_TYPES.includes(mime)) {
        setCoverError('Unsupported cover type. Use JPEG, PNG, or WebP.')
        return
      }
      if (f.size > MAX_COVER_SIZE) {
        setCoverError(`Cover too large: ${formatBytes(f.size)}. Maximum is ${formatBytes(MAX_COVER_SIZE)}.`)
        return
      }
    }

    if (coverPreviewUrlRef.current) {
      URL.revokeObjectURL(coverPreviewUrlRef.current)
      coverPreviewUrlRef.current = null
    }
    const newPreviewUrl = f ? URL.createObjectURL(f) : null
    coverFileRef.current = f
    coverUploadFileRef.current = null
    coverInitRef.current = null
    stagesRef.current = resetCoverUploadStages(stagesRef.current)
    setCoverFileState(f)
    setCoverPreviewUrl(newPreviewUrl)
    setCoverError(null)
    setSuccessKind(null)
    if (postIdRef.current) {
      setError(null)
      if (step === 'error') setStep('idle')
    }
  }, [step])

  const createDraft = useCallback(async (): Promise<string> => {
    const res = await api.post<{ data: { postId: string } }>('/posts', {
      caption,
      visibility,
    })
    return res.data.postId
  }, [caption, visibility])

  const initMediaUpload = useCallback(async (pid: string, f: File): Promise<MediaUploadInit> => {
    const res = await api.post<{ data: MediaUploadInit }>(
      `/posts/${pid}/media`,
      buildVideoMediaPayload(f, metadataRef.current),
    )
    return res.data
  }, [])

  const initCoverUpload = useCallback(async (pid: string, mid: string): Promise<CoverUploadInit> => {
    const res = await api.post<{ data: CoverUploadInit }>(`/posts/${pid}/media/${mid}/cover`)
    return res.data
  }, [])

  const uploadToPresignedUrl = useCallback(
    (uploadUrl: string, f: File, onProgress: (info: UploadProgressInfo) => void, contentType = f.type, headers: Record<string, string> = {}): Promise<void> => {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhrRef.current = xhr

        let lastLoaded = 0
        let lastTime = performance.now()

        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable) return
          const now = performance.now()
          const elapsed = (now - lastTime) / 1000
          const loaded = e.loaded
          const total = e.total
          const percent = Math.round((loaded / total) * 100)

          let speedBps = 0
          if (elapsed > 0) {
            speedBps = (loaded - lastLoaded) / elapsed
          }
          lastLoaded = loaded
          lastTime = now

          const remaining = total - loaded
          const etaSeconds = speedBps > 0 ? remaining / speedBps : null

          onProgress({
            percent,
            uploadedBytes: loaded,
            totalBytes: total,
            speedBps,
            speed: formatSpeed(speedBps),
            etaSeconds,
            eta: formatETA(etaSeconds),
          })
        }

        xhr.onload = () => {
          if (xhrRef.current === xhr) xhrRef.current = null
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve()
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`))
          }
        }

        xhr.onerror = () => {
          if (xhrRef.current === xhr) xhrRef.current = null
          reject(new Error('Upload failed: network error'))
        }

        xhr.onabort = () => {
          if (xhrRef.current === xhr) xhrRef.current = null
          reject(new Error('Upload aborted'))
        }

        xhr.ontimeout = () => {
          if (xhrRef.current === xhr) xhrRef.current = null
          reject(new Error('Upload timed out'))
        }

        xhr.open('PUT', uploadUrl)
        xhr.setRequestHeader('Content-Type', contentType)
        Object.entries(headers).forEach(([name, value]) => xhr.setRequestHeader(name, value))
        xhr.send(f)
      })
    },
    []
  )

  const pollMediaStatus = useCallback(
    (pid: string, mid: string, isCurrent: () => boolean): Promise<void> => {
      return new Promise((resolve, reject) => {
        let done = false
        const start = Date.now()

        const poll = async () => {
          if (done) return
          try {
            const res = await api.get<{ data: { allUploaded: boolean; allProcessed: boolean; media: MediaStatusItem[] } }>(
              `/posts/${pid}/media/status`
            )
            if (!isCurrent()) {
              done = true
              reject(new Error('Upload cancelled'))
              return
            }
            const { allUploaded, allProcessed, media } = res.data
            const target = media.find((item) => item.mediaId === mid)
            if (target) {
              setThumbnailUrl(target.thumbnailUrl)
              setVideoUrl(target.url)
              if (target.durationSeconds !== null && metadataRef.current.duration === null) {
                metadataRef.current = { ...metadataRef.current, duration: target.durationSeconds }
                setDuration(target.durationSeconds)
              }
              if (target.processingStatus === 'failed') {
                done = true
                reject(new Error(target.error ?? 'Media processing failed'))
                return
              }
            }
            if (target && allUploaded && allProcessed && target.processingStatus === 'completed') {
              done = true
              resolve()
              return
            }
            if (!target || Date.now() - start > POLL_TIMEOUT_MS) {
              done = true
              reject(new Error(target ? 'Media processing timed out' : 'Uploaded media was not found'))
              return
            }
            pollTimerRef.current = setTimeout(poll, POLL_INTERVAL_MS)
          } catch (err) {
            done = true
            reject(err)
          }
        }

        poll()
      })
    },
    []
  )

  const updateDraftMeta = useCallback(
    async (pid: string, cap: string, vis: VisibilityOption) => {
      await api.patch(`/posts/${pid}/draft`, { caption: cap, visibility: vis })
    },
    []
  )

  const publishPost = useCallback(
    async (pid: string, cap: string, vis: VisibilityOption) => {
      const res = await api.post<{ data: { postId: string; status: string; publishedAt: string | null; mediaCount: number } }>(
        `/posts/${pid}/publish`,
        { caption: cap, visibility: vis }
      )
      return res.data
    },
    []
  )

  const runUpload = useCallback(async (intent: UploadIntent) => {
    const selectedFile = fileRef.current
    const selectedDuration = metadataRef.current.duration
    if (!selectedFile) {
      setErrorState('No video selected.')
      return
    }
    if (selectedDuration === null) {
      setErrorState('Unable to read video duration. The file may be corrupted.')
      return
    }
    if (selectedDuration > MAX_DURATION_SECONDS) {
      setErrorState(`Video exceeds ${MAX_DURATION_SECONDS} seconds.`)
      return
    }
    if (runningRef.current) return

    cleanup()
    const operationId = ++operationIdRef.current
    const isCurrent = () => mountedRef.current && operationIdRef.current === operationId
    runningRef.current = true
    operationIntentRef.current = intent
    setError(null)
    setCoverError(null)
    setSuccessKind(null)
    setStep('uploading')
    resetProgress()

    try {
      let nextStage: UploadStage | null
      while ((nextStage = getNextUploadStage(stagesRef.current, intent, !!coverFileRef.current)) !== null) {
        if (!isCurrent()) return

        switch (nextStage) {
          case 'draft': {
            const pid = await createDraft()
            if (!isCurrent()) return
            postIdRef.current = pid
            setPostId(pid)
            stagesRef.current = markUploadStageComplete(stagesRef.current, 'draftCreated')
            break
          }
          case 'video': {
            setStep('uploading')
            const pid = postIdRef.current!
            if (!videoInitRef.current) {
              const initResult = await initMediaUpload(pid, selectedFile)
              if (!isCurrent()) return
              videoInitRef.current = initResult
              mediaIdRef.current = initResult.mediaId
              setMediaId(initResult.mediaId)
            }
            if (!stagesRef.current.videoUploaded) {
              await uploadToPresignedUrl(videoInitRef.current.uploadUrl, selectedFile, setProgress, selectedFile.type, videoInitRef.current.headers)
              if (!isCurrent()) return
              stagesRef.current = markUploadStageComplete(stagesRef.current, 'videoUploaded')
            }
            break
          }
          case 'processing': {
            setStep('processing')
            setProgress((current) => ({ ...current, percent: 100 }))
            await pollMediaStatus(postIdRef.current!, mediaIdRef.current!, isCurrent)
            if (!isCurrent()) return
            stagesRef.current = markUploadStageComplete(stagesRef.current, 'videoProcessed')
            break
          }
          case 'cover': {
            setStep('publishing')
            const pid = postIdRef.current!
            const mid = mediaIdRef.current!
            const sourceCover = coverFileRef.current!
            let preparedCover = coverUploadFileRef.current
            if (!preparedCover || preparedCover.source !== sourceCover) {
              const uploadFile = await prepareCoverForUpload(sourceCover)
              if (!isCurrent()) return
              preparedCover = { source: sourceCover, upload: uploadFile }
              coverUploadFileRef.current = preparedCover
            }
            if (!coverInitRef.current) {
              const initResult = await initCoverUpload(pid, mid)
              if (!isCurrent()) return
              coverInitRef.current = initResult
            }
            if (!stagesRef.current.coverUploaded) {
              await uploadToPresignedUrl(coverInitRef.current.uploadUrl, preparedCover.upload, setProgress, 'image/jpeg', coverInitRef.current.headers)
              if (!isCurrent()) return
              stagesRef.current = markUploadStageComplete(stagesRef.current, 'coverUploaded')
            }
            if (!stagesRef.current.coverConfirmed) {
              const res = await api.patch<{ data: DraftDto }>(`/posts/${pid}/media/${mid}/cover`)
              if (!isCurrent()) return
              const confirmedMedia = res.data.media.find((item) => item.mediaId === mid)
              if (confirmedMedia?.thumbnailUrl) setThumbnailUrl(confirmedMedia.thumbnailUrl)
              stagesRef.current = markUploadStageComplete(stagesRef.current, 'coverConfirmed')
            }
            break
          }
          case 'metadata': {
            setStep('publishing')
            await updateDraftMeta(postIdRef.current!, caption, visibility)
            if (!isCurrent()) return
            stagesRef.current = markUploadStageComplete(stagesRef.current, 'metadataUpdated')
            break
          }
          case 'publish': {
            setStep('publishing')
            await publishPost(postIdRef.current!, caption, visibility)
            if (!isCurrent()) return
            stagesRef.current = markUploadStageComplete(stagesRef.current, 'published')
            break
          }
        }
      }

      if (!isCurrent()) return
      setSuccessKind(intent === 'publish' ? 'published' : 'draft')
      setStep('success')
    } catch (err) {
      if (isCurrent()) {
        setErrorState(getErrorMessage(err, intent === 'draft' ? 'Failed to save draft' : 'Failed to publish'))
      }
    } finally {
      if (isCurrent()) runningRef.current = false
    }
  }, [cleanup, createDraft, initCoverUpload, initMediaUpload, pollMediaStatus, publishPost, resetProgress, setErrorState, updateDraftMeta, uploadToPresignedUrl, caption, visibility])

  const saveDraft = useCallback(async () => {
    await runUpload('draft')
  }, [runUpload])

  const publish = useCallback(async () => {
    await runUpload('publish')
  }, [runUpload])

  const retry = useCallback(async () => {
    if (!fileRef.current) return
    await runUpload(operationIntentRef.current)
  }, [runUpload])

  const reset = useCallback(() => {
    removeFile()
    setCaptionState('')
  }, [removeFile])

  const isUploading = step === 'uploading' || step === 'processing' || step === 'publishing'
  const canPublish = !!file && step === 'idle' && !error && !coverError && duration !== null && duration <= MAX_DURATION_SECONDS
  const canEditCover = !!file && !isUploading && step !== 'selecting' && step !== 'success' && !stagesRef.current.coverConfirmed

  return {
    file,
    previewUrl,
    coverFile,
    coverPreviewUrl,
    coverError,
    duration,
    width,
    height,
    step,
    progress,
    error,
    postId,
    mediaId,
    thumbnailUrl,
    videoUrl,
    successKind,
    caption,
    visibility,
    allowComments,
    allowSharing,
    allowDownloads,
    setCaption: setCaptionState,
    setVisibility: setVisibilityState,
    setAllowComments: setAllowCommentsState,
    setAllowSharing: setAllowSharingState,
    setAllowDownloads: setAllowDownloadsState,
    selectFile,
    removeFile,
    replaceFile,
    selectCover,
    saveDraft,
    publish,
    retry,
    reset,
    isUploading,
    canPublish,
    canEditCover,
  }
}
