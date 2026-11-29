import type { EditorProject, EditorResult, MusicSelection } from '../editor/types'
import { FILTERS, PRESETS } from '../editor/model.ts'

export const CREATE_SESSION_VERSION = 1
export const CREATE_STAGES = ['source', 'editor', 'preview', 'details', 'result'] as const

export type CreateStage = (typeof CREATE_STAGES)[number]
export type CreateAssetKind = 'source' | 'export' | 'cover' | 'local-audio'
export type CreateMediaStatus = 'none' | 'complete' | 'missing'
export type CreatePersistenceStatus = 'idle' | 'saving' | 'saved' | 'metadata-only' | 'unavailable'
export type CreateVisibility = 'public' | 'followers_only' | 'private'
export type CreateUploadStep = 'idle' | 'selecting' | 'uploading' | 'processing' | 'publishing' | 'success' | 'error'

export type SerializableMusicSelection = Omit<MusicSelection, 'localFile'>
export type SerializableEditorProject = Omit<EditorProject, 'music'> & {
  music: SerializableMusicSelection | null
}

export interface CreateFileMetadata {
  name: string
  type: string
  size: number
  lastModified: number
}

export interface CreateSourceMetadata extends CreateFileMetadata {
  duration: number
  width: number
  height: number
}

export interface CreateExportMetadata extends CreateFileMetadata {
  duration: number
  width: number
  height: number
  cover: CreateFileMetadata | null
}

export interface CreatePublishingDetails {
  caption: string
  visibility: CreateVisibility
}

export interface CreateUploadRecovery {
  step: CreateUploadStep
  postId: string | null
  mediaId: string | null
  error: string | null
  updatedAt: string
}

export interface CreateTerminalResult {
  kind: 'published'
  postId: string
  completedAt: string
}

export interface CreateSessionData {
  id: string
  version: typeof CREATE_SESSION_VERSION
  stage: CreateStage
  createdAt: string
  updatedAt: string
  source: CreateSourceMetadata | null
  editorProject: SerializableEditorProject | null
  export: CreateExportMetadata | null
  details: CreatePublishingDetails
  upload: CreateUploadRecovery | null
  result: CreateTerminalResult | null
}

export interface CreateSessionRecord extends CreateSessionData {
  mediaStatus: CreateMediaStatus
  mediaError: string | null
}

export interface CreateRuntimeAssets {
  sourceFile: File | null
  exportFile: File | null
  coverFile: File | null
  localMusicFile: File | null
}

export interface CreateCapabilities {
  hasSource: boolean
  hasProject: boolean
  hasExport: boolean
  hasResult: boolean
}

export interface RestoredCreateSession {
  session: CreateSessionData
  assets: CreateRuntimeAssets
  warning: string | null
}

export interface CreateStoredCheckpoint {
  record: CreateSessionRecord
  assets: Partial<Record<CreateAssetKind, File>>
}

export interface CreateSessionState {
  session: CreateSessionData
  assets: CreateRuntimeAssets
  hydrated: boolean
  persistenceStatus: CreatePersistenceStatus
  persistenceWarning: string | null
  restoredWarning: string | null
  error: string | null
}

export type CreateSessionAction =
  | { type: 'HYDRATE'; restored: RestoredCreateSession | null; warning?: string | null }
  | { type: 'SELECT_SOURCE'; file: File }
  | { type: 'SET_SOURCE'; file: File; metadata: CreateSourceMetadata }
  | { type: 'CLEAR_SOURCE' }
  | { type: 'SET_PROJECT'; project: EditorProject; localFile?: File | null }
  | { type: 'SET_EXPORT'; result: EditorResult }
  | { type: 'SET_DETAILS'; details: CreatePublishingDetails }
  | { type: 'SET_UPLOAD'; upload: CreateUploadRecovery }
  | { type: 'SET_RESULT'; result: CreateTerminalResult }
  | { type: 'SET_STAGE'; stage: CreateStage }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'SET_PERSISTENCE'; status: CreatePersistenceStatus; warning: string | null }
  | { type: 'RESET'; session: CreateSessionData }

const EMPTY_ASSETS: CreateRuntimeAssets = {
  sourceFile: null,
  exportFile: null,
  coverFile: null,
  localMusicFile: null,
}

