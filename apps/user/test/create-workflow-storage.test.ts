import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createInitialProject } from '../src/features/create/editor/model.ts'
import {
  createInitialCreateSession,
  createSessionReducer,
  createInitialCreateSessionState,
  type CreateAssetKind,
  type CreateRuntimeAssets,
  type CreateSessionRecord,
} from '../src/features/create/workflow/model.ts'
import {
  ABANDONED_SESSION_RETENTION_MS,
  IndexedDbCreateCheckpointStorage,
  createIndexedDbCreateCheckpointStorage,
  type CreateCheckpointRepository,
} from '../src/features/create/workflow/storage.ts'

interface StoredAsset {
  id: string
  sessionId: string
  kind: CreateAssetKind
  blob: Blob
  name: string
  type: string
  lastModified: number
}

class MemoryRepository implements CreateCheckpointRepository {
  readonly sessions = new Map<string, CreateSessionRecord>()
  readonly assets = new Map<string, StoredAsset>()
  readonly writes: string[] = []
  sessionError: Error | null = null
  assetError: Error | null = null
  readAssetError: Error | null = null

  async putSession(record: CreateSessionRecord): Promise<void> {
    this.writes.push(record.mediaStatus)
    if (this.sessionError) throw this.sessionError
    this.sessions.set(record.id, { ...record })
  }

