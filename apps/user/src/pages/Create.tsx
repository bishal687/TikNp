import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { VideoRecorder } from '../features/create/VideoRecorder'
import { VideoEditor } from '../features/create/VideoEditor'
import { PublishComposer, type PublishTerminalResult, type PublishWorkflowDetails, type PublishWorkflowState } from '../features/create/PublishComposer'
import { createInitialProject } from '../features/create/editor/model'
import type { EditorProject, EditorResult, EditorSource } from '../features/create/editor/types'
import { useCreateSession } from '../features/create/workflow/CreateSessionProvider'
import { CreateDiscardDialog } from '../features/create/workflow/CreateDialogs'
import { CreateResultStage } from '../features/create/workflow/CreateResultStage'
import { CreateShell } from '../features/create/workflow/CreateShell'
import { releaseCreateMediaElement, useCreateObjectUrl } from '../features/create/workflow/lifecycle'
import { useCreateDiscardGuard } from '../features/create/workflow/navigation'
import { takePendingSoundForCreate } from '../features/create/music-selection'
import {
  canEnterCreateStage,
  createStagePath,
  deserializeEditorProject,
  parseCreateStage,
  resolveCreateStage,
  type CreateStage,
  type CreateUploadRecovery,
} from '../features/create/workflow/model'

