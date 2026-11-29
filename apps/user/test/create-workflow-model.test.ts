import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createInitialProject } from '../src/features/create/editor/model.ts'
import type { EditorProject, EditorResult, MusicSelection } from '../src/features/create/editor/types.ts'
import {
  canEnterCreateStage,
  createCapabilities,
  createInitialCreateSessionState,
  createSessionReducer,
  deserializeEditorProject,
  furthestValidCreateStage,
  hasUnsavedCreateWork,
  nextCreateStage,
  parseCreateStage,
  previousCreateStage,
  resolveCreateStage,
  restoreCreateCheckpoint,
  serializeEditorProject,
  shouldPersistCreateSession,
  type CreateCapabilities,
  type CreateSessionState,
} from '../src/features/create/workflow/model.ts'

const sourceFile = new File([new Uint8Array([1, 2, 3])], 'source.mp4', { type: 'video/mp4', lastModified: 10 })
const exportFile = new File([new Uint8Array([4, 5, 6])], 'export.mp4', { type: 'video/mp4', lastModified: 20 })
const coverFile = new File([new Uint8Array([7])], 'cover.jpg', { type: 'image/jpeg', lastModified: 30 })
const localAudioFile = new File([new Uint8Array([8])], 'music.mp3', { type: 'audio/mpeg', lastModified: 40 })
const localMusic: MusicSelection = {
  source: 'local',
  id: 'local-music',
  title: 'Local track',
  artist: 'Creator',
  license: 'User-provided audio',
  offset: 0,
  volume: 0.5,
  localFile: localAudioFile,
}
const project: EditorProject = { ...createInitialProject(8), music: localMusic, coverTime: 1 }
const result: EditorResult = {
  file: exportFile,
  cover: coverFile,
  duration: 8,
  width: 1080,
  height: 1920,
  project,
}

function stateWithExport(): CreateSessionState {
  let state = createInitialCreateSessionState(0, 'session-1')
  state = createSessionReducer(state, { type: 'SELECT_SOURCE', file: sourceFile })
  state = createSessionReducer(state, {
    type: 'SET_SOURCE',
    file: sourceFile,
    metadata: { name: sourceFile.name, type: sourceFile.type, size: sourceFile.size, lastModified: 10, duration: 8, width: 1080, height: 1920 },
  })
  state = createSessionReducer(state, { type: 'SET_PROJECT', project, localFile: localAudioFile })
  state = createSessionReducer(state, { type: 'SET_EXPORT', result })
  return state
}

const noCapabilities: CreateCapabilities = { hasSource: false, hasProject: false, hasExport: false, hasResult: false }
const sourceCapabilities: CreateCapabilities = { ...noCapabilities, hasSource: true }
const exportCapabilities: CreateCapabilities = { ...sourceCapabilities, hasProject: true, hasExport: true }

describe('Create workflow stage validation', () => {
  it('parses only supported stages', () => {
    assert.equal(parseCreateStage('source'), 'source')
    assert.equal(parseCreateStage('editor'), 'editor')
    assert.equal(parseCreateStage('preview'), 'preview')
    assert.equal(parseCreateStage('details'), 'details')
    assert.equal(parseCreateStage('result'), 'result')
    assert.equal(parseCreateStage('timeline'), null)
    assert.equal(parseCreateStage(null), null)
  })

  it('requires source, project, export, and confirmed result capabilities', () => {
    assert.equal(canEnterCreateStage('source', noCapabilities), true)
    assert.equal(canEnterCreateStage('editor', noCapabilities), false)
    assert.equal(canEnterCreateStage('editor', sourceCapabilities), true)
    assert.equal(canEnterCreateStage('preview', sourceCapabilities), false)
    assert.equal(canEnterCreateStage('preview', exportCapabilities), true)
    assert.equal(canEnterCreateStage('details', exportCapabilities), true)
    assert.equal(canEnterCreateStage('result', exportCapabilities), false)
    assert.equal(canEnterCreateStage('result', { ...exportCapabilities, hasResult: true }), true)
  })

  it('redirects invalid or ahead-of-capability stages to the furthest valid stage', () => {
    assert.equal(resolveCreateStage('details', noCapabilities), 'source')
    assert.equal(resolveCreateStage('preview', sourceCapabilities), 'editor')
    assert.equal(resolveCreateStage('result', exportCapabilities), 'details')
    assert.equal(resolveCreateStage('source', exportCapabilities), 'source')
    assert.equal(furthestValidCreateStage({ ...exportCapabilities, hasResult: true }), 'result')
  })

  it('moves through major stages without treating editor tools as stages', () => {
    assert.equal(previousCreateStage('source'), null)
    assert.equal(previousCreateStage('editor'), 'source')
    assert.equal(previousCreateStage('preview'), 'editor')
    assert.equal(previousCreateStage('details'), 'preview')
    assert.equal(nextCreateStage('source', noCapabilities), null)
    assert.equal(nextCreateStage('source', sourceCapabilities), 'editor')
    assert.equal(nextCreateStage('editor', exportCapabilities), 'preview')
    assert.equal(nextCreateStage('preview', exportCapabilities), 'details')
  })
})