export function parseCreateStage(value: string | null | undefined): CreateStage | null {
  return CREATE_STAGES.includes(value as CreateStage) ? value as CreateStage : null
}

export function createStagePath(stage: CreateStage): string {
  return `/create?stage=${stage}`
}

export function createCapabilities(session: CreateSessionData, assets: CreateRuntimeAssets): CreateCapabilities {
  return {
    hasSource: !!assets.sourceFile && !!session.source,
    hasProject: !!session.editorProject,
    hasExport: !!assets.exportFile && !!session.export && !!session.editorProject,
    hasResult: !!session.result,
  }
}

export function canEnterCreateStage(stage: CreateStage, capabilities: CreateCapabilities): boolean {
  switch (stage) {
    case 'source':
      return true
    case 'editor':
      return capabilities.hasSource
    case 'preview':
      return capabilities.hasSource && capabilities.hasProject && capabilities.hasExport
    case 'details':
      return capabilities.hasSource && capabilities.hasProject && capabilities.hasExport
    case 'result':
      return capabilities.hasResult
  }
}

export function furthestValidCreateStage(capabilities: CreateCapabilities): CreateStage {
  if (capabilities.hasResult) return 'result'
  if (capabilities.hasSource && capabilities.hasProject && capabilities.hasExport) return 'details'
  if (capabilities.hasSource) return 'editor'
  return 'source'
}

export function resolveCreateStage(requested: CreateStage | null, capabilities: CreateCapabilities): CreateStage {
  if (requested && canEnterCreateStage(requested, capabilities)) return requested
  return furthestValidCreateStage(capabilities)
}

export function previousCreateStage(stage: CreateStage): CreateStage | null {
  if (stage === 'source') return null
  if (stage === 'result') return 'details'
  return CREATE_STAGES[CREATE_STAGES.indexOf(stage) - 1] ?? null
}

export function nextCreateStage(stage: CreateStage, capabilities: CreateCapabilities): CreateStage | null {
  if (stage === 'source') return capabilities.hasSource ? 'editor' : null
  if (stage === 'editor') return capabilities.hasExport && capabilities.hasProject ? 'preview' : null
  if (stage === 'preview') return capabilities.hasExport ? 'details' : null
  if (stage === 'details') return capabilities.hasResult ? 'result' : null
  return null
}

export function serializeMusic(music: MusicSelection | null): SerializableMusicSelection | null {
  if (!music) return null
  return {
    source: music.source,
    id: music.id,
    title: music.title,
    artist: music.artist,
    audioUrl: music.audioUrl,
    license: music.license,
    licenseUrl: music.licenseUrl,
    sourceUrl: music.sourceUrl,
    duration: music.duration,
    offset: music.offset,
    volume: music.volume,
    generatorId: music.generatorId,
  }
}

export function serializeEditorProject(project: EditorProject): SerializableEditorProject {
  return {
    trimStart: project.trimStart,
    trimEnd: project.trimEnd,
    filter: project.filter,
    intensity: project.intensity,
    overlays: project.overlays.map(overlay => ({ ...overlay })),
    music: serializeMusic(project.music),
    originalVolume: project.originalVolume,
    coverTime: project.coverTime,
    presetId: project.presetId,
    presetIntensity: project.presetIntensity,
  }
}

export function deserializeEditorProject(
  project: SerializableEditorProject,
  localMusicFile: File | null,
): EditorProject {
  const music = project.music
    ? {
        ...project.music,
        ...(project.music.source === 'local' && localMusicFile ? { localFile: localMusicFile } : {}),
      }
    : null
  return { ...project, overlays: project.overlays.map(overlay => ({ ...overlay })), music }
}

export function createFileMetadata(file: File): CreateFileMetadata {
  return {
    name: file.name,
    type: file.type,
    size: file.size,
    lastModified: file.lastModified,
  }
}

export function createExportMetadata(result: EditorResult): CreateExportMetadata {
  return {
    ...createFileMetadata(result.file),
    duration: result.duration,
    width: result.width,
    height: result.height,
    cover: createFileMetadata(result.cover),
  }
}