export default function Create() {
  const {
    state,
    capabilities,
    hasUnsavedWork,
    selectSource,
    setSource,
    clearSource,
    setProject,
    setExport,
    setDetails,
    setUpload,
    complete,
    setStage,
    setError,
    discard,
  } = useCreateSession()
  const location = useLocation()
  const navigate = useNavigate()
  const [discardOpen, setDiscardOpen] = useState(false)
  const [discardBusy, setDiscardBusy] = useState(false)
  const [pendingExit, setPendingExit] = useState('/')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const hydrationCapturedRef = useRef(false)
  const recoveredUploadRef = useRef<CreateUploadRecovery | null>(null)
  const recorderProjectRef = useRef<EditorProject>(createInitialProject(60))
  const [recorderSeed, setRecorderSeed] = useState<EditorProject>(() => createInitialProject(60))

  if (state.hydrated && !hydrationCapturedRef.current) {
    hydrationCapturedRef.current = true
    recoveredUploadRef.current = state.session.upload
  }

  const requestedStage = parseCreateStage(new URLSearchParams(location.search).get('stage'))
  const resolvedStage: CreateStage = state.hydrated ? resolveCreateStage(requestedStage, capabilities) : 'source'
  const stage: CreateStage = resolvedStage === 'preview' && capabilities.hasExport ? 'details' : resolvedStage
  const sourceFile = state.assets.sourceFile
  const sourceUrl = useCreateObjectUrl(sourceFile)
  const source: EditorSource | null = useMemo(() => {
    if (!sourceFile || !sourceUrl || !state.session.source) return null
    return {
      file: sourceFile,
      url: sourceUrl,
      duration: state.session.source.duration,
      width: state.session.source.width,
      height: state.session.source.height,
    }
  }, [sourceFile, sourceUrl, state.session.source])
  const editorProject = useMemo(() => (
    state.session.editorProject
      ? deserializeEditorProject(state.session.editorProject, state.assets.localMusicFile)
      : undefined
  ), [state.session.editorProject, state.assets.localMusicFile])

  useEffect(() => {
    if (!state.hydrated) return
    const pendingSound = takePendingSoundForCreate()
    if (!pendingSound) return
    const withSound = (project: EditorProject): EditorProject => ({ ...project, music: pendingSound })
    recorderProjectRef.current = withSound(recorderProjectRef.current)
    setRecorderSeed(recorderProjectRef.current)
    if (state.session.source) {
      setProject(withSound(editorProject ?? createInitialProject(state.session.source.duration)))
    }
  }, [editorProject, setProject, state.hydrated, state.session.source])

  const publishResult = useMemo<EditorResult | null>(() => {
    if (!state.assets.exportFile || !state.assets.coverFile || !state.session.export || !editorProject) return null
    return {
      file: state.assets.exportFile,
      cover: state.assets.coverFile,
      duration: state.session.export.duration,
      width: state.session.export.width,
      height: state.session.export.height,
      project: editorProject,
    }
  }, [state.assets.coverFile, state.assets.exportFile, state.session.export, editorProject])
  const notice = useMemo(() => {
    const messages = [state.restoredWarning, state.persistenceWarning]
    if (stage === 'details' && recoveredUploadRef.current) {
      messages.push('A previous upload status was saved, but the transfer was not resumed. Start the upload again from the exported file when you are ready.')
    }
    return messages.filter((message): message is string => !!message).join(' ') || null
  }, [stage, state.restoredWarning, state.persistenceWarning])

  const navigateStage = useCallback((nextStage: CreateStage, replace = false) => {
    if (!canEnterCreateStage(nextStage, capabilities)) return
    setStage(nextStage)
    const path = createStagePath(nextStage)
    if (`${location.pathname}${location.search}` !== path) navigate(path, { replace })
  }, [capabilities, location.pathname, location.search, navigate, setStage])

  useEffect(() => {
    if (!state.hydrated) return
    const resolved = resolveCreateStage(requestedStage, capabilities)
    const visibleStage = resolved === 'preview' && capabilities.hasExport ? 'details' : resolved
    if (state.session.stage !== visibleStage) setStage(visibleStage)
    if (requestedStage !== visibleStage || !requestedStage) {
      navigate(createStagePath(visibleStage), { replace: true })
    }
  }, [capabilities, navigate, requestedStage, setStage, state.hydrated, state.session.stage])

  useEffect(() => {
    if (!sourceFile || !sourceUrl || state.session.source) return
    let cancelled = false
    const video = document.createElement('video')
    video.preload = 'auto'
    video.muted = true
    let timeoutId = 0
    let onDurationChange: (() => void) | null = null

    const failSource = (message: string) => {
      if (cancelled) return
      window.clearTimeout(timeoutId)
      setError(message)
      clearSource()
    }
    const finishSource = () => {
      if (cancelled) return
      if (!Number.isFinite(video.duration) || video.duration <= 0 || video.videoWidth <= 0 || video.videoHeight <= 0) {
        failSource('This file does not contain a readable video track.')
        return
      }
      window.clearTimeout(timeoutId)
      if (onDurationChange) video.removeEventListener('durationchange', onDurationChange)
      video.removeEventListener('loadeddata', loadSource)
      video.removeEventListener('error', onError)
      const metadata = {
        name: sourceFile.name,
        type: sourceFile.type,
        size: sourceFile.size,
        lastModified: sourceFile.lastModified,
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
      }
      releaseCreateMediaElement(video)
      setSource(sourceFile, metadata)
      const recorderProject = recorderProjectRef.current
      setProject({
        ...createInitialProject(metadata.duration),
        filter: recorderProject.filter,
        intensity: recorderProject.intensity,
        music: recorderProject.music,
        originalVolume: recorderProject.originalVolume,
        presetId: recorderProject.presetId,
        presetIntensity: recorderProject.presetIntensity,
      }, recorderProject.music?.localFile ?? null)
      setStage('editor')
      navigate(createStagePath('editor'))
    }
    const onError = () => failSource('This video format cannot be edited in your browser. Try MP4, MOV, or WebM.')
    const loadSource = () => {
      if (cancelled || Number.isFinite(video.duration)) {
        finishSource()
        return
      }
      onDurationChange = () => {
        if (Number.isFinite(video.duration)) finishSource()
      }
      video.addEventListener('durationchange', onDurationChange)
      try {
        video.currentTime = Number.MAX_SAFE_INTEGER
      } catch {
        failSource('This browser could not read the video duration. Try an MP4 file.')
      }
    }

    timeoutId = window.setTimeout(() => failSource('This video took too long to read. Try a different MP4 or WebM file.'), 15000)
    video.addEventListener('loadeddata', loadSource, { once: true })
    video.addEventListener('error', onError, { once: true })
    video.src = sourceUrl
    void video.load()

    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
      video.removeEventListener('loadeddata', loadSource)
      if (onDurationChange) video.removeEventListener('durationchange', onDurationChange)
      video.removeEventListener('error', onError)
      releaseCreateMediaElement(video)
    }
  }, [clearSource, navigate, setError, setProject, setSource, setStage, sourceFile, sourceUrl, state.session.source])

  const requestExit = useCallback((target = '/') => {
    setPendingExit(target)
    if (hasUnsavedWork) {
      setDiscardOpen(true)
      return
    }
    void discard().then(() => navigate(target))
  }, [discard, hasUnsavedWork, navigate])

  const requestHardwareDiscard = useCallback((target: string) => {
    setPendingExit(target)
    setDiscardOpen(true)
  }, [])

  useCreateDiscardGuard({
    enabled: state.hydrated && hasUnsavedWork,
    stage,
    onRequestDiscard: requestHardwareDiscard,
  })

  const confirmDiscard = useCallback(async () => {
    setDiscardBusy(true)
    await discard()
    setDiscardBusy(false)
    setDiscardOpen(false)
    navigate(pendingExit)
  }, [discard, navigate, pendingExit])

  const chooseFile = useCallback((file: File) => {
    setError(null)
    selectSource(file)
  }, [selectSource, setError])

  const handleRecorded = useCallback((file: File) => {
    chooseFile(file)
  }, [chooseFile])

  const handleRecorderUpload = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleEditorContinue = useCallback((result: EditorResult) => {
    setExport(result)
    setStage('details')
    navigate(createStagePath('details'))
  }, [navigate, setExport, setStage])

  const handleDetailsChange = useCallback((details: PublishWorkflowDetails) => {
    setDetails(details)
  }, [setDetails])

  const handleUploadStateChange = useCallback((upload: PublishWorkflowState) => {
    setUpload({ ...upload, updatedAt: new Date().toISOString() })
  }, [setUpload])

  const handleTerminalResult = useCallback((result: PublishTerminalResult) => {
    complete(result)
    setStage('result')
    navigate(createStagePath('result'))
  }, [complete, navigate, setStage])

  const startAnother = useCallback(async () => {
    await discard()
    navigate(createStagePath('source'), { replace: true })
  }, [discard, navigate])

  const viewPublished = useCallback(() => {
    if (!state.session.result) return
    const postId = state.session.result.postId
    void discard().then(() => navigate(`/watch/${postId}`))
  }, [discard, navigate, state.session.result])

  let content: ReactNode

  if (!state.hydrated) {
    content = (
      <div className="create-workflow-scope grid h-dvh place-items-center bg-[var(--create-bg)] text-white" role="status" aria-live="polite">
        <div className="text-center">
          <LoaderCircle size={30} className="mx-auto animate-spin text-[var(--create-primary)]" />
          <p className="mt-4 text-sm font-semibold">Restoring your Create session</p>
          <p className="mt-1 text-xs text-white/45">Checking saved edits on this device.</p>
        </div>
      </div>
    )
  } else if (sourceFile && !state.session.source) {
    content = (
      <CreateShell stage="source" onClose={() => requestExit('/')} notice={notice} error={state.error} persistenceStatus={state.persistenceStatus}>
        <div className="grid min-h-full place-items-center px-5 text-center">
          <div>
            <LoaderCircle size={32} className="mx-auto animate-spin text-[var(--create-primary)]" />
            <h2 className="mt-5 text-lg font-bold">Opening your video</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/55">Checking the media track and duration before opening the editor.</p>
            <button type="button" onClick={() => { clearSource(); setError(null) }} className="mt-6 min-h-11 rounded-xl border border-white/15 px-5 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-primary)]">Cancel</button>
          </div>
        </div>
      </CreateShell>
    )
  } else if (stage === 'editor' && source) {
    content = (
      <VideoEditor
        source={source}
        initialProject={editorProject}
        onClose={() => navigateStage('source')}
        onContinue={handleEditorContinue}
        onProjectChange={setProject}
        initialDetails={state.session.details}
        onDetailsChange={handleDetailsChange}
        statusMessage={notice}
      />
    )
  } else if (stage === 'details' && publishResult) {
    content = (
      <PublishComposer
        result={publishResult}
        initialCaption={state.session.details.caption}
        initialVisibility={state.session.details.visibility}
        statusMessage={notice}
        onBack={() => navigateStage('editor')}
        onDetailsChange={handleDetailsChange}
        onUploadStateChange={handleUploadStateChange}
        onTerminalResult={handleTerminalResult}
      />
    )
  } else if (stage === 'result' && state.session.result) {
    content = (
      <CreateResultStage
        result={state.session.result}
        notice={notice}
        persistenceStatus={state.persistenceStatus}
        onView={viewPublished}
        onStartAnother={() => void startAnother()}
        onClose={() => requestExit('/')}
      />
    )
  } else {
    content = (
      <VideoRecorder
        initialProject={recorderSeed}
        onClose={() => requestExit('/')}
        onUpload={handleRecorderUpload}
        onRecorded={handleRecorded}
        onProjectChange={project => {
          recorderProjectRef.current = project
          setRecorderSeed(project)
        }}
        statusMessage={notice}
      />
    )
  }

  return (
    <div className="create-workflow-scope">
      {content}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        aria-label="Choose a video from your device"
        onChange={event => {
          const file = event.target.files?.[0]
          if (file) chooseFile(file)
          event.target.value = ''
        }}
      />
      <CreateDiscardDialog
        open={discardOpen}
        busy={discardBusy}
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => void confirmDiscard()}
      />
    </div>
  )
}