describe('Create workflow serializable session', () => {
  it('keeps runtime files and object URLs out of serialized project metadata', () => {
    const serialized = serializeEditorProject(project)
    assert.equal('localFile' in serialized.music!, false)
    const json = JSON.stringify(serialized)
    assert.equal(json.includes('localFile'), false)
    assert.equal(json.includes('blob:'), false)
    assert.equal(json.includes('uploadUrl'), false)
    assert.equal(json.includes('access_token'), false)
    assert.equal(deserializeEditorProject(serialized, localAudioFile).music?.localFile, localAudioFile)
  })

  it('clears downstream work when a new source is selected', () => {
    const state = createSessionReducer(stateWithExport(), { type: 'SELECT_SOURCE', file: sourceFile })
    assert.equal(state.session.source, null)
    assert.equal(state.session.editorProject, null)
    assert.equal(state.session.export, null)
    assert.equal(state.session.upload, null)
    assert.equal(state.session.result, null)
    assert.equal(state.assets.sourceFile, sourceFile)
    assert.equal(state.assets.exportFile, null)
    assert.equal(shouldPersistCreateSession(state), true)
  })

  it('preserves an export for identical project checkpoints and invalidates changed edits', () => {
    const state = stateWithExport()
    assert.equal(createSessionReducer(state, { type: 'SET_PROJECT', project, localFile: localAudioFile }), state)
    const changed = createSessionReducer(state, {
      type: 'SET_PROJECT',
      project: { ...project, originalVolume: 0.4 },
      localFile: localAudioFile,
    })
    assert.equal(changed.session.export, null)
    assert.equal(changed.assets.exportFile, null)
    assert.equal(changed.session.editorProject?.originalVolume, 0.4)
  })

  it('does not consider a confirmed published result unsaved', () => {
    const state = createSessionReducer(stateWithExport(), {
      type: 'SET_RESULT',
      result: { kind: 'published', postId: 'post-1', completedAt: '2026-11-29T00:00:00.000Z' },
    })
    assert.equal(state.session.stage, 'result')
    assert.equal(hasUnsavedCreateWork(state), false)
  })
})

describe('Create workflow checkpoint restoration', () => {
  it('restores complete media and resolves a valid details stage', () => {
    const state = stateWithExport()
    const restored = restoreCreateCheckpoint({
      record: { ...state.session, stage: 'details', mediaStatus: 'complete', mediaError: null },
      assets: { source: sourceFile, export: exportFile, cover: coverFile, 'local-audio': localAudioFile },
    })
    assert.ok(restored)
    assert.equal(restored.session.stage, 'details')
    assert.equal(restored.assets.sourceFile, sourceFile)
    assert.equal(restored.assets.exportFile, exportFile)
    assert.equal(restored.assets.localMusicFile, localAudioFile)
    assert.equal(restored.warning, null)
    assert.equal(deserializeEditorProject(restored.session.editorProject!, restored.assets.localMusicFile).music?.localFile, localAudioFile)
  })

  it('restores a selected file that was checkpointed before probing', () => {
    let state = createInitialCreateSessionState(0, 'selected-session')
    state = createSessionReducer(state, { type: 'SELECT_SOURCE', file: sourceFile })
    const restored = restoreCreateCheckpoint({
      record: { ...state.session, mediaStatus: 'complete', mediaError: null },
      assets: { source: sourceFile },
    })
    assert.ok(restored)
    assert.equal(restored.session.source, null)
    assert.equal(restored.session.stage, 'source')
    assert.equal(restored.assets.sourceFile, sourceFile)
    assert.match(restored.warning ?? '', /media details need to be checked again/i)
  })

  it('never claims media recovery from a metadata-only checkpoint', () => {
    const state = stateWithExport()
    const restored = restoreCreateCheckpoint({
      record: {
        ...state.session,
        stage: 'details',
        details: { caption: 'Keep this caption', visibility: 'followers_only' },
        mediaStatus: 'missing',
        mediaError: 'Quota exceeded',
      },
      assets: { source: sourceFile, export: exportFile },
    })
    assert.ok(restored)
    assert.equal(restored.session.stage, 'source')
    assert.equal(restored.session.source, null)
    assert.equal(restored.session.editorProject, null)
    assert.equal(restored.session.export, null)
    assert.equal(restored.assets.sourceFile, null)
    assert.equal(restored.assets.exportFile, null)
    assert.deepEqual(restored.session.details, { caption: 'Keep this caption', visibility: 'followers_only' })
    assert.match(restored.warning ?? '', /did not retain the media files/i)
  })

  it('rejects unsupported versions and malformed project data', () => {
    const state = stateWithExport()
    assert.equal(restoreCreateCheckpoint({
      record: { ...state.session, version: 2 as 1, mediaStatus: 'complete', mediaError: null },
      assets: { source: sourceFile, export: exportFile },
    }), null)
    const restored = restoreCreateCheckpoint({
      record: {
        ...state.session,
        editorProject: { ...state.session.editorProject!, filter: 'invalid' as 'original' },
        mediaStatus: 'complete',
        mediaError: null,
      },
      assets: { source: sourceFile, export: exportFile },
    })
    assert.ok(restored)
    assert.equal(restored.session.editorProject, null)
    assert.match(restored.warning ?? '', /could not be read/i)
  })

  it('allows result only when a confirmed published result exists', () => {
    const state = stateWithExport()
    const withoutResult = restoreCreateCheckpoint({
      record: { ...state.session, stage: 'result', result: null, mediaStatus: 'complete', mediaError: null },
      assets: { source: sourceFile, export: exportFile, cover: coverFile, 'local-audio': localAudioFile },
    })
    assert.equal(withoutResult?.session.stage, 'details')
    const withResult = restoreCreateCheckpoint({
      record: {
        ...state.session,
        stage: 'result',
        result: { kind: 'published', postId: 'post-1', completedAt: '2026-11-29T00:00:00.000Z' },
        mediaStatus: 'none',
        mediaError: null,
      },
      assets: {},
    })
    assert.equal(withResult?.session.stage, 'result')
    assert.equal(createCapabilities(withResult!.session, withResult!.assets).hasResult, true)
  })
})