export function createInitialCreateSession(
  now = Date.now(),
  id?: string,
): CreateSessionData {
  const timestamp = new Date(now).toISOString()
  const sessionId = id ?? globalThis.crypto?.randomUUID?.() ?? `create-${now}-${Math.random().toString(36).slice(2)}`
  return {
    id: sessionId,
    version: CREATE_SESSION_VERSION,
    stage: 'source',
    createdAt: timestamp,
    updatedAt: timestamp,
    source: null,
    editorProject: null,
    export: null,
    details: { caption: '', visibility: 'public' },
    upload: null,
    result: null,
  }
}

export function createInitialCreateSessionState(
  now = Date.now(),
  id?: string,
): CreateSessionState {
  return {
    session: createInitialCreateSession(now, id),
    assets: { ...EMPTY_ASSETS },
    hydrated: false,
    persistenceStatus: 'idle',
    persistenceWarning: null,
    restoredWarning: null,
    error: null,
  }
}

export function hasUnsavedCreateWork(state: CreateSessionState): boolean {
  const { session, assets } = state
  if (session.result) return false
  return !!assets.sourceFile
    || !!session.source
    || !!session.editorProject
    || !!session.export
    || !!session.upload
    || session.details.caption.length > 0
    || session.details.visibility !== 'public'
}

export function shouldPersistCreateSession(state: CreateSessionState): boolean {
  const { session, assets } = state
  return !!assets.sourceFile
    || !!session.source
    || !!session.editorProject
    || !!session.export
    || !!session.result
    || session.details.caption.length > 0
    || session.details.visibility !== 'public'
}

function touch(session: CreateSessionData): CreateSessionData {
  return { ...session, updatedAt: new Date().toISOString() }
}

function resetDownstream(session: CreateSessionData): CreateSessionData {
  return {
    ...session,
    editorProject: null,
    export: null,
    upload: null,
    result: null,
    details: { caption: '', visibility: 'public' },
  }
}

export function createSessionReducer(state: CreateSessionState, action: CreateSessionAction): CreateSessionState {
  switch (action.type) {
    case 'HYDRATE':
      return {
        ...state,
        session: action.restored?.session ?? state.session,
        assets: action.restored?.assets ?? { ...EMPTY_ASSETS },
        hydrated: true,
        restoredWarning: action.restored?.warning ?? action.warning ?? null,
        persistenceWarning: action.warning ?? null,
        persistenceStatus: action.warning ? 'unavailable' : state.persistenceStatus,
      }
    case 'SELECT_SOURCE':
      return {
        ...state,
        session: touch({ ...resetDownstream(state.session), stage: 'source', source: null }),
        assets: { ...EMPTY_ASSETS, sourceFile: action.file },
        error: null,
      }
    case 'SET_SOURCE':
      return {
        ...state,
        session: touch({ ...state.session, source: action.metadata }),
        assets: { ...state.assets, sourceFile: action.file },
        error: null,
      }
    case 'CLEAR_SOURCE':
      return {
        ...state,
        session: touch({ ...resetDownstream(state.session), stage: 'source', source: null }),
        assets: { ...EMPTY_ASSETS },
      }
    case 'SET_PROJECT': {
      const project = serializeEditorProject(action.project)
      if (JSON.stringify(project) === JSON.stringify(state.session.editorProject)) return state
      return {
        ...state,
        session: touch({
          ...state.session,
          editorProject: project,
          export: null,
          upload: null,
          result: null,
        }),
        assets: {
          ...state.assets,
          exportFile: null,
          coverFile: null,
          localMusicFile: action.localFile ?? null,
        },
      }
    }
    case 'SET_EXPORT':
      return {
        ...state,
        session: touch({
          ...state.session,
          editorProject: serializeEditorProject(action.result.project),
          export: createExportMetadata(action.result),
          upload: null,
          result: null,
        }),
        assets: {
          ...state.assets,
          exportFile: action.result.file,
          coverFile: action.result.cover,
          localMusicFile: action.result.project.music?.localFile ?? null,
        },
        error: null,
      }
    case 'SET_DETAILS':
      return {
        ...state,
        session: touch({ ...state.session, details: { ...action.details } }),
      }
    case 'SET_UPLOAD':
      return {
        ...state,
        session: touch({ ...state.session, upload: { ...action.upload } }),
      }
    case 'SET_RESULT':
      return {
        ...state,
        session: touch({ ...state.session, result: action.result, stage: 'result' }),
        error: null,
      }
    case 'SET_STAGE': {
      const capabilities = createCapabilities(state.session, state.assets)
      if (!canEnterCreateStage(action.stage, capabilities)) return state
      if (state.session.stage === action.stage) return state
      return { ...state, session: touch({ ...state.session, stage: action.stage }) }
    }
    case 'SET_ERROR':
      return { ...state, error: action.error }
    case 'SET_PERSISTENCE':
      return {
        ...state,
        persistenceStatus: action.status,
        persistenceWarning: action.warning,
      }
    case 'RESET':
      return {
        ...state,
        session: action.session,
        assets: { ...EMPTY_ASSETS },
        restoredWarning: null,
        persistenceWarning: null,
        persistenceStatus: 'idle',
        error: null,
      }
  }
}