  async listSessions(): Promise<CreateSessionRecord[]> {
    return [...this.sessions.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async replaceAssets(sessionId: string, assets: Array<{ kind: CreateAssetKind; file: File }>): Promise<void> {
    if (this.assetError) throw this.assetError
    for (const [id, asset] of this.assets) {
      if (asset.sessionId === sessionId) this.assets.delete(id)
    }
    for (const asset of assets) {
      this.assets.set(`${sessionId}:${asset.kind}`, {
        id: `${sessionId}:${asset.kind}`,
        sessionId,
        kind: asset.kind,
        blob: asset.file,
        name: asset.file.name,
        type: asset.file.type,
        lastModified: asset.file.lastModified,
      })
    }
  }

  async listAssets(sessionId: string): Promise<StoredAsset[]> {
    if (this.readAssetError) throw this.readAssetError
    return [...this.assets.values()].filter(asset => asset.sessionId === sessionId)
  }

  async deleteSession(sessionId: string): Promise<void> {
    this.sessions.delete(sessionId)
    for (const [id, asset] of this.assets) {
      if (asset.sessionId === sessionId) this.assets.delete(id)
    }
  }
}

function quotaError(): Error {
  const error = new Error('Storage quota exceeded')
  error.name = 'QuotaExceededError'
  return error
}

function fixture() {
  const sourceFile = new File([new Uint8Array([1, 2])], 'source.mp4', { type: 'video/mp4', lastModified: 1 })
  const exportFile = new File([new Uint8Array([3, 4])], 'export.mp4', { type: 'video/mp4', lastModified: 2 })
  const coverFile = new File([new Uint8Array([5])], 'cover.jpg', { type: 'image/jpeg', lastModified: 3 })
  let state = createInitialCreateSessionState(0, 'session-1')
  state = createSessionReducer(state, { type: 'SELECT_SOURCE', file: sourceFile })
  state = createSessionReducer(state, {
    type: 'SET_SOURCE',
    file: sourceFile,
    metadata: { name: sourceFile.name, type: sourceFile.type, size: sourceFile.size, lastModified: 1, duration: 4, width: 1080, height: 1920 },
  })
  state = createSessionReducer(state, { type: 'SET_PROJECT', project: createInitialProject(4) })
  state = createSessionReducer(state, {
    type: 'SET_EXPORT',
    result: { file: exportFile, cover: coverFile, duration: 4, width: 1080, height: 1920, project: createInitialProject(4) },
  })
  const assets: CreateRuntimeAssets = { sourceFile, exportFile, coverFile, localMusicFile: null }
  return { state, assets }
}

describe('Create checkpoint storage', () => {
  it('writes metadata before media and marks the checkpoint complete only after assets save', async () => {
    const repository = new MemoryRepository()
    const storage = new IndexedDbCreateCheckpointStorage(repository)
    const { state, assets } = fixture()
    const saved = await storage.save(state.session, assets)
    assert.deepEqual(saved, { ok: true, mediaPersisted: true, status: 'saved', warning: null })
    assert.deepEqual(repository.writes, ['missing', 'complete'])
    assert.equal(repository.sessions.get('session-1')?.mediaStatus, 'complete')
    assert.equal(repository.assets.size, 3)
    const loaded = await storage.loadLatest()
    assert.equal(loaded?.assets.source?.name, 'source.mp4')
    assert.equal(loaded?.assets.export?.name, 'export.mp4')
    assert.equal(loaded?.assets.cover?.name, 'cover.jpg')
  })

  it('keeps metadata-only recovery honest when media exceeds quota', async () => {
    const repository = new MemoryRepository()
    repository.assetError = quotaError()
    const storage = new IndexedDbCreateCheckpointStorage(repository)
    const { state, assets } = fixture()
    const saved = await storage.save(state.session, assets)
    assert.equal(saved.ok, true)
    assert.equal(saved.mediaPersisted, false)
    assert.equal(saved.status, 'metadata-only')
    assert.match(saved.warning ?? '', /quota prevented the video or audio files/i)
    assert.equal(repository.sessions.get('session-1')?.mediaStatus, 'missing')
    assert.equal(repository.assets.size, 0)
    assert.equal(state.assets.sourceFile, assets.sourceFile)
  })

  it('returns an explicit unavailable state when metadata cannot be saved', async () => {
    const repository = new MemoryRepository()
    repository.sessionError = quotaError()
    const storage = new IndexedDbCreateCheckpointStorage(repository)
    const { state, assets } = fixture()
    const saved = await storage.save(state.session, assets)
    assert.equal(saved.ok, false)
    assert.equal(saved.status, 'unavailable')
    assert.match(saved.warning ?? '', /quota was exceeded while saving this Create session/i)
    assert.equal(state.assets.exportFile, assets.exportFile)
  })

  it('reports unsupported IndexedDB without throwing into the workflow', async () => {
    const storage = createIndexedDbCreateCheckpointStorage(null)
    const { state, assets } = fixture()
    const saved = await storage.save(state.session, assets)
    assert.equal(saved.ok, false)
    assert.equal(saved.status, 'unavailable')
    assert.match(saved.warning ?? '', /cannot save Create sessions/i)
  })

  it('converts unreadable stored media into a missing-media checkpoint', async () => {
    const repository = new MemoryRepository()
    const storage = new IndexedDbCreateCheckpointStorage(repository)
    const { state, assets } = fixture()
    await storage.save(state.session, assets)
    repository.readAssetError = new Error('Read failed')
    const loaded = await storage.loadLatest()
    assert.equal(loaded?.record.mediaStatus, 'missing')
    assert.deepEqual(loaded?.assets, {})
  })

  it('cleans abandoned sessions while always preserving the newest checkpoint', async () => {
    const repository = new MemoryRepository()
    const storage = new IndexedDbCreateCheckpointStorage(repository)
    const now = Date.now()
    const newest = { ...createInitialCreateSession(now, 'newest'), updatedAt: new Date(now).toISOString() }
    const abandoned = {
      ...createInitialCreateSession(now - ABANDONED_SESSION_RETENTION_MS - 1000, 'abandoned'),
      updatedAt: new Date(now - ABANDONED_SESSION_RETENTION_MS - 1000).toISOString(),
    }
    const recent = { ...createInitialCreateSession(now - 1000, 'recent'), updatedAt: new Date(now - 1000).toISOString() }
    await repository.putSession({ ...newest, mediaStatus: 'none', mediaError: null })
    await repository.putSession({ ...abandoned, mediaStatus: 'none', mediaError: null })
    await repository.putSession({ ...recent, mediaStatus: 'none', mediaError: null })
    const removed = await storage.cleanupAbandonedSessions(ABANDONED_SESSION_RETENTION_MS)
    assert.equal(removed, 1)
    assert.deepEqual([...repository.sessions.keys()].sort(), ['newest', 'recent'])
  })
})
