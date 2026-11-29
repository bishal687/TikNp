import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { EditorProject, EditorResult } from '../editor/types'
import {
  createCapabilities,
  createInitialCreateSession,
  createInitialCreateSessionState,
  createSessionReducer,
  hasUnsavedCreateWork,
  restoreCreateCheckpoint,
  shouldPersistCreateSession,
  type CreateCapabilities,
  type CreatePublishingDetails,
  type CreateSessionState,
  type CreateStage,
  type CreateTerminalResult,
  type CreateUploadRecovery,
  type CreateSourceMetadata,
} from './model'
import {
  createIndexedDbCreateCheckpointStorage,
  type CreateCheckpointStorage,
} from './storage'

interface CreateSessionContextValue {
  state: CreateSessionState
  capabilities: CreateCapabilities
  hasUnsavedWork: boolean
  selectSource: (file: File) => void
  setSource: (file: File, metadata: CreateSourceMetadata) => void
  clearSource: () => void
  setProject: (project: EditorProject, localFile?: File | null) => void
  setExport: (result: EditorResult) => void
  setDetails: (details: CreatePublishingDetails) => void
  setUpload: (upload: CreateUploadRecovery) => void
  complete: (result: CreateTerminalResult) => void
  setStage: (stage: CreateStage) => void
  setError: (error: string | null) => void
  discard: () => Promise<void>
}

const CreateSessionContext = createContext<CreateSessionContextValue | null>(null)

export function CreateSessionProvider({
  children,
  storage,
}: {
  children: ReactNode
  storage?: CreateCheckpointStorage
}) {
  const [checkpointStorage] = useState<CreateCheckpointStorage>(
    () => storage ?? createIndexedDbCreateCheckpointStorage(),
  )
  const [state, dispatch] = useReducer(createSessionReducer, undefined, () => createInitialCreateSessionState())
  const stateRef = useRef(state)
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve())
  stateRef.current = state

  useEffect(() => {
    let active = true
    void checkpointStorage.loadLatest()
      .then(checkpoint => {
        if (!active) return
        dispatch({ type: 'HYDRATE', restored: checkpoint ? restoreCreateCheckpoint(checkpoint) : null })
      })
      .catch(() => {
        if (!active) return
        dispatch({
          type: 'HYDRATE',
          restored: null,
          warning: 'Create session storage is unavailable. Keep this tab open; reloading may lose your selected media.',
        })
      })
      .finally(() => {
        if (!active) return
        void checkpointStorage.cleanupAbandonedSessions().catch(() => {})
      })
    return () => { active = false }
  }, [checkpointStorage])

  const shouldPersist = shouldPersistCreateSession(state)
  useEffect(() => {
    if (!state.hydrated || !shouldPersist) return
    let active = true
    const timer = window.setTimeout(() => {
      const snapshot = stateRef.current
      dispatch({ type: 'SET_PERSISTENCE', status: 'saving', warning: null })
      saveQueueRef.current = saveQueueRef.current
        .then(() => {
          if (stateRef.current.session !== snapshot.session || stateRef.current.assets !== snapshot.assets) return null
          return checkpointStorage.save(snapshot.session, snapshot.assets)
        })
        .then(result => {
          if (!active || !result) return
          dispatch({ type: 'SET_PERSISTENCE', status: result.status, warning: result.warning })
        })
        .catch(() => {
          if (!active) return
          dispatch({
            type: 'SET_PERSISTENCE',
            status: 'unavailable',
            warning: 'Create session storage is unavailable. Keep this tab open; reloading may lose your selected media.',
          })
        })
    }, 450)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [checkpointStorage, shouldPersist, state.hydrated, state.session, state.assets])

  const selectSource = useCallback((file: File) => dispatch({ type: 'SELECT_SOURCE', file }), [])
  const setSource = useCallback((file: File, metadata: CreateSourceMetadata) => {
    dispatch({ type: 'SET_SOURCE', file, metadata })
  }, [])
  const deleteCheckpoint = useCallback((sessionId: string) => {
    saveQueueRef.current = saveQueueRef.current
      .then(() => checkpointStorage.discard(sessionId))
      .catch(() => {})
    return saveQueueRef.current
  }, [checkpointStorage])
  const clearSource = useCallback(() => {
    const sessionId = stateRef.current.session.id
    dispatch({ type: 'CLEAR_SOURCE' })
    void deleteCheckpoint(sessionId)
  }, [deleteCheckpoint])
  const setProject = useCallback((project: EditorProject, localFile?: File | null) => {
    dispatch({ type: 'SET_PROJECT', project, localFile })
  }, [])
  const setExport = useCallback((result: EditorResult) => dispatch({ type: 'SET_EXPORT', result }), [])
  const setDetails = useCallback((details: CreatePublishingDetails) => dispatch({ type: 'SET_DETAILS', details }), [])
  const setUpload = useCallback((upload: CreateUploadRecovery) => dispatch({ type: 'SET_UPLOAD', upload }), [])
  const complete = useCallback((result: CreateTerminalResult) => dispatch({ type: 'SET_RESULT', result }), [])
  const setStage = useCallback((stage: CreateStage) => dispatch({ type: 'SET_STAGE', stage }), [])
  const setError = useCallback((error: string | null) => dispatch({ type: 'SET_ERROR', error }), [])
  const discard = useCallback(async () => {
    const sessionId = stateRef.current.session.id
    await deleteCheckpoint(sessionId)
    dispatch({ type: 'RESET', session: createInitialCreateSession() })
  }, [deleteCheckpoint])

  const capabilities = useMemo(
    () => createCapabilities(state.session, state.assets),
    [state.session, state.assets],
  )
  const hasUnsavedWork = useMemo(() => hasUnsavedCreateWork(state), [state])
  const value = useMemo<CreateSessionContextValue>(() => ({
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
  }), [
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
  ])

  return <CreateSessionContext.Provider value={value}>{children}</CreateSessionContext.Provider>
}

export function useCreateSession(): CreateSessionContextValue {
  const context = useContext(CreateSessionContext)
  if (!context) throw new Error('useCreateSession must be used inside CreateSessionProvider.')
  return context
}