function isFileMetadata(value: unknown): value is CreateFileMetadata {
  if (!value || typeof value !== 'object') return false
  const file = value as Partial<CreateFileMetadata>
  return typeof file.name === 'string'
    && typeof file.type === 'string'
    && typeof file.size === 'number'
    && Number.isFinite(file.size)
    && file.size >= 0
    && typeof file.lastModified === 'number'
    && Number.isFinite(file.lastModified)
}

function isSourceMetadata(value: unknown): value is CreateSourceMetadata {
  if (!isFileMetadata(value)) return false
  const source = value as Partial<CreateSourceMetadata>
  return typeof source.duration === 'number'
    && Number.isFinite(source.duration)
    && source.duration > 0
    && typeof source.width === 'number'
    && Number.isInteger(source.width)
    && source.width > 0
    && typeof source.height === 'number'
    && Number.isInteger(source.height)
    && source.height > 0
}

function isExportMetadata(value: unknown): value is CreateExportMetadata {
  if (!isSourceMetadata(value)) return false
  const exported = value as Partial<CreateExportMetadata>
  return exported.cover === null || isFileMetadata(exported.cover)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isOverlay(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const overlay = value as Record<string, unknown>
  return typeof overlay.id === 'string'
    && typeof overlay.text === 'string'
    && typeof overlay.color === 'string'
    && isFiniteNumber(overlay.x)
    && isFiniteNumber(overlay.y)
    && isFiniteNumber(overlay.size)
    && overlay.size > 0
    && (overlay.style === 'plain' || overlay.style === 'outline' || overlay.style === 'caption')
    && isFiniteNumber(overlay.start)
    && isFiniteNumber(overlay.end)
}

function isSerializableMusic(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const music = value as Record<string, unknown>
  return (music.source === 'builtin' || music.source === 'commons' || music.source === 'local')
    && typeof music.id === 'string'
    && typeof music.title === 'string'
    && typeof music.artist === 'string'
    && typeof music.license === 'string'
    && isFiniteNumber(music.offset)
    && isFiniteNumber(music.volume)
    && (music.audioUrl === undefined || typeof music.audioUrl === 'string')
    && (music.licenseUrl === undefined || typeof music.licenseUrl === 'string')
    && (music.sourceUrl === undefined || typeof music.sourceUrl === 'string')
    && (music.duration === undefined || isFiniteNumber(music.duration))
    && (music.generatorId === undefined || typeof music.generatorId === 'string')
}

function isSerializableProject(value: unknown): value is SerializableEditorProject {
  if (!value || typeof value !== 'object') return false
  const project = value as Partial<SerializableEditorProject>
  return isFiniteNumber(project.trimStart)
    && isFiniteNumber(project.trimEnd)
    && project.trimEnd > project.trimStart
    && FILTERS.some(filter => filter.id === project.filter)
    && isFiniteNumber(project.intensity)
    && Array.isArray(project.overlays)
    && project.overlays.every(isOverlay)
    && (project.music === null || isSerializableMusic(project.music))
    && isFiniteNumber(project.originalVolume)
    && isFiniteNumber(project.coverTime)
    && PRESETS.some(preset => preset.id === project.presetId)
    && isFiniteNumber(project.presetIntensity)
}

function isVisibility(value: unknown): value is CreateVisibility {
  return value === 'public' || value === 'followers_only' || value === 'private'
}

function isUploadStep(value: unknown): value is CreateUploadStep {
  return value === 'idle'
    || value === 'selecting'
    || value === 'uploading'
    || value === 'processing'
    || value === 'publishing'
    || value === 'success'
    || value === 'error'
}

function safeUpload(value: unknown): CreateUploadRecovery | null {
  if (!value || typeof value !== 'object' || !isUploadStep((value as { step?: unknown }).step)) return null
  const upload = value as Partial<CreateUploadRecovery>
  return {
    step: upload.step as CreateUploadStep,
    postId: typeof upload.postId === 'string' ? upload.postId : null,
    mediaId: typeof upload.mediaId === 'string' ? upload.mediaId : null,
    error: typeof upload.error === 'string' ? upload.error : null,
    updatedAt: typeof upload.updatedAt === 'string' ? upload.updatedAt : new Date(0).toISOString(),
  }
}

export function restoreCreateCheckpoint(checkpoint: CreateStoredCheckpoint): RestoredCreateSession | null {
  const { record, assets } = checkpoint
  if (!record || record.version !== CREATE_SESSION_VERSION || typeof record.id !== 'string' || !record.id) return null
  if (!parseCreateStage(record.stage)) return null
  if (typeof record.createdAt !== 'string' || typeof record.updatedAt !== 'string') return null
  if (record.mediaStatus !== 'none' && record.mediaStatus !== 'complete' && record.mediaStatus !== 'missing') return null

  const storedAssets = record.mediaStatus === 'missing' ? {} : assets
  const sourceFile = storedAssets.source ?? null
  const hasValidSource = !!sourceFile && isSourceMetadata(record.source)
  const exportFile = isExportMetadata(record.export) ? storedAssets.export ?? null : null
  const coverFile = isExportMetadata(record.export) && record.export.cover ? storedAssets.cover ?? null : null
  const project = isSerializableProject(record.editorProject) ? record.editorProject : null
  const localMusicFile = project?.music?.source === 'local' ? storedAssets['local-audio'] ?? null : null
  const warnings: string[] = []

  if (sourceFile && !hasValidSource) {
    warnings.push('The selected video was saved, but its media details need to be checked again before editing.')
  }

  if (record.mediaStatus === 'missing') {
    warnings.push('Editing details were saved, but this browser did not retain the media files. Select the video again before continuing.')
  }
  if (record.editorProject && !project) {
    warnings.push('Some saved editing details could not be read and were not restored.')
  }
  if (record.source && !sourceFile) {
    warnings.push('The saved source video is unavailable. Select it again to restore the editing workflow.')
  }
  if (record.export && !exportFile) {
    warnings.push('The saved export is unavailable. Return to the editor and export the video again.')
  }
  if (project?.music?.source === 'local' && !localMusicFile) {
    warnings.push('The saved local audio file is unavailable, so local music was removed from the restored project.')
  }

  const restoredProject = project
    ? localMusicFile || project.music?.source !== 'local'
      ? { ...project, overlays: project.overlays.map(overlay => ({ ...overlay })) }
      : { ...project, music: null, overlays: project.overlays.map(overlay => ({ ...overlay })) }
    : null
  const result = record.result?.kind === 'published'
    && typeof record.result.postId === 'string'
    && record.result.postId.length > 0
    && typeof record.result.completedAt === 'string'
    ? { kind: 'published' as const, postId: record.result.postId, completedAt: record.result.completedAt }
    : null
  const session: CreateSessionData = {
    id: record.id,
    version: CREATE_SESSION_VERSION,
    stage: 'source',
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    source: sourceFile && isSourceMetadata(record.source) ? { ...record.source } : null,
    editorProject: hasValidSource ? restoredProject : null,
    export: hasValidSource && exportFile && isExportMetadata(record.export) ? { ...record.export } : null,
    details: {
      caption: typeof record.details?.caption === 'string' ? record.details.caption : '',
      visibility: isVisibility(record.details?.visibility) ? record.details.visibility : 'public',
    },
    upload: safeUpload(record.upload),
    result,
  }
  const runtimeAssets: CreateRuntimeAssets = {
    sourceFile,
    exportFile: session.export ? exportFile : null,
    coverFile: session.export ? coverFile : null,
    localMusicFile: session.editorProject?.music?.source === 'local' ? localMusicFile : null,
  }
  session.stage = resolveCreateStage(parseCreateStage(record.stage), createCapabilities(session, runtimeAssets))

  return {
    session,
    assets: runtimeAssets,
    warning: warnings.length > 0 ? warnings.join(' ') : null,
  }
}
